// Outbox fixtures for the worker tests (portfolio_test only; callers get the pool from useTestDatabase).
import type pg from "pg";
import type { ContactMessage, OutboxKind } from "../mail/messages.ts";

export const VISITOR: ContactMessage = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  company: "Analytical Engines",
  message: "Hello, I would like to talk about a role.",
};

/** Insert one message and its outbox rows. Returns the message id and the outbox id per kind. */
export async function insertMessage(
  pool: pg.Pool,
  options: { message?: Partial<ContactMessage>; kinds?: OutboxKind[] } = {},
): Promise<{ messageId: string; outbox: Partial<Record<OutboxKind, string>> }> {
  const m = { ...VISITOR, ...options.message };
  const { rows } = await pool.query<{ id: string }>(
    `insert into contact_messages (name, email, company, message, ip_hmac, status_token_hash, status_token_expires_at)
     values ($1, $2, $3, $4, 'x', 'x', now() + interval '15 minutes') returning id`,
    [m.name, m.email, m.company, m.message],
  );
  const messageId = rows[0]!.id;
  const outbox: Partial<Record<OutboxKind, string>> = {};
  for (const kind of options.kinds ?? ["owner_notify"]) {
    const r = await pool.query<{ id: string }>("insert into email_outbox (message_id, kind) values ($1, $2) returning id", [messageId, kind]);
    outbox[kind] = r.rows[0]!.id;
  }
  return { messageId, outbox };
}

/** Insert `n` messages, each with one outbox row of `kind` already sent `hoursAgo` hours ago. */
export async function insertSent(pool: pg.Pool, kind: OutboxKind, n: number, hoursAgo: number): Promise<void> {
  await pool.query(
    `with m as (
       insert into contact_messages (name, email, message, ip_hmac, status_token_hash, status_token_expires_at)
       select 'Filler', 'filler@example.com', 'filler message', 'x', 'x', now() from generate_series(1, $1)
       returning id
     )
     insert into email_outbox (message_id, kind, status, attempts, sent_at, locked_at)
     select id, $2, 'sent', 1, now() - make_interval(hours => $3), now() - make_interval(hours => $3) from m`,
    [n, kind, hoursAgo],
  );
}

export type OutboxRow = {
  id: string;
  kind: OutboxKind;
  status: string;
  attempts: number;
  sent_at: Date | null;
  dead_at: Date | null;
  locked_at: Date | null;
  provider_message_id: string | null;
  last_error_code: string | null;
  /** Seconds from now() to next_attempt_at. */
  due_in: number;
};

export async function outboxRow(pool: pg.Pool, id: string): Promise<OutboxRow> {
  const { rows } = await pool.query<OutboxRow>(
    `select id, kind, status, attempts, sent_at, dead_at, locked_at, provider_message_id, last_error_code,
            extract(epoch from (next_attempt_at - now()))::float8 as due_in
       from email_outbox where id = $1`,
    [id],
  );
  if (!rows[0]) throw new Error("no such outbox row");
  return rows[0];
}

/** Make every pending row due now (stands in for waiting out the backoff). */
export async function makeDue(pool: pg.Pool): Promise<void> {
  await pool.query("update email_outbox set next_attempt_at = now() where status = 'pending'");
}

/** Poll until `check` returns true, or fail after `timeoutMs`. */
export async function waitFor(check: () => Promise<boolean> | boolean, timeoutMs = 5_000, label = "condition"): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (await check()) return;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}
