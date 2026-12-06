// The API as one Vercel function (the whole Express app; the site's /api/* paths are routed to it, same origin).
// scripts/bundle-vercel.mjs bundles this file into dist/vercel/ and site/scripts/vercel-output.mjs puts that into
// the deployment (.vercel/output/functions/api/index.func).
//
// Built for a fast first answer: nothing happens when the module loads except the imports; the configuration, the
// pool (DB_POOL_MAX, 2 by default here) and the app are made on the first request and reused by every later
// request the same instance serves. Creating the pool opens no connection; the first query does. No server is
// started (no listen), no worker loop, no timer: mail goes inline (WORKER_MODE=inline) under the request's
// waitUntil (wait-until.ts), and rows waiting for a retry go on a later request (the nudge after each request).
// The SMTP and json transports (nodemailer) are loaded only when configured; Resend is plain fetch.
import type { IncomingMessage, ServerResponse } from "node:http";
import type express from "express";
import type pg from "pg";
import { createApp } from "./app.ts";
import { ConfigError, parseConfig, type Config, type MailConfig } from "./config.ts";
import { createPool } from "./db/pool.ts";
import { createLogger, errorFields, type Logger } from "./logger.ts";
import { createResendMailer } from "./mail/resend.ts";
import type { Mailer } from "./mail/transport.ts";
import { createWorker, type Worker } from "./worker/loop.ts";

export type VercelState = { config: Config; pool: pg.Pool; worker: Worker; app: express.Express };
export type Handler = (req: IncomingMessage, res: ServerResponse) => void;

/** Resend needs nothing beyond fetch; the other transports pull in nodemailer, so they load on the first send. */
function mailerFor(mail: MailConfig): Mailer {
  if (mail.transport === "resend" && mail.resend) return createResendMailer(mail.resend);
  let real: Promise<Mailer> | undefined;
  const get = () => (real ??= import("./mail/transport.ts").then((m) => m.createMailer(mail)));
  return {
    send: async (message, outboxId) => (await get()).send(message, outboxId),
    close: () => {
      void real?.then((m) => m.close(), () => undefined);
    },
  };
}

/** Builds the app from an environment. Throws ConfigError on a bad one. */
export function createVercelState(env: Record<string, string | undefined>, logger: Logger): VercelState {
  const config = parseConfig(env);
  const pool = createPool(config.databaseUrl, logger, config.dbPoolMax, {
    connectTimeoutMs: config.dbConnectTimeoutMs,
    idleTimeoutMs: config.dbIdleTimeoutMs,
  });
  const worker = createWorker({
    mode: "inline",
    pool,
    mailer: mailerFor(config.mail),
    mail: config.mail,
    logger,
    visitorAck: config.visitorAck,
    caps: config.caps,
    retentionMonths: config.retentionMonths,
  });
  const app = createApp({ config, pool, logger, sender: worker });
  return { config, pool, worker, app };
}

function internalError(res: ServerResponse): void {
  res.statusCode = 500;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end('{"error":"internal"}');
}

/**
 * The function's request handler. The app is made on the first request; a bad configuration is logged once (variable
 * names only, never values) and every request then answers 500 { error: "internal" }, like any other failure.
 */
export function createVercelHandler(options: { env?: Record<string, string | undefined>; logger?: Logger } = {}): Handler & { state(): VercelState | undefined } {
  let state: VercelState | undefined;
  let broken = false;
  const handler = (req: IncomingMessage, res: ServerResponse) => {
    if (!state && !broken) {
      const logger = options.logger ?? createLogger();
      try {
        state = createVercelState(options.env ?? process.env, logger);
      } catch (err) {
        broken = true;
        if (err instanceof ConfigError) logger.fatal({ problems: err.problems }, "refusing to serve: bad configuration");
        else logger.fatal(errorFields(err), "refusing to serve: the app could not be made");
      }
    }
    if (!state) {
      internalError(res);
      return;
    }
    state.app(req, res);
  };
  return Object.assign(handler, { state: () => state });
}

export default createVercelHandler();
