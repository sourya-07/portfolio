// npm run outbox:list -w @portfolio/api: outbox counts by status and kind, and the dead rows' ids.
import { existsSync } from "node:fs";
import { envFilePath } from "../config.ts";
import { runOutboxList } from "./outbox.ts";

if (existsSync(envFilePath)) process.loadEnvFile(envFilePath);
process.exitCode = await runOutboxList({
  env: process.env,
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
});
