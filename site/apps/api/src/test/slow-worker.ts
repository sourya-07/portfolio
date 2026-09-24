// Child process for the SIGTERM test (worker/loop.test.ts). Runs the real worker process wiring
// (runWorkerProcess with its signal handlers) against portfolio_test only, with a mailer that takes
// SLOW_SEND_MS per send. Prints READY, SENDING <id>, SENT <id> and EXIT <code> on stdout.
import pg from "pg";
import { createLogger } from "../logger.ts";
import type { Mailer } from "../mail/transport.ts";
import { runWorkerProcess } from "../worker/process.ts";
import { TEST_DATABASE, testConfig, testDatabaseUrl } from "./env.ts";

const url = testDatabaseUrl();
const check = new pg.Client({ connectionString: url });
await check.connect();
const { rows } = await check.query<{ db: string }>("select current_database() as db");
await check.end();
if (rows[0]?.db !== TEST_DATABASE) {
  console.log("REFUSED");
  process.exit(2);
}

const slowMs = Number(process.env.SLOW_SEND_MS ?? "1500");
const mailer: Mailer = {
  async send(_mail, outboxId) {
    console.log(`SENDING ${outboxId}`);
    await new Promise((resolve) => setTimeout(resolve, slowMs));
    console.log(`SENT ${outboxId}`);
    return { messageId: `<slow-${outboxId}@localhost>` };
  },
  close() {},
};

await runWorkerProcess({
  config: testConfig({ DATABASE_URL: url }),
  logger: createLogger({ level: "silent" }),
  mailer,
  exit: (code) => {
    console.log(`EXIT ${code}`);
    process.exit(code);
  },
  worker: { tickMs: 60_000 },
});
console.log("READY");
