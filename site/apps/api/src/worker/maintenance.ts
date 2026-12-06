// Housekeeping the worker runs on every timer tick, before it drains (PLAN.md section 5.2 steps 7 and 10).
//
// Sweep: a row in 'sending' whose lock is more than 2 minutes old belongs to a send that will never
// finish (the process died, or its finish failed). owner_notify goes back to 'pending' while it has
// attempts left (a duplicate note to the owner is harmless), else 'dead'; visitor_ack goes to 'dead'
// (a visitor must never get the same mail twice). The window is longer than the whole-send deadline
// (SMTP_SEND_DEADLINE_MS, 90 s), so a send that can still finish is never taken back. With the
// acknowledgement switch off, pending visitor_ack rows are cancelled.
//
// Retention: once a day, messages older than RETENTION_MONTHS are deleted; their outbox rows go with
// them (on delete cascade). Visitor and like rows older than that are folded: deleted, and their number
// added to site_counts in the same transaction, so the totals never drop. Rate-limit counters whose window is over
// (RATE_LIMIT_STORE=postgres) are deleted too. The last run is kept in worker_state, so a restart or a second worker
// process does not run it again within 24 hours.
import type pg from "pg";
import { withTransaction } from "../db/pool.ts";
import { errorFields, type Logger } from "../logger.ts";
import { deleteExpiredRateLimits } from "../rate-limit.ts";
import { OWNER_BACKOFF_SECONDS, OWNER_MAX_ATTEMPTS } from "./send.ts";

/** A row locked longer than this is taken back by the sweep. */
export const SWEEP_AFTER_SECONDS = 120;

/** last_error_code of a row the sweep took back. Overwrites any older code (a `config:` code would keep health degraded). */
export const SWEEP_STUCK_CODE = "sweep:stuck";
/** last_error_code of a visitor_ack cancelled because the switch is off. */
export const SWEEP_ACK_OFF_CODE = "sweep:ack_off";

export type SweepResult = {
  /** owner_notify rows put back to pending. */
  requeued: string[];
  /** Rows that went to dead. */
  dead: string[];
  /** visitor_ack rows cancelled because the switch is off. */
  cancelled: number;
};

/**
 * Take back stuck rows and, with the switch off, cancel pending acknowledgements. An owner_notify row
 * put back waits like after a temporary failure (the backoff for the attempt it was on), so a send
 * that crashes the process cannot loop every two minutes; its attempt stays counted.
 */
export async function sweep(pool: pg.Pool, options: { visitorAck: boolean }): Promise<SweepResult> {
  const { rows } = await pool.query<{ id: string; status: "pending" | "dead" }>(
    `with stuck as (
       select id, kind = 'owner_notify' and attempts < $1 as retry
         from email_outbox
        where status = 'sending' and locked_at < now() - make_interval(secs => $2)
          for update skip locked
     )
     update email_outbox o
        set status = case when s.retry then 'pending' else 'dead' end,
            dead_at = case when s.retry then null else now() end,
            locked_at = case when s.retry then null else o.locked_at end,
            next_attempt_at = case when s.retry
                                then now() + make_interval(secs => coalesce(($3::int[])[o.attempts], $4))
                                else o.next_attempt_at end,
            last_error_code = $5
       from stuck s
      where o.id = s.id
     returning o.id, o.status`,
    [OWNER_MAX_ATTEMPTS, SWEEP_AFTER_SECONDS, [...OWNER_BACKOFF_SECONDS], OWNER_BACKOFF_SECONDS.at(-1), SWEEP_STUCK_CODE],
  );
  let cancelled = 0;
  if (!options.visitorAck) {
    const r = await pool.query(
      "update email_outbox set status = 'cancelled', last_error_code = $1 where kind = 'visitor_ack' and status = 'pending'",
      [SWEEP_ACK_OFF_CODE],
    );
    cancelled = r.rowCount ?? 0;
  }
  return {
    requeued: rows.filter((r) => r.status === "pending").map((r) => r.id),
    dead: rows.filter((r) => r.status === "dead").map((r) => r.id),
    cancelled,
  };
}

