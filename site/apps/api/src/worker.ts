// Email worker entry point (PLAN.md section 5.2). Dev: `npm run worker`; production:
// `node --conditions=compiled dist/worker.js`.
import { ConfigError, loadConfig } from "./config.ts";
import { createLogger, errorFields } from "./logger.ts";
import { runWorkerProcess } from "./worker/process.ts";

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

try {
  await runWorkerProcess({ config, logger });
} catch (err) {
  logger.fatal(errorFields(err), "worker failed to start");
  process.exit(1);
}
