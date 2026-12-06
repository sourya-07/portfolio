// The per-address rate limiters (contact, status, visit, like, stats), with one of two counter stores
// (RATE_LIMIT_STORE):
// - memory (the default off Vercel): express-rate-limit's own memory store. Right for one long-lived process.
// - postgres (the default on Vercel): a fixed-window counter per limiter and caller in the rate_limits table
//   (migration 006), shared by every serverless instance. One upsert per limited request.
// Both give the same limits, the same 429 answer and the same RateLimit headers: the window starts at the caller's
// first request and the count resets when it is over, exactly as the memory store does it.
import type { RequestHandler } from "express";
import { rateLimit, type ClientRateLimitInfo, type Options, type Store } from "express-rate-limit";
import type pg from "pg";
import { ipHmac } from "./security.ts";

export type RateLimitStoreKind = "memory" | "postgres";

/**
 * A fixed-window counter in Postgres. The caller's key (express-rate-limit's: the address, an IPv6 address cut to
 * its /56) is stored only as HMAC(IP_HMAC_SECRET, key), the contact form's ip_hmac, never as the address.
 */
export class PostgresRateLimitStore implements Store {
  /** Counted in the database, so one instance's hits count for all of them. */
  readonly localKeys = false;
  readonly prefix: string;
  /** The limiter's name (one row per bucket and caller). */
  readonly bucket: string;
  private readonly pool: pg.Pool;
  private readonly secret: string;
  private windowMs = 60_000;

  constructor(pool: pg.Pool, secret: string, bucket: string) {
    this.pool = pool;
    this.secret = secret;
    this.bucket = bucket;
    this.prefix = `${bucket}:`;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private hmac(key: string): string {
    return ipHmac(this.secret, key);
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const { rows } = await this.pool.query<{ hits: number; reset_at: Date }>(
      "select hits, reset_at from rate_limits where bucket = $1 and ip_hmac = $2 and reset_at > now()",
      [this.bucket, this.hmac(key)],
    );
    const row = rows[0];
    return row ? { totalHits: row.hits, resetTime: row.reset_at } : undefined;
  }

  /** One statement: a new window (or one that is over) starts at 1, otherwise the count goes up by one. */
  async increment(key: string): Promise<ClientRateLimitInfo> {
    const { rows } = await this.pool.query<{ hits: number; reset_at: Date }>(
      `insert into rate_limits as r (bucket, ip_hmac, hits, reset_at)
       values ($1, $2, 1, now() + make_interval(secs => $3::double precision))
       on conflict (bucket, ip_hmac) do update
          set hits = case when r.reset_at <= now() then 1 else r.hits + 1 end,
              reset_at = case when r.reset_at <= now() then excluded.reset_at else r.reset_at end
       returning hits, reset_at`,
      [this.bucket, this.hmac(key), this.windowMs / 1000],
    );
    const row = rows[0]!;
    return { totalHits: row.hits, resetTime: row.reset_at };
  }

  async decrement(key: string): Promise<void> {
    await this.pool.query("update rate_limits set hits = greatest(hits - 1, 0) where bucket = $1 and ip_hmac = $2 and reset_at > now()", [
      this.bucket,
      this.hmac(key),
    ]);
  }

  async resetKey(key: string): Promise<void> {
    await this.pool.query("delete from rate_limits where bucket = $1 and ip_hmac = $2", [this.bucket, this.hmac(key)]);
  }

  async resetAll(): Promise<void> {
    await this.pool.query("delete from rate_limits where bucket = $1", [this.bucket]);
  }
}

/** Deletes counters whose window is over. Run by the daily retention sweep, inside its transaction. */
export async function deleteExpiredRateLimits(client: pg.ClientBase): Promise<number> {
  const r = await client.query("delete from rate_limits where reset_at <= now()");
  return r.rowCount ?? 0;
}

export type LimiterFactoryDeps = {
  store: RateLimitStoreKind;
  pool: pg.Pool;
  /** IP_HMAC_SECRET: the postgres store keeps the caller only as this HMAC. */
  secret: string;
  /** The shared 429 answer. */
  rateLimited: RequestHandler;
};

/** Makes the limiters. Each bucket name must be used once (express-rate-limit wants one store per limiter). */
export function limiterFactory(deps: LimiterFactoryDeps): (bucket: string, windowMs: number, limit: number) => RequestHandler {
  return (bucket, windowMs, limit) =>
    rateLimit({
      windowMs,
      limit,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: deps.rateLimited,
      ...(deps.store === "postgres" ? { store: new PostgresRateLimitStore(deps.pool, deps.secret, bucket) } : {}),
    });
}
