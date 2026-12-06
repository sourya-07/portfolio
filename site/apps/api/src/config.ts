// Configuration from the environment, validated at start. The process refuses to start on a missing
// or bad value. The error lists variable names only, never values (some are secrets).
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const secret = z
  .string()
  .refine((v) => !v.startsWith("CHANGE_ME"), { error: "is still the placeholder; set a real value", abort: true })
  .refine((v) => v.length >= 32, { error: "must be at least 32 characters" });
const bool = z.stringbool({ truthy: ["true", "1"], falsy: ["false", "0"] });

/**
 * Express `trust proxy`: false (default), a hop count, or an address list such as "loopback". `true` is
 * refused: Express would then take the left-most X-Forwarded-For value, which the client writes, and one
 * visitor could dodge the rate limit (and spoil the address HMAC) with a made-up header.
 */
const trustProxy = z
  .string()
  .trim()
  .min(1)
  .refine((v) => v.toLowerCase() !== "true", {
    error: "true is not allowed; use a hop count such as 1, or an address list such as loopback",
    abort: true,
  })
  .transform((v): false | number | string => {
    if (v === "false") return false;
    if (/^\d+$/.test(v)) return Number(v);
    return v;
  });

export const configSchema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, { error: "must be a postgres:// URL" }),
  PORT: z.coerce.number().int().min(1).max(65535).default(5181),
  WEB_ORIGIN: z.url({ protocol: /^https?$/, error: "must be an http(s) origin" }).transform((v) => new URL(v).origin),
  TICKET_SECRET: secret,
  IP_HMAC_SECRET: secret,
  RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).default(5),
  // The visitor count and the like button, per address per hour, each with its own limiter.
  VISIT_LIMIT_PER_HOUR: z.coerce.number().int().min(1).default(30),
  LIKE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).default(30),
  STATS_LIMIT_PER_HOUR: z.coerce.number().int().min(1).default(120),
  // Unset: false, except on Vercel (VERCEL=1), where it is 1 (see vercelDefaults below).
  TRUST_PROXY: trustProxy.optional(),
  // Where the rate-limit counters live. memory: in this process (right for one long-lived server). postgres: the
  // rate_limits table, shared by every instance (needed on a serverless host). Unset: postgres on Vercel, else memory.
  RATE_LIMIT_STORE: z.enum(["memory", "postgres"]).optional(),
  MAIL_TRANSPORT: z.enum(["json", "smtp", "resend"]).default("json"),
  MAIL_OUT_DIR: z.string().min(1).default("mail-out"),
  OWNER_EMAIL: z.email(),
  MAIL_FROM: z.string().trim().min(3),
  VISITOR_ACK: bool.default(false),
  // inline (the default, for hosts that sleep): the server sends each mail right after the message is stored and
  // retries due rows on start and on later requests; no LISTEN, no timer. listen: the worker loop (LISTEN plus a
  // 30-second timer), in this process with WORKER_IN_SERVER=true or as its own process (npm run worker).
  // Unset: listen when WORKER_IN_SERVER=true (the earlier setups keep working), otherwise inline.
  WORKER_MODE: z.enum(["inline", "listen"]).optional(),
  WORKER_IN_SERVER: bool.default(false),
  // A cold database (Neon free scales to zero) takes a few seconds to take the first connection.
  DB_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(10_000),
  // Connections per process. A serverless instance needs few (it serves one request at a time or a handful with
  // fluid compute), and every instance holds its own. Unset: 2 on Vercel, else 5.
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).optional(),
  // An unused connection is closed after this long. Short on Vercel (an idle instance should not hold the database
  // open). Unset: 5000 on Vercel, else 30000.
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(600_000).optional(),
  // How long /api/health reuses its database answer. A long value lets a scale-to-zero database sleep between
  // visitors even while the host runs health checks.
  HEALTH_DB_CACHE_SECONDS: z.coerce.number().int().min(1).max(86_400).default(5),
  // Rolling 24-hour caps per mail kind (PLAN.md 5.2 step 3). A row held by its cap waits; it is never claimed.
  // The owner's cap is at least 1: 0 would hold every owner mail forever while health says ok.
  CAP_OWNER_24H: z.coerce.number().int().min(1).default(50),
  CAP_ACK_24H: z.coerce.number().int().min(0).default(20),
  // Messages older than this many months are deleted by the daily retention sweep (step 10).
  RETENTION_MONTHS: z.coerce.number().int().min(1).max(120).default(12),
  // SMTP: read only when MAIL_TRANSPORT=smtp (then SMTP_HOST is required).
  SMTP_HOST: z.string().trim().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  // Resend: read only when MAIL_TRANSPORT=resend (then RESEND_API_KEY is required). HTTPS, so it works where
  // the host blocks the SMTP ports.
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  RESEND_API_URL: z.url({ protocol: /^https?$/, error: "must be an http(s) URL" }).default("https://api.resend.com"),
  // Set to "1" by Vercel itself (build and functions). Changes the defaults above and refuses what cannot work there.
  VERCEL: z.string().optional(),
}).superRefine((e, ctx) => {
  if (e.TICKET_SECRET === e.IP_HMAC_SECRET) {
    ctx.addIssue({ code: "custom", message: "must differ from TICKET_SECRET", path: ["IP_HMAC_SECRET"] });
  }
  if (e.MAIL_TRANSPORT === "smtp" && !e.SMTP_HOST) {
    ctx.addIssue({ code: "custom", message: "is required when MAIL_TRANSPORT=smtp", path: ["SMTP_HOST"] });
  }
  if (e.MAIL_TRANSPORT === "resend" && !e.RESEND_API_KEY) {
    ctx.addIssue({ code: "custom", message: "is required when MAIL_TRANSPORT=resend", path: ["RESEND_API_KEY"] });
  }
  if (e.WORKER_MODE === "inline" && e.WORKER_IN_SERVER) {
    ctx.addIssue({ code: "custom", message: "is for WORKER_MODE=listen; WORKER_MODE=inline already sends from the server", path: ["WORKER_IN_SERVER"] });
  }
  if (e.VERCEL === "1") {
    // A Vercel function has no writable app folder, no long-lived process and no timer: mail goes over the network,
    // sent inline after the response.
    if (e.MAIL_TRANSPORT === "json") {
      ctx.addIssue({ code: "custom", message: "json writes files, which a Vercel function cannot keep; use resend (or smtp) on Vercel", path: ["MAIL_TRANSPORT"] });
    }
    if (e.WORKER_MODE === "listen" || e.WORKER_IN_SERVER) {
      ctx.addIssue({ code: "custom", message: "must be inline on Vercel (a function has no long-lived LISTEN connection or timer)", path: [e.WORKER_IN_SERVER ? "WORKER_IN_SERVER" : "WORKER_MODE"] });
    }
    if (e.RATE_LIMIT_STORE === "memory") {
      ctx.addIssue({ code: "custom", message: "memory is per instance on Vercel; use postgres (or leave it unset)", path: ["RATE_LIMIT_STORE"] });
    }
  }
  if (e.SMTP_USER && !e.SMTP_PASS) {
    ctx.addIssue({ code: "custom", message: "is required when SMTP_USER is set", path: ["SMTP_PASS"] });
  }
});

