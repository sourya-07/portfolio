// HTTP entry point. The mail is sent one of two ways (WORKER_MODE):
// - inline (default): this process sends each mail right after the message is stored, and retries due rows
//   on start and on later requests. No LISTEN connection and no timer, so a host that sleeps when idle and a
//   database that scales to zero can both sleep.
// - listen: the worker loop (LISTEN plus a 30-second timer) runs in this process with WORKER_IN_SERVER=true,
//   otherwise as its own process (`worker.ts`); this process only sends NOTIFY.
import { createApp } from "./app.ts";
import { ConfigError, loadConfig } from "./config.ts";
import { createPool, waitForDatabase } from "./db/pool.ts";
import { createLogger, errorFields } from "./logger.ts";
import { createMailer } from "./mail/transport.ts";
import { createWorker, type Worker } from "./worker/loop.ts";

const logger = createLogger();

let config;
try {
  config = loadConfig();
} catch (err) {
  if (err instanceof ConfigError) {
    logger.fatal({ problems: err.problems }, "refusing to start: bad configuration");
    process.exit(1);
  }
  throw err;
}

const pool = createPool(config.databaseUrl, logger, config.dbPoolMax, { connectTimeoutMs: config.dbConnectTimeoutMs, idleTimeoutMs: config.dbIdleTimeoutMs });

const inline = config.workerMode === "inline";
let worker: Worker | undefined;
let mailer: ReturnType<typeof createMailer> | undefined;
if (inline || config.workerInServer) {
  mailer = createMailer(config.mail);
  worker = createWorker({
    mode: inline ? "inline" : "listen",
    pool,
    listenConnectionString: config.databaseUrl,
    mailer,
    mail: config.mail,
    logger,
    visitorAck: config.visitorAck,
    caps: config.caps,
    retentionMonths: config.retentionMonths,
  });
}

const app = createApp({ config, pool, logger, ...(inline && worker ? { sender: worker } : {}) });

if (worker) {
  const w = worker;
  const where = inline ? "mail is sent inline by the server (no worker loop)" : "email worker running in the server process";
  // A cold database may need a few tries; the first tick then takes back rows a previous run left.
  waitForDatabase(pool, logger)
    .then(() => w.start())
    .then(
      () => logger.info({ transport: config.mail.transport, mode: config.workerMode }, where),
      (err: unknown) => logger.error(errorFields(err), "email sender failed to start"),
    );
}

const server = app.listen(config.port, (error?: Error) => {
  if (error) {
    logger.fatal(errorFields(error), "could not listen");
    process.exit(1);
  }
  logger.info({ port: config.port }, "api listening");
});

let stopping = false;
function shutdown(signal: string): void {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, "shutting down");
  // The sender first: it finishes its current send (up to the mail deadline) before the pool closes.
  const workerStopped = worker ? worker.stop().finally(() => mailer?.close()) : Promise.resolve();
  server.close(() => {
    workerStopped
      .then(() => pool.end())
      .then(
        () => process.exit(0),
        () => process.exit(1),
      );
  });
  setTimeout(() => process.exit(1), worker ? 120_000 : 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
