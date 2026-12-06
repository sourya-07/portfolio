import { CONTACT_TICKET_EXPIRED_MESSAGE, isTrapEmpty, parseContactForm, type ContactStage } from "@portfolio/shared";
import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import helmet from "helmet";
import type pg from "pg";
import type { Config } from "./config.ts";
import { counterRoutes } from "./counter.ts";
import { withTransaction } from "./db/pool.ts";
import { isSendingPaused } from "./health-state.ts";
import { limiterFactory } from "./rate-limit.ts";
import { capUsedSql } from "./worker/claim.ts";
import type { Worker } from "./worker/loop.ts";
import { errorFields, type Logger } from "./logger.ts";
import {
  checkTicket,
  clientIp,
  fakeAccepted,
  hashStatusToken,
  hexEqual,
  ipHmac,
  issueTicket,
  newStatusToken,
  STATUS_TOKEN_TTL_MINUTES,
  UUID_RE,
} from "./security.ts";
import { afterResponse, requestWaitUntil } from "./wait-until.ts";

export type AppDeps = {
  config: Config;
  pool: pg.Pool;
  logger: Logger;
  /** Clock for the ticket age check and the health cache (tests inject one). */
  now?: () => number;
  /**
   * WORKER_MODE=inline: the in-process sender. kick() runs after a message is committed (the mail goes at
   * once, after the 202); nudge() after other requests, so due retries go without a timer. Without it the
   * route sends NOTIFY for a worker loop (WORKER_MODE=listen). On Vercel both run under the request's
   * waitUntil (wait-until.ts), so the function stays alive until the send is over; elsewhere they just run on.
   */
  sender?: Pick<Worker, "kick" | "nudge">;
};

/** The after-response work of one request (set by the middleware in createApp when there is a sender). */
type After = ReturnType<typeof afterResponse>;
const afterOf = (res: express.Response): After => res.locals.after as After;

const STATUS_TOKEN_MAX = 200;
/** Compared against when the id is unknown, so a miss costs the same hash-and-compare as a hit. */
const DUMMY_HASH = "0".repeat(64);
/**
 * /api/health never waits longer than this for the database (a host's health check must answer within a few
 * seconds; a cold database can take longer to connect). It then answers "degraded" while the check goes on
 * and fills the cache. The cache time itself is HEALTH_DB_CACHE_SECONDS.
 */
export const HEALTH_WAIT_MS = 3_000;

type OutboxStatus = "pending" | "sending" | "sent" | "dead" | "cancelled";

/**
 * The tracker stage for the owner_notify row (PLAN.md section 5.2, "What the tracker shows").
 * `failed`: the last try failed (last_error_code is set). A row put back after a login or
 * configuration error has its attempt refunded (attempts 0) but still shows "delayed": a try failed
 * and another is scheduled. `capped`: the owner_notify cap is full right now, so the claim holds the
 * row back; that is "delayed" too, before any try.
 *
 * Otherwise a row never tried stays "received", however long it has waited: the API reports only
 * what is true of the row. The web shows a long "received" (over 20 s) with the delayed text.
 */
export function stageFor(status: OutboxStatus, attempts: number, failed = false, capped = false): ContactStage {
  switch (status) {
    case "pending":
      return attempts > 0 || failed || capped ? "delayed" : "received";
    case "sending":
      return "sending";
    case "sent":
      return "sent";
    case "dead":
    case "cancelled":
      return "saved";
  }
}

function notFound(res: express.Response): void {
  res.status(404).json({ error: "not_found" });
}

/** The like button's path: the only one that takes PUT and DELETE. */
const LIKE_PATH = "/api/like";

/**
 * CORS by hand: only the web origin, never credentials, and the two request headers the form sends.
 * Methods: PUT and DELETE for the like path only; GET and POST everywhere else.
 */
function cors(webOrigin: string): RequestHandler {
  return (req, res, next) => {
    res.vary("Origin");
    const origin = req.get("origin");
    const allowed = origin === webOrigin;
    if (allowed) {
      res.set("Access-Control-Allow-Origin", origin);
    }
    if (req.method === "OPTIONS") {
      if (allowed) {
        res.set({
          "Access-Control-Allow-Methods": req.path === LIKE_PATH ? "PUT, DELETE" : "GET, POST",
          "Access-Control-Allow-Headers": "Content-Type, X-Status-Token",
          "Access-Control-Max-Age": "600",
        });
      }
      res.status(204).end();
      return;
    }
    next();
  };
}

