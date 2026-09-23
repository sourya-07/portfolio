// The claim (PLAN.md section 5.2 step 2): one short transaction that takes a transaction-level
// advisory lock, then moves exactly one due row to 'sending' and returns it.
import type pg from "pg";
import { withTransaction } from "../db/pool.ts";
import type { Caps } from "../config.ts";
import type { OutboxKind } from "../mail/messages.ts";

/** Any fixed number; only the claim takes this lock (the migration runner uses 718_105_001). */
export const CLAIM_LOCK_KEY = 718_105_002;

/**
 * How many mails of the kind given by the SQL expression `kindSql` count toward its cap: rows sent in
 * the last 24 hours (a rolling window over `sent_at`, so no time zone is involved), plus rows in flight
 * right now (status 'sending'), so two worker processes can never go over the cap between them.
 * Shared by the claim and by the status endpoint, so both read the cap the same way.
 */
export function capUsedSql(kindSql: string): string {
  return `(select count(*) from email_outbox c
            where c.kind = ${kindSql}
              and (c.sent_at > now() - interval '24 hours' or c.status = 'sending'))`;
}

/**
 * The per-kind cap, as a boolean SQL expression over the candidate row `o` (PLAN.md 5.2 step 3):
 * its kind must be under its cap ($1 for owner_notify, $2 for visitor_ack). The subquery does not
 * depend on `o`, so it is counted once per claim. Because the cap sits inside the claim, a row it
 * holds back is never claimed and never loses an attempt.
 */
export const CAP_CONDITION_SQL = `o.kind in (
          select k.kind
            from (values ('owner_notify', $1::int), ('visitor_ack', $2::int)) as k(kind, cap)
           where ${capUsedSql("k.kind")} < k.cap)`;

/** $1: the owner_notify cap, $2: the visitor_ack cap. */
export const CLAIM_SQL = `
  update email_outbox
     set status = 'sending', locked_at = now(), attempts = attempts + 1
   where id = (
     select o.id
       from email_outbox o
      where o.status = 'pending'
        and o.next_attempt_at <= now()
        and (${CAP_CONDITION_SQL})
      order by (o.kind = 'owner_notify') desc, o.created_at
      limit 1
        for update skip locked
   )
  returning id, message_id, kind, attempts, locked_at::text as locked_at`;

export type ClaimedRow = {
  id: string;
  message_id: string;
  kind: OutboxKind;
  /** After this claim's increment: 1 on the first try. */
  attempts: number;
  /**
   * The lock time as Postgres text, full microsecond precision. A JavaScript Date keeps only
   * milliseconds and would never match `locked_at = $2` in the conditional finish.
   */
  locked_at: string;
};

/** The PLAN.md defaults (CAP_OWNER_24H, CAP_ACK_24H). */
export const DEFAULT_CAPS: Caps = { ownerNotify: 50, visitorAck: 20 };

/**
 * Claim the next due row whose kind is under its cap, or null when nothing is claimable. A cap of 0
 * holds every row of that kind (the worker passes 0 for visitor_ack while the switch is off, until the
 * sweep cancels those rows).
 */
export async function claimNext(pool: pg.Pool, caps: Caps = DEFAULT_CAPS): Promise<ClaimedRow | null> {
  return withTransaction(pool, async (client) => {
    await client.query("select pg_advisory_xact_lock($1)", [CLAIM_LOCK_KEY]);
    const { rows } = await client.query<ClaimedRow>(CLAIM_SQL, [caps.ownerNotify, caps.visitorAck]);
    return rows[0] ?? null;
  });
}
