// The outbox tools (PLAN.md section 5.2 step 8, "Nothing is lost silently"):
//   npm run outbox:list -w @portfolio/api
//   npm run outbox:requeue -w @portfolio/api -- <id>
//   npm run outbox:requeue -w @portfolio/api -- --all-dead
// They need only DATABASE_URL (from apps/api/.env or the environment) and refuse to run without it.
// They print the database name, never the URL, and never a name, an address or a message: only
// statuses, kinds, counts, ids, times and error codes (which hold no address by design, see errors.ts).
import pg from "pg";
import { UUID_RE } from "../security.ts";

export type ToolIO = {
  env: Record<string, string | undefined>;
  out: (line: string) => void;
  err: (line: string) => void;
};

const STATUSES = ["pending", "sending", "sent", "dead", "cancelled"] as const;
const KINDS = ["owner_notify", "visitor_ack"] as const;

/** A safe description of a failure: its code only (pg messages can quote a user or a host). */
function failureCode(err: unknown): string {
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;
  return typeof code === "string" && /^[A-Za-z0-9_]{1,40}$/.test(code) ? code : "unknown";
}

/**
 * Open a one-connection pool on DATABASE_URL and print the database name. Returns null (after
 * printing why) when DATABASE_URL is missing or the database cannot be reached.
 */
async function connect(io: ToolIO): Promise<pg.Pool | null> {
  const url = io.env.DATABASE_URL?.trim();
  if (!url) {
    io.err("Refusing to run: DATABASE_URL is not set (apps/api/.env or the environment).");
    return null;
  }
  if (!/^postgres(ql)?:\/\//.test(url)) {
    io.err("Refusing to run: DATABASE_URL must be a postgres:// URL.");
    return null;
  }
  const pool = new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 5_000, statement_timeout: 10_000 });
  pool.on("error", () => undefined);
  try {
    const { rows } = await pool.query<{ db: string }>("select current_database() as db");
    io.out(`database: ${rows[0]?.db ?? "?"}`);
    return pool;
  } catch (err) {
    io.err(`Could not connect to the database (${failureCode(err)}).`);
    await pool.end().catch(() => undefined);
    return null;
  }
}

/** Aligned columns; `right` lists the columns that hold numbers. */
function table(rows: string[][], right: number[]): string[] {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((r) => r[i]!.length)));
  return rows.map((r) => r.map((cell, i) => (right.includes(i) ? cell.padStart(widths[i]!) : cell.padEnd(widths[i]!))).join("  ").trimEnd());
}

/** The report lines for outbox:list (after the database line). */
export async function outboxReport(pool: pg.Pool): Promise<string[]> {
  const { rows: counts } = await pool.query<{ status: string; kind: string; n: number }>(
    "select status, kind, count(*)::int as n from email_outbox group by status, kind",
  );
  const n = (status: string, kind: string) => counts.find((c) => c.status === status && c.kind === kind)?.n ?? 0;
  const lines = table([
    ["status", ...KINDS, "total"],
    ...STATUSES.map((s) => [s, ...KINDS.map((k) => String(n(s, k))), String(KINDS.reduce((sum, k) => sum + n(s, k), 0))]),
  ], [1, 2, 3]);

  const { rows: dead } = await pool.query<{ id: string; kind: string; attempts: number; dead_at: Date; code: string | null }>(
    "select id, kind, attempts, dead_at, last_error_code as code from email_outbox where status = 'dead' order by dead_at, id",
  );
  lines.push("");
  if (dead.length === 0) {
    lines.push("dead rows: none");
  } else {
    lines.push(`dead rows: ${dead.length} (put back with outbox:requeue -- <id>; -- --all-dead takes owner_notify rows only)`);
    lines.push(...table([
      ["id", "kind", "attempts", "died at", "last error code"],
      ...dead.map((d) => [d.id, d.kind, String(d.attempts), d.dead_at.toISOString(), d.code ?? "-"]),
    ], [2]));
  }
  return lines;
}

