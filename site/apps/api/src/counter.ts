// The unique visitor count and the like button (Phase 7d). No cookies: a visitor is the same scrambled
// address: an HMAC of the address (IPv6 cut to its /64) under a "counter:" prefix, so it never equals the
// contact form's ip_hmac. The User-Agent is read for the bot filter only; it is never stored or logged. Totals are count(*) over the rows plus what the retention sweep folded away
// (site_counts), so they never drop.
import type { LikeState, SiteStats } from "@portfolio/shared";
import express, { type Request, type RequestHandler } from "express";
import type pg from "pg";
import type { Config } from "./config.ts";
import { clientIp, counterHmac, isBotUserAgent } from "./security.ts";

/** These routes take no body. Anything over this many bytes is refused with 413 before any database work. */
export const COUNTER_BODY_LIMIT_BYTES = 16;

export type CounterDeps = {
  config: Config;
  pool: pg.Pool;
  /** Makes a per-address limiter with the shared 429 answer (rate-limit.ts): bucket name, window, limit. */
  limiter: (bucket: string, windowMs: number, limit: number) => RequestHandler;
  /** Sets Cache-Control: no-store. */
  noStore: RequestHandler;
};

/**
 * One snapshot (a single statement) of both totals and this caller's like. The left join keeps the
 * answer whole even if the site_counts row were ever missing.
 */
async function readStats(pool: pg.Pool, hmac: string): Promise<SiteStats> {
  const { rows } = await pool.query<SiteStats>(
    `select ((select count(*) from site_visitors) + coalesce(c.folded_visitors, 0))::int as visitors,
            ((select count(*) from site_likes) + coalesce(c.folded_likes, 0))::int as likes,
            exists (select 1 from site_likes where ip_hmac = $1) as liked
       from (select 1) one
       left join site_counts c on c.id`,
    [hmac],
  );
  return rows[0]!;
}

async function readLikeState(pool: pg.Pool, hmac: string): Promise<LikeState> {
  const { likes, liked } = await readStats(pool, hmac);
  return { likes, liked };
}

export function counterRoutes(deps: CounterDeps): express.Router {
  const { config, pool, limiter, noStore } = deps;
  const router = express.Router();

  const hour = 60 * 60 * 1000;
  const visitLimiter = limiter("visit", hour, config.limits.visitPerHour);
  // Like and unlike share one budget: pressing the heart back and forth is one kind of request.
  const likeLimiter = limiter("like", hour, config.limits.likePerHour);
  const statsLimiter = limiter("stats", hour, config.limits.statsPerHour);

  // Reads (and discards) at most a few bytes, so an oversized body is a 413 from the error handler. The
  // limiter runs first, so oversized requests count toward the limit too.
  const noBody = express.raw({ type: () => true, limit: COUNTER_BODY_LIMIT_BYTES });
  const hmacOf = (req: Request) => counterHmac(config.ipHmacSecret, clientIp(req));
  // The browser always sends Origin on a POST, PUT or DELETE, cross-origin (the site and the API on two origins)
  // and same-origin alike (the API at /api on the site's own origin, as on Vercel), also for a no-cors fetch or
  // sendBeacon. Writes from anywhere else do not count.
  const fromWeb = (req: Request) => req.get("origin") === config.webOrigin;
  const forbidden = (res: express.Response) => {
    res.status(403).json({ error: "forbidden_origin" });
  };

  // Counts the caller once ever. Always 204, also for a bot or another origin, so neither learns
  // anything from the answer.
  router.post("/api/visit", noStore, visitLimiter, noBody, async (req, res) => {
    if (fromWeb(req) && !isBotUserAgent(req.get("user-agent"))) {
      await pool.query("insert into site_visitors (ip_hmac) values ($1) on conflict do nothing", [hmacOf(req)]);
    }
    res.status(204).end();
  });

  // no-store: the answer carries this caller's own `liked`.
  router.get("/api/stats", noStore, statsLimiter, noBody, async (req, res) => {
    res.json(await readStats(pool, hmacOf(req)));
  });

  // Like (idempotent). 403 without the web's Origin. Only a caller already counted as a visitor may like: 409 otherwise, so a script
  // cannot like without first looking like a page view. One statement checks and inserts.
  router.put("/api/like", noStore, likeLimiter, noBody, async (req, res) => {
    if (!fromWeb(req)) {
      forbidden(res);
      return;
    }
    const hmac = hmacOf(req);
    const { rows } = await pool.query<{ visitor: boolean }>(
      `with v as (select exists (select 1 from site_visitors where ip_hmac = $1) as visitor),
            liked as (insert into site_likes (ip_hmac) select $1 from v where v.visitor on conflict do nothing)
       select visitor from v`,
      [hmac],
    );
    if (!rows[0]?.visitor) {
      res.status(409).json({ error: "visit_first" });
      return;
    }
    res.json(await readLikeState(pool, hmac));
  });

  // Unlike (idempotent). 403 without the web's Origin. No visitor check: removing nothing is harmless.
  router.delete("/api/like", noStore, likeLimiter, noBody, async (req, res) => {
    if (!fromWeb(req)) {
      forbidden(res);
      return;
    }
    const hmac = hmacOf(req);
    await pool.query("delete from site_likes where ip_hmac = $1", [hmac]);
    res.json(await readLikeState(pool, hmac));
  });

  return router;
}