export type Env = z.output<typeof configSchema>;

export type SmtpConfig = { host: string; port: number; secure: boolean; user?: string; pass?: string };

export type ResendConfig = { apiKey: string; apiUrl: string };

export type MailConfig = {
  transport: "json" | "smtp" | "resend";
  /** json: each message is written here as a file (relative paths are under apps/api). */
  outDir: string;
  ownerEmail: string;
  from: string;
  /** Present only when transport is "smtp". */
  smtp?: SmtpConfig;
  /** Present only when transport is "resend". */
  resend?: ResendConfig;
};

/** Mails of one kind allowed per rolling 24 hours. */
export type Caps = { ownerNotify: number; visitorAck: number };

export type Config = {
  databaseUrl: string;
  port: number;
  webOrigin: string;
  ticketSecret: string;
  ipHmacSecret: string;
  trustProxy: false | number | string;
  mail: MailConfig;
  visitorAck: boolean;
  /** inline: send after store, retry on start and later requests. listen: the LISTEN + timer worker loop. */
  workerMode: "inline" | "listen";
  /** listen mode only: run the worker loop inside the server process. */
  workerInServer: boolean;
  /** pg connection timeout (a cold database takes longer for the first connection). */
  dbConnectTimeoutMs: number;
  /** pg pool size for this process. */
  dbPoolMax: number;
  /** An idle pg connection is closed after this long. */
  dbIdleTimeoutMs: number;
  /** Where the rate-limit counters live. */
  rateLimitStore: "memory" | "postgres";
  /** Running on Vercel (VERCEL=1). */
  onVercel: boolean;
  /** /api/health reuses its database answer for this long. */
  healthDbCacheMs: number;
  caps: Caps;
  /** contact_messages older than this are deleted once a day; visitor and like rows are folded into the totals. */
  retentionMonths: number;
  limits: {
    /** POST /api/contact per address per hour. */
    contactPerHour: number;
    /** GET /api/contact/:id/status per address per minute. */
    statusPerMinute: number;
    /** POST /api/visit per address per hour. */
    visitPerHour: number;
    /** PUT and DELETE /api/like together, per address per hour. */
    likePerHour: number;
    /** GET /api/stats per address per hour. */
    statsPerHour: number;
  };
};

