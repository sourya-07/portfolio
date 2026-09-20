import { pino, type DestinationStream, type Logger } from "pino";

/**
 * Keys that may hold the visitor's words or the status token. They are censored wherever they appear
 * at the top level or one level down (for example `{ body: { email } }`). Error logs carry only an
 * error name and code, never `err.message`: JSON parse errors and some Postgres errors quote the input.
 */
const PERSONAL = ["name", "email", "message", "company", "website_url_confirm", "ticket", "token"];
export const REDACT_PATHS = [
  ...PERSONAL,
  ...PERSONAL.map((k) => `*.${k}`),
  'headers["x-status-token"]',
  '*.headers["x-status-token"]',
  'req.headers["x-status-token"]',
];

export function createLogger(options: { level?: string; destination?: DestinationStream } = {}): Logger {
  return pino(
    {
      level: options.level ?? "info",
      redact: { paths: REDACT_PATHS, censor: "[redacted]" },
      base: undefined,
    },
    options.destination,
  );
}

/**
 * Safe fields of an error for a log line: name, code, the stack frames (the "at ..." lines only, so
 * the message line is dropped) and the Postgres fields severity, routine, table and constraint.
 * Never `message`, `detail` or `where`: they can quote the visitor's input.
 */
export function errorFields(err: unknown): Record<string, unknown> {
  if (typeof err !== "object" || err === null) return { errType: typeof err };
  const e = err as { name?: unknown; code?: unknown; message?: unknown; stack?: unknown; severity?: unknown; routine?: unknown; table?: unknown; constraint?: unknown };
  const fields: Record<string, unknown> = { errName: e.name, code: e.code };
  if (typeof e.stack === "string") {
    // Cut the message out first (it may span lines), then keep only the frame lines.
    const stack = typeof e.message === "string" && e.message ? e.stack.split(e.message).join("") : e.stack;
    const frames = stack.split("\n").filter((line) => /^\s+at /.test(line));
    if (frames.length) fields.frames = frames.map((f) => f.trim());
  }
  for (const key of ["severity", "routine", "table", "constraint"] as const) {
    if (e[key] !== undefined) fields[key] = e[key];
  }
  return fields;
}

export type { Logger };