export const RETENTION_KEY = "retention";

/**
 * What one retention run removed: messages deleted, visitor and like rows folded into the totals, and rate-limit
 * counters whose window was over.
 */
export type RetentionResult = { messages: number; visitors: number; likes: number; rateLimits: number };

/**
 * Fold visitor and like rows older than `months` into site_counts: each statement deletes the old rows
 * and adds their number to the folded total at once, so the visible totals never drop. The add is an
 * upsert: if the site_counts row were ever missing it is created, never skipped. Run inside the
 * retention transaction (the caller's client).
 */
export async function foldOldCounts(client: pg.ClientBase, months: number): Promise<{ visitors: number; likes: number }> {
  const visitors = await client.query<{ n: number }>(
    `with gone as (delete from site_visitors where first_seen < now() - make_interval(months => $1) returning 1),
          n as (select count(*)::int as n from gone),
          bump as (insert into site_counts (id, folded_visitors) select true, n from n where n > 0
                   on conflict (id) do update set folded_visitors = site_counts.folded_visitors + excluded.folded_visitors)
     select n from n`,
    [months],
  );
  const likes = await client.query<{ n: number }>(
    `with gone as (delete from site_likes where liked_at < now() - make_interval(months => $1) returning 1),
          n as (select count(*)::int as n from gone),
          bump as (insert into site_counts (id, folded_likes) select true, n from n where n > 0
                   on conflict (id) do update set folded_likes = site_counts.folded_likes + excluded.folded_likes)
     select n from n`,
    [months],
  );
  return { visitors: visitors.rows[0]!.n, likes: likes.rows[0]!.n };
}

/**
 * If the last retention run is more than 24 hours old (or there was none): delete messages older than
 * `months` and fold visitor and like rows older than `months` into the totals. Returns what was removed,
 * or null when it was not due. The mark, the delete and the fold share one transaction: any failure
 * leaves everything as it was, so the next tick tries again and the totals never drop. The conditional
 * upsert locks the worker_state row, so two processes never both run it.
 */
export async function runRetentionIfDue(pool: pg.Pool, months: number): Promise<RetentionResult | null> {
  return withTransaction(pool, async (client) => {
    const mark = await client.query(
      `insert into worker_state (key, last_run_at) values ($1, now())
       on conflict (key) do update set last_run_at = excluded.last_run_at
        where worker_state.last_run_at <= now() - interval '24 hours'
       returning key`,
      [RETENTION_KEY],
    );
    if (mark.rowCount !== 1) return null;
    const r = await client.query("delete from contact_messages where created_at < now() - make_interval(months => $1)", [months]);
    const folded = await foldOldCounts(client, months);
    const rateLimits = await deleteExpiredRateLimits(client);
    return { messages: r.rowCount ?? 0, ...folded, rateLimits };
  });
}

/** One housekeeping pass for a timer tick. Never throws: each part logs its own failure (ids and counts only). */
export async function housekeeping(pool: pg.Pool, options: { visitorAck: boolean; retentionMonths: number }, logger: Logger): Promise<void> {
  try {
    const r = await sweep(pool, options);
    if (r.requeued.length || r.dead.length) {
      logger.warn({ requeued: r.requeued, dead: r.dead }, "sweep took back rows stuck in sending");
    }
    if (r.cancelled) logger.info({ cancelled: r.cancelled }, "sweep cancelled pending acknowledgements (VISITOR_ACK is off)");
  } catch (err) {
    logger.error(errorFields(err), "sweep failed; the next tick will try again");
  }
  try {
    const r = await runRetentionIfDue(pool, options.retentionMonths);
    if (r !== null) {
      logger.info({ deleted: r.messages, foldedVisitors: r.visitors, foldedLikes: r.likes, rateLimits: r.rateLimits, months: options.retentionMonths }, "retention sweep done");
    }
  } catch (err) {
    logger.error(errorFields(err), "retention sweep failed; the next tick will try again");
  }
}
