import pg from "pg";
import { errorFields, type Logger } from "../logger.ts";

export type Pool = pg.Pool;

/** Default wait for a new connection. A database that scales to zero (Neon free) needs a few seconds to wake. */
export const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;

/**
 * A Neon pooled host (`ep-...-pooler.<region>...`): PgBouncer in transaction mode. It refuses session settings sent
 * at connect (such as statement_timeout), so the pool leaves that one out there; set it on the role instead
 * (docs/GOING-LIVE.md).
 */
export function isPoolerUrl(connectionString: string): boolean {
  try {
    return new URL(connectionString).hostname.split(".")[0]!.endsWith("-pooler");
  } catch {
    return false;
  }
}

/**
 * A pg pool. A statement runs at most 5 s on the server (statement_timeout; not sent to a pooled host, see
 * isPoolerUrl) and the client gives up after 7 s (query_timeout). Idle-client errors (for example the server
 * restarting, or a scale-to-zero database suspending) are logged, never thrown. TLS comes from the URL
 * (`sslmode=require`, as Neon gives it, is verified like verify-full by pg); `channel_binding=require` in the URL
 * turns on SCRAM channel binding. Creating the pool opens no connection: the first query does.
 */
export function createPool(
  connectionString: string,
  logger?: Logger,
  max = 5,
  options: { connectTimeoutMs?: number; idleTimeoutMs?: number } = {},
): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max,
    connectionTimeoutMillis: options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS,
    enableChannelBinding: /[?&]channel_binding=require(&|$)/.test(connectionString),
    idleTimeoutMillis: options.idleTimeoutMs ?? 30_000,
    ...(isPoolerUrl(connectionString) ? {} : { statement_timeout: 5_000 }),
    query_timeout: 7_000,
  });
  pool.on("error", (err) => {
    logger?.error(errorFields(err), "idle database client error");
  });
  return pool;
}

/**
 * Wait until the database answers `select 1`, trying `attempts` times with a growing pause (1 s, 2 s, 4 s...).
 * For the start of a process: the first connection to a cold database can fail or time out while it wakes.
 * Resolves true when it answered; never throws (each failure is logged with safe fields only).
 */
export async function waitForDatabase(pool: pg.Pool, logger?: Logger, attempts = 4, firstPauseMs = 1_000): Promise<boolean> {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query("select 1");
      return true;
    } catch (err) {
      logger?.warn({ attempt: i, of: attempts, ...errorFields(err) }, "database not answering yet (it may be waking up)");
      if (i < attempts) await new Promise((resolve) => setTimeout(resolve, firstPauseMs * 2 ** (i - 1)));
    }
  }
  return false;
}

/** Run `fn` inside one transaction on one client. Rolls back on any error. */
export async function withTransaction<T>(pool: pg.Pool, fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