export function createApp(deps: AppDeps): express.Express {
  const { config, pool, logger } = deps;
  const now = deps.now ?? Date.now;
  const app = express();

  app.disable("x-powered-by");
  app.set("etag", false);
  app.set("trust proxy", config.trustProxy);

  // One line per request: method, matched route, status, time. Never a body, query or header.
  app.use((req, res, next) => {
    const start = performance.now();
    res.on("finish", () => {
      const route = (req.route as { path?: string } | undefined)?.path;
      logger.info(
        { method: req.method, route: route ? `${req.baseUrl}${route}` : "(unmatched)", status: res.statusCode, ms: Math.round(performance.now() - start) },
        "request",
      );
    });
    next();
  });

  // Inline sending: after any request but the health check (a host's own checks must not wake the database),
  // give due retries a chance. nudge() itself runs at most every 30 s and never throws.
  const sender = deps.sender;
  if (sender) {
    app.use((req, res, next) => {
      // Read while the request is in flight: on Vercel this is the request's own waitUntil.
      const after = afterResponse(requestWaitUntil());
      res.locals.after = after;
      res.once("close", () => after.closed());
      // Matched like Express matches the route: any case, with or without a trailing slash.
      if (req.method !== "OPTIONS" && req.path.replace(/\/+$/, "").toLowerCase() !== "/api/health") {
        res.on("finish", () => {
          after.add(sender.nudge());
        });
      }
      next();
    });
  }

  // Behind a proxy with TRUST_PROXY off, every caller has the proxy's address: one visitor in total and
  // one shared rate limit. Said once per process, naming no address or header value.
  if (config.trustProxy === false) {
    let warned = false;
    app.use((req, _res, next) => {
      if (!warned && req.get("x-forwarded-for") !== undefined) {
        warned = true;
        logger.warn(
          "a request came with X-Forwarded-For while TRUST_PROXY is false: behind a proxy every visitor shares one address (the counter sticks at 1); set TRUST_PROXY for the host",
        );
      }
      next();
    });
  }

  // A JSON-only API: no content of its own may load anything or be framed.
  app.use(
    helmet({
      contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'none'"] } },
      frameguard: { action: "deny" },
    }),
  );
  app.use(cors(config.webOrigin));

  const rateLimited: RequestHandler = (_req, res) => {
    res.status(429).json({ error: "rate_limited" });
  };
  // In this process's memory, or in Postgres shared by every instance (RATE_LIMIT_STORE; rate-limit.ts).
  const limiter = limiterFactory({ store: config.rateLimitStore, pool, secret: config.ipHmacSecret, rateLimited });
  const contactLimiter = limiter("contact", 60 * 60 * 1000, config.limits.contactPerHour);
  const statusLimiter = limiter("status", 60 * 1000, config.limits.statusPerMinute);
  const noStore: RequestHandler = (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  };

  app.get("/api/contact/ticket", noStore, (_req, res) => {
    res.json({ ticket: issueTicket(config.ticketSecret, now()) });
  });

  // The limiter runs before the body is read, so oversized and invalid bodies count too.
  // no-store first: the 202 carries the status token, and the 400 / 429 answers are never cached either.
  app.post("/api/contact", noStore, contactLimiter, express.json({ limit: "10kb" }), async (req, res) => {
    const parsed = parseContactForm(req.body);
    if (!parsed.ok) {
      res.status(400).json({ errors: parsed.errors });
      return;
    }
    const form = parsed.data;

    // Trap rules: a hit looks like success and stores nothing. A correctly signed ticket that is
    // only too old is a real visitor who left the form open: tell them, so nothing is lost silently.
    const ticket = checkTicket(form.ticket, config.ticketSecret, now());
    const trap = !isTrapEmpty(form) ? "trap_field" : ticket !== "ok" && ticket !== "too_old" ? `ticket_${ticket}` : null;
    if (trap) {
      logger.info({ trap }, "contact trap hit");
      res.status(202).json(fakeAccepted());
      return;
    }
    if (ticket === "too_old") {
      logger.info("contact ticket expired");
      res.status(400).json({ errors: { ticket: CONTACT_TICKET_EXPIRED_MESSAGE } });
      return;
    }

    const token = newStatusToken();
    const id = await withTransaction(pool, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `insert into contact_messages
           (name, email, company, message, ip_hmac, status_token_hash, status_token_expires_at)
         values ($1, $2, $3, $4, $5, $6, now() + make_interval(mins => $7))
         returning id`,
        [form.name, form.email, form.company || null, form.message, ipHmac(config.ipHmacSecret, clientIp(req)), hashStatusToken(token), STATUS_TOKEN_TTL_MINUTES],
      );
      const messageId = rows[0]!.id;
      await client.query("insert into email_outbox (message_id, kind) values ($1, 'owner_notify')", [messageId]);
      if (config.visitorAck) {
        await client.query("insert into email_outbox (message_id, kind) values ($1, 'visitor_ack')", [messageId]);
      }
      return messageId;
    });

    logger.info({ messageId: id }, "contact accepted");
    res.status(202).json({ id, token });

    // After the commit (and the answer: the tracker shows each true stage as it happens).
    if (sender) {
      // Inline: send now, in this process. If it fails, the row waits its backoff and a later request retries it.
      afterOf(res).add(sender.kick());
      return;
    }
    // A worker loop: wake it. If the notify is lost, its 30-second timer still finds the row.
    try {
      await pool.query("notify email_outbox");
    } catch (err) {
      logger.warn({ messageId: id, ...errorFields(err) }, "notify failed; the worker timer will pick it up");
    }
  });

  app.get("/api/contact/:id/status", noStore, statusLimiter, async (req, res) => {
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const token = req.get("x-status-token") ?? "";
    if (!UUID_RE.test(id) || token.length === 0 || token.length > STATUS_TOKEN_MAX) {
      notFound(res);
      return;
    }
    // `capped` is counted only for a pending row (the case expression skips the count otherwise).
    const { rows } = await pool.query<{ hash: string; live: boolean; status: OutboxStatus; attempts: number; failed: boolean; capped: boolean }>(
      `select m.status_token_hash as hash, m.status_token_expires_at > now() as live, o.status, o.attempts,
              o.last_error_code is not null as failed,
              case when o.status = 'pending' then ${capUsedSql("'owner_notify'")} >= $2 else false end as capped
         from contact_messages m
         join email_outbox o on o.message_id = m.id and o.kind = 'owner_notify'
        where m.id = $1`,
      [id, config.caps.ownerNotify],
    );
    const row = rows[0];
    const match = hexEqual(hashStatusToken(token), row?.hash ?? DUMMY_HASH);
    if (!row || !match || !row.live) {
      notFound(res);
      return;
    }
    res.json({ stage: stageFor(row.status, row.attempts, row.failed, row.capped) });
  });

  // The database part is cached for 5 s; the in-process "sending paused" flag is read every time.
  // Overlapping calls with an empty or expired cache share one in-flight query.
  let healthCache: { status: "ok" | "degraded"; at: number } | undefined;
  let healthPending: Promise<"ok" | "degraded"> | undefined;
  function databaseHealth(): Promise<"ok" | "degraded"> {
    const t = now();
    if (healthCache && t - healthCache.at < config.healthDbCacheMs) return Promise.resolve(healthCache.status);
    healthPending ??= refreshHealth(t).finally(() => {
      healthPending = undefined;
    });
    return healthPending;
  }
  async function refreshHealth(t: number): Promise<"ok" | "degraded"> {
    let status: "ok" | "degraded" = "ok";
    try {
      // A row held back by a login or configuration error (last_error_code "config:...") is how this
      // process sees a pause in a worker that runs as its own process; the in-memory flag covers
      // WORKER_IN_SERVER.
      const { rows } = await pool.query<{ degraded: boolean }>(
        `select exists (
           select 1 from email_outbox
            where kind = 'owner_notify' and status = 'dead' and dead_at > now() - interval '7 days'
         ) or exists (
           select 1 from email_outbox where status = 'pending' and last_error_code like 'config:%'
         ) as degraded`,
      );
      if (rows[0]?.degraded) status = "degraded";
    } catch (err) {
      logger.warn(errorFields(err), "health: database check failed");
      status = "degraded";
    }
    healthCache = { status, at: t };
    return status;
  }

  /** The database answer, or "degraded" if it takes longer than HEALTH_WAIT_MS (the check goes on and fills the cache). */
  function boundedDatabaseHealth(): Promise<"ok" | "degraded"> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<"degraded">((resolve) => {
      timer = setTimeout(() => resolve("degraded"), HEALTH_WAIT_MS);
    });
    return Promise.race([databaseHealth(), late]).finally(() => clearTimeout(timer));
  }

  app.get("/api/health", noStore, async (_req, res) => {
    const status = isSendingPaused() ? "degraded" : await boundedDatabaseHealth();
    res.json({ status });
  });

  app.use(counterRoutes({ config, pool, limiter, noStore }));

  app.use((_req, res) => {
    notFound(res);
  });

  // Never shows internals. Logs safe error fields only, never the message (see logger.ts).
  // Express knows an error handler by its four parameters, so `_next` stays although unused.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const onError: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
    const e = (err ?? {}) as { name?: string; code?: string; type?: string; status?: number; statusCode?: number };
    // A broken percent-encoding in `:id` fails while the route is matched: answer like an unknown id.
    if (err instanceof URIError) {
      res.set("Cache-Control", "no-store");
      if (!res.headersSent) notFound(res);
      return;
    }
    const status = e.status ?? e.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      const error =
        status === 413 ? "payload_too_large" : status === 415 ? "unsupported_media_type" : e.type === "entity.parse.failed" ? "invalid_json" : "bad_request";
      logger.info({ status, type: e.type }, "client error");
      if (!res.headersSent) res.status(status).json({ error });
      return;
    }
    logger.error(errorFields(err), "request failed");
    if (!res.headersSent) res.status(500).json({ error: "internal" });
  };
  app.use(onError);

  return app;
}
