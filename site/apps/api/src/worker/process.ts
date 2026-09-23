// Run the worker as a process: its own small pool, the mailer from config, and a clean shutdown on
// SIGTERM or SIGINT (stop claiming, finish the current send, close connections, exit 0).
import type { Config } from "../config.ts";
import { createPool } from "../db/pool.ts";
import { errorFields, type Logger } from "../logger.ts";
import { createMailer, type Mailer } from "../mail/transport.ts";
import { createWorker, type Worker, type WorkerOptions } from "./loop.ts";

/** Longer than one SMTP send can take (SMTP_SEND_DEADLINE_MS) plus the finish. */
const HARD_EXIT_MS = 120_000;

export type WorkerProcessOptions = {
  config: Config;
  logger: Logger;
  /** Defaults to the mailer the config names. */
  mailer?: Mailer;
  exit?: (code: number) => void;
  worker?: Partial<Pick<WorkerOptions, "tickMs" | "pauseRetryMs">>;
};

export async function runWorkerProcess(options: WorkerProcessOptions): Promise<Worker> {
  const { config, logger } = options;
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const pool = createPool(config.databaseUrl, logger, 2, { connectTimeoutMs: config.dbConnectTimeoutMs });
  const mailer = options.mailer ?? createMailer(config.mail);
  const worker = createWorker({
    mode: "listen",
    pool,
    listenConnectionString: config.databaseUrl,
    mailer,
    mail: config.mail,
    logger,
    visitorAck: config.visitorAck,
    caps: config.caps,
    retentionMonths: config.retentionMonths,
    ...options.worker,
  });

  let stopping = false;
  async function shutdown(signal: string): Promise<void> {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, "worker stopping: finishing the current send");
    setTimeout(() => {
      logger.error("worker did not stop in time; exiting");
      exit(1);
    }, HARD_EXIT_MS).unref();
    try {
      await worker.stop();
      mailer.close();
      await pool.end();
      exit(0);
    } catch (err) {
      logger.error(errorFields(err), "worker shutdown failed");
      exit(1);
    }
  }
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await worker.start();
  logger.info({ transport: config.mail.transport }, "email worker running");
  return worker;
}