export class ConfigError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Invalid configuration: ${problems.join("; ")}`);
    this.name = "ConfigError";
    this.problems = problems;
  }
}

const SMTP_KEYS = ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS"] as const;
const RESEND_KEYS = ["RESEND_API_KEY", "RESEND_API_URL"] as const;

/**
 * The SMTP variables are read only when MAIL_TRANSPORT=smtp and the Resend ones only when it is resend: for
 * any other transport they are dropped before validation, so a leftover or half-filled block never stops the
 * server or the worker. In its own mode an empty value counts as unset (an uncommented `SMTP_USER=` means no
 * login, not an error).
 */
function transportInput(env: Record<string, string | undefined>): Record<string, string | undefined> {
  const input = { ...env };
  const groups = [
    [env.MAIL_TRANSPORT === "smtp", SMTP_KEYS],
    [env.MAIL_TRANSPORT === "resend", RESEND_KEYS],
  ] as const;
  for (const [active, keys] of groups) {
    for (const key of keys) {
      if (!active || input[key]?.trim() === "") delete input[key];
    }
  }
  return input;
}

/**
 * In production the mail transport is never left to the default: the json default "sends" every
 * message into a local folder, the row becomes "sent", and nobody gets the mail.
 */
function productionProblems(env: Record<string, string | undefined>): string[] {
  if (env.NODE_ENV !== "production") return [];
  // An empty value is already refused by the enum, so only a missing one is added here.
  return env.MAIL_TRANSPORT === undefined ? ["MAIL_TRANSPORT: must be set explicitly when NODE_ENV=production"] : [];
}

/** Parse an environment object. Throws ConfigError naming the bad variables (never their values). */
export function parseConfig(env: Record<string, string | undefined>): Config {
  const r = configSchema.safeParse(transportInput(env));
  const extra = productionProblems(env);
  if (!r.success || extra.length > 0) {
    const problems = (r.success ? [] : r.error.issues).map((i) => {
      const key = i.path.join(".") || "(env)";
      return `${key}: ${env[key] === undefined ? "missing" : i.message}`;
    });
    throw new ConfigError([...problems, ...extra]);
  }
  const e = r.data;
  const vercel = e.VERCEL === "1";
  return {
    databaseUrl: e.DATABASE_URL,
    port: e.PORT,
    webOrigin: e.WEB_ORIGIN,
    ticketSecret: e.TICKET_SECRET,
    ipHmacSecret: e.IP_HMAC_SECRET,
    // Vercel's edge writes X-Forwarded-For itself (one hop in front of the function); see apps/api/README.md.
    trustProxy: e.TRUST_PROXY ?? (vercel ? 1 : false),
    mail: {
      transport: e.MAIL_TRANSPORT,
      outDir: e.MAIL_OUT_DIR,
      ownerEmail: e.OWNER_EMAIL,
      from: e.MAIL_FROM,
      ...(e.MAIL_TRANSPORT === "smtp" && e.SMTP_HOST
        ? {
            smtp: {
              host: e.SMTP_HOST,
              port: e.SMTP_PORT,
              secure: e.SMTP_SECURE,
              ...(e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : {}),
            },
          }
        : {}),
      ...(e.MAIL_TRANSPORT === "resend" && e.RESEND_API_KEY
        ? { resend: { apiKey: e.RESEND_API_KEY, apiUrl: e.RESEND_API_URL.replace(/\/+$/, "") } }
        : {}),
    },
    visitorAck: e.VISITOR_ACK,
    workerMode: e.WORKER_MODE ?? (e.WORKER_IN_SERVER ? "listen" : "inline"),
    workerInServer: e.WORKER_IN_SERVER,
    dbConnectTimeoutMs: e.DB_CONNECT_TIMEOUT_MS,
    dbPoolMax: e.DB_POOL_MAX ?? (vercel ? 2 : 5),
    dbIdleTimeoutMs: e.DB_IDLE_TIMEOUT_MS ?? (vercel ? 5_000 : 30_000),
    rateLimitStore: e.RATE_LIMIT_STORE ?? (vercel ? "postgres" : "memory"),
    onVercel: vercel,
    healthDbCacheMs: e.HEALTH_DB_CACHE_SECONDS * 1000,
    caps: { ownerNotify: e.CAP_OWNER_24H, visitorAck: e.CAP_ACK_24H },
    retentionMonths: e.RETENTION_MONTHS,
    limits: {
      contactPerHour: e.RATE_LIMIT_PER_HOUR,
      statusPerMinute: 120,
      visitPerHour: e.VISIT_LIMIT_PER_HOUR,
      likePerHour: e.LIKE_LIMIT_PER_HOUR,
      statsPerHour: e.STATS_LIMIT_PER_HOUR,
    },
  };
}

/** apps/api, found from this file (src/ or dist/). */
export const apiRoot = fileURLToPath(new URL("..", import.meta.url));

/** apps/api/.env, found from this file (src/ or dist/). */
export const envFilePath = fileURLToPath(new URL("../.env", import.meta.url));

/**
 * Load apps/api/.env into process.env if it exists (Node's built-in loader; variables already set in
 * the environment win), then parse.
 */
export function loadConfig(): Config {
  if (existsSync(envFilePath)) process.loadEnvFile(envFilePath);
  return parseConfig(process.env);
}
