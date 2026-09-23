// Send one claimed row and finish it (PLAN.md section 5.2 steps 4 to 6). Every finish is
// conditional on the row still being ours (`status = 'sending' and locked_at = <our claim>`): if the
// sweep took it back meanwhile, nothing is written and the line "row was taken back" is logged.
import type pg from "pg";
import type { MailConfig } from "../config.ts";
import { setSendingPaused } from "../health-state.ts";
import { errorFields, type Logger } from "../logger.ts";
import { buildMail, type ContactMessage } from "../mail/messages.ts";
import type { Mailer } from "../mail/transport.ts";
import type { ClaimedRow } from "./claim.ts";
import { classifySendError, type Failure } from "./errors.ts";

/** owner_notify waits after each temporary failure: 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h. */
export const OWNER_BACKOFF_SECONDS = [60, 300, 900, 3_600, 10_800, 21_600, 43_200, 86_400] as const;
/**
 * The first try plus one retry after each wait above (about two days in total, PLAN.md 5.2 step 6:
 * "After the last one, dead"). The 9th failed attempt, which follows the 24-hour wait, is the last.
 */
export const OWNER_MAX_ATTEMPTS = OWNER_BACKOFF_SECONDS.length + 1;
/** visitor_ack: three attempts at most, and only for failures before the message body was sent. */
export const VISITOR_ACK_MAX_ATTEMPTS = 3;
/** After a login or configuration error, sending is tried again this often. */
export const CONFIG_RETRY_SECONDS = 300;

export type SendDeps = {
  pool: pg.Pool;
  mailer: Mailer;
  mail: Pick<MailConfig, "from" | "ownerEmail">;
  logger: Logger;
};

export type SendOutcome =
  | { result: "sent"; finished: boolean }
  | { result: "retry"; failure: Failure; delaySeconds: number; finished: boolean }
  | { result: "paused"; failure: Failure; finished: boolean }
  | { result: "dead"; failure: Failure; finished: boolean }
  /** The message row no longer exists (deleted together with the outbox row). */
  | { result: "gone"; finished: false };

type Decision = { to: "pending"; delaySeconds: number; refund: boolean } | { to: "dead" };

/** What to do with a row after a failed send. `row.attempts` already counts this try. */
export function decide(row: Pick<ClaimedRow, "kind" | "attempts">, failure: Failure): Decision {
  if (failure.class === "config") return { to: "pending", delaySeconds: CONFIG_RETRY_SECONDS, refund: true };
  if (failure.class === "permanent") return { to: "dead" };
  if (row.kind === "owner_notify") {
    if (row.attempts >= OWNER_MAX_ATTEMPTS) return { to: "dead" };
    return { to: "pending", delaySeconds: OWNER_BACKOFF_SECONDS[row.attempts - 1] ?? OWNER_BACKOFF_SECONDS.at(-1)!, refund: false };
  }
  // visitor_ack: a failure during or after DATA has an unknown result; a visitor never gets the same
  // mail twice, so it is never retried.
  if (!failure.beforeData || row.attempts >= VISITOR_ACK_MAX_ATTEMPTS) return { to: "dead" };
  return { to: "pending", delaySeconds: OWNER_BACKOFF_SECONDS[row.attempts - 1] ?? OWNER_BACKOFF_SECONDS.at(-1)!, refund: false };
}

const OURS = "id = $1 and status = 'sending' and locked_at = $2";

async function finishSent(pool: pg.Pool, row: ClaimedRow, messageId: string): Promise<boolean> {
  const r = await pool.query(
    `update email_outbox set status = 'sent', sent_at = now(), provider_message_id = $3 where ${OURS}`,
    [row.id, row.locked_at, messageId],
  );
  return r.rowCount === 1;
}

async function finishPending(pool: pg.Pool, row: ClaimedRow, delaySeconds: number, refund: boolean, code: string): Promise<boolean> {
  const r = await pool.query(
    `update email_outbox
        set status = 'pending', locked_at = null, last_error_code = $4,
            next_attempt_at = now() + make_interval(secs => $3),
            attempts = attempts - $5
      where ${OURS}`,
    [row.id, row.locked_at, delaySeconds, code, refund ? 1 : 0],
  );
  return r.rowCount === 1;
}

async function finishDead(pool: pg.Pool, row: ClaimedRow, code: string): Promise<boolean> {
  const r = await pool.query(
    `update email_outbox set status = 'dead', dead_at = now(), last_error_code = $3 where ${OURS}`,
    [row.id, row.locked_at, code],
  );
  return r.rowCount === 1;
}

/** Send a claimed row and finish it. Database errors are thrown; send errors are classified. */
export async function sendClaimed(deps: SendDeps, row: ClaimedRow): Promise<SendOutcome> {
  const { pool, mailer, logger } = deps;
  const ids = { outboxId: row.id, kind: row.kind, attempts: row.attempts };

  const { rows } = await pool.query<ContactMessage>(
    "select name, email, company, message from contact_messages where id = $1",
    [row.message_id],
  );
  const message = rows[0];
  if (!message) {
    logger.warn(ids, "message row is gone; nothing to send");
    return { result: "gone", finished: false };
  }

  let messageId: string;
  try {
    messageId = (await mailer.send(buildMail(row.kind, deps.mail, message), row.id)).messageId;
  } catch (err) {
    const failure = classifySendError(err, row.kind);
    const decision = decide(row, failure);
    const finished =
      decision.to === "dead" ? await finishDead(pool, row, failure.code) : await finishPending(pool, row, decision.delaySeconds, decision.refund, failure.code);
    if (!finished) logger.warn(ids, "row was taken back");
    const fields = { ...ids, error: failure.code, beforeData: failure.beforeData, stack: errorFields(err).frames };

    if (failure.class === "config") {
      setSendingPaused(true);
      logger.error(fields, `SENDING PAUSED: mail login or configuration error; fix the mail settings (SMTP_* or RESEND_*). Trying again every ${CONFIG_RETRY_SECONDS / 60} minutes`);
      return { result: "paused", failure, finished };
    }
    if (decision.to === "dead") {
      logger.error(fields, "send failed for good; row is dead (the message stays saved)");
      return { result: "dead", failure, finished };
    }
    logger.warn({ ...fields, retryInSeconds: decision.delaySeconds }, "send failed; will retry");
    return { result: "retry", failure, delaySeconds: decision.delaySeconds, finished };
  }

  // The transport works: the first success clears a pause, and rows a pause held back are due now.
  setSendingPaused(false);
  const finished = await finishSent(pool, row, messageId);
  if (finished) logger.info(ids, "mail sent");
  else logger.warn(ids, "row was taken back");
  await pool.query(
    "update email_outbox set next_attempt_at = now() where status = 'pending' and last_error_code like 'config:%' and next_attempt_at > now()",
  );
  return { result: "sent", finished };
}
