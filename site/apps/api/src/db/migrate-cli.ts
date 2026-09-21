// npm run db:migrate -w @portfolio/api: apply pending migrations to DATABASE_URL.
import { loadConfig } from "../config.ts";
import { createLogger, errorFields } from "../logger.ts";
import { migrate } from "./migrate.ts";
import { createPool, waitForDatabase } from "./pool.ts";

const config = loadConfig();
const logger = createLogger();
const pool = createPool(config.databaseUrl, logger, 1, { connectTimeoutMs: config.dbConnectTimeoutMs });
try {
  // A database that scales to zero may take a few tries to answer; the first real query below then fails loudly if it never does.
  await waitForDatabase(pool, logger);
  const { rows } = await pool.query<{ db: string }>("select current_database() as db");
  const applied = await migrate(pool);
  logger.info({ database: rows[0]?.db, applied }, applied.length ? "migrations applied" : "schema is up to date");
} catch (err) {
  // The operator's own SQL and this runner's checks: the message is needed and holds no visitor data.
  const e = err as Error;
  logger.error({ ...errorFields(err), reason: e.message }, "migration failed");
  process.exitCode = 1;
} finally {
  await pool.end();
}