/** npm run outbox:list. Returns the exit code. */
export async function runOutboxList(io: ToolIO): Promise<number> {
  const pool = await connect(io);
  if (!pool) return 1;
  try {
    for (const line of await outboxReport(pool)) io.out(line);
    return 0;
  } catch (err) {
    io.err(`outbox:list failed (${failureCode(err)}). Have the migrations run (db:migrate)?`);
    return 1;
  } finally {
    await pool.end();
  }
}

/** What requeue writes: due now, a fresh set of attempts, and no trace of the old failure. */
const REQUEUE_SET = `status = 'pending', attempts = 0, next_attempt_at = now(), locked_at = null,
                     dead_at = null, last_error_code = null`;

const USAGE = "Usage: npm run outbox:requeue -- <outbox id> | --all-dead   (in apps/api, or from the root with -w and the api workspace)";

export type RequeueResult = { ok: true; ids: string[]; deadAcksLeft: number } | { ok: false; reason: string };

/**
 * Put rows back to pending. `<id>`: one row that is dead, cancelled or pending (a sent row would mail
 * twice and a sending row is in flight, so both are refused). `--all-dead`: every dead owner_notify
 * row only. A dead visitor_ack may have reached the visitor already (its result is unknown), and a
 * visitor must never get the same mail twice, so those are left dead and counted; an operator who
 * is sure can requeue one by id.
 */
export async function requeue(pool: pg.Pool, target: { id: string } | { allDead: true }): Promise<RequeueResult> {
  if ("id" in target) {
    const { rows } = await pool.query<{ status: string }>("select status from email_outbox where id = $1", [target.id]);
    const status = rows[0]?.status;
    if (!status) return { ok: false, reason: "no outbox row has that id" };
    if (status === "sent") return { ok: false, reason: "that row was already sent; requeueing it would send the mail twice" };
    if (status === "sending") return { ok: false, reason: "that row is being sent right now; if it is stuck, the sweep takes it back within 2 minutes" };
    const r = await pool.query<{ id: string }>(
      `update email_outbox set ${REQUEUE_SET} where id = $1 and status in ('dead', 'cancelled', 'pending') returning id`,
      [target.id],
    );
    if (r.rowCount !== 1) return { ok: false, reason: "the row changed meanwhile; run outbox:list and try again" };
    return { ok: true, ids: r.rows.map((x) => x.id), deadAcksLeft: 0 };
  }
  const r = await pool.query<{ id: string }>(`update email_outbox set ${REQUEUE_SET} where status = 'dead' and kind = 'owner_notify' returning id`);
  const left = await pool.query<{ n: number }>("select count(*)::int as n from email_outbox where status = 'dead' and kind = 'visitor_ack'");
  return { ok: true, ids: r.rows.map((x) => x.id), deadAcksLeft: left.rows[0]?.n ?? 0 };
}

/** npm run outbox:requeue -- <id> | --all-dead. Returns the exit code. */
export async function runOutboxRequeue(args: string[], io: ToolIO): Promise<number> {
  const arg = args.length === 1 ? args[0]!.trim() : "";
  const target = arg === "--all-dead" ? ({ allDead: true } as const) : UUID_RE.test(arg) ? { id: arg.toLowerCase() } : null;
  if (!target) {
    io.err(USAGE);
    return 2;
  }
  const pool = await connect(io);
  if (!pool) return 1;
  try {
    const result = await requeue(pool, target);
    if (!result.ok) {
      io.err(`Not requeued: ${result.reason}.`);
      return 1;
    }
    io.out(`requeued ${result.ids.length} row${result.ids.length === 1 ? "" : "s"} (pending, attempts 0, due now)`);
    for (const id of result.ids) io.out(`  ${id}`);
    if (result.deadAcksLeft) {
      io.out(
        `left dead: ${result.deadAcksLeft} visitor_ack row${result.deadAcksLeft === 1 ? "" : "s"} (the visitor may already have it; requeue one by id only if you are sure)`,
      );
    }
    // Wake a running worker at once; without one listening, its 30-second timer finds the rows.
    if (result.ids.length) await pool.query("notify email_outbox");
    return 0;
  } catch (err) {
    io.err(`outbox:requeue failed (${failureCode(err)}).`);
    return 1;
  } finally {
    await pool.end();
  }
}
