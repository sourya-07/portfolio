// npm run outbox:requeue -w @portfolio/api -- <id> | --all-dead: put rows back to pending.
import { existsSync } from "node:fs";
import { envFilePath } from "../config.ts";
import { runOutboxRequeue } from "./outbox.ts";

if (existsSync(envFilePath)) process.loadEnvFile(envFilePath);
process.exitCode = await runOutboxRequeue(process.argv.slice(2), {
  env: process.env,
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
});
