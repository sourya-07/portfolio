// MAIL_TRANSPORT=resend: one HTTPS POST per mail to Resend's API (POST /emails, Authorization: Bearer key),
// with plain fetch. For hosts that block the SMTP ports (Render's free plan). The same OutgoingMail as the
// other transports: From and the owner's To from config, the visitor's address only as an address (never
// with a display name), and the visitor's words only in the plain-text body.
//
// Errors carry codes only: the HTTP status, Resend's error name (a fixed token such as validation_error) and,
// for a network failure, the system code under it. The response body's `message` can quote an address, so
// it is never read into an error, a log or the database. The API key is only ever put in the header.
import type { Address } from "nodemailer";
import type { ResendConfig } from "../config.ts";
import type { Mailer, OutgoingMail } from "./transport.ts";

/** The whole request, end to end. Under the 2-minute sweep window, like the SMTP deadline. */
export const RESEND_TIMEOUT_MS = 30_000;

/** A failed Resend send, with codes only (see the file comment). errors.ts classifies it. */
export class ResendSendError extends Error {
  /** "HTTP" (an answer with an error status), "NETWORK" (no answer), "TIMEOUT" or "BAD_RESPONSE". */
  readonly code: string;
  /** The HTTP status, when there was an answer. */
  readonly httpStatus?: number;
  /** Resend's error name, upper-cased (e.g. VALIDATION_ERROR), when it was a plain token. */
  readonly resendName?: string;
  /** For NETWORK: the system code under the fetch error (e.g. ECONNREFUSED), when it was a plain token. */
  readonly originalCode?: string;

  constructor(fields: { code: string; httpStatus?: number; resendName?: string; originalCode?: string }) {
    super(`Resend send failed (${[fields.code, fields.httpStatus, fields.resendName, fields.originalCode].filter(Boolean).join(" ")})`);
    this.name = "ResendSendError";
    this.code = fields.code;
    if (fields.httpStatus !== undefined) this.httpStatus = fields.httpStatus;
    if (fields.resendName !== undefined) this.resendName = fields.resendName;
    if (fields.originalCode !== undefined) this.originalCode = fields.originalCode;
  }
}

const TOKEN = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const token = (v: unknown): string | undefined => (typeof v === "string" && TOKEN.test(v) ? v.toUpperCase() : undefined);

/** An address object as Resend takes it: the bare address (the display name is always empty here). */
function addr(a: string | Address): string {
  return typeof a === "string" ? a : (a.address ?? "");
}

/** The JSON body for POST /emails. Exported for the tests. */
export function resendPayload(mail: OutgoingMail): Record<string, unknown> {
  return {
    from: mail.from,
    to: [addr(mail.to)],
    subject: mail.subject,
    text: mail.text,
    ...(mail.replyTo ? { reply_to: addr(mail.replyTo) } : {}),
  };
}

/** The system code under a fetch failure (undici puts it on `cause`). */
function causeCode(err: unknown): string | undefined {
  const cause = (err as { cause?: { code?: unknown } } | null)?.cause;
  return token(cause?.code);
}

export function createResendMailer(config: ResendConfig, options: { fetch?: typeof fetch; timeoutMs?: number } = {}): Mailer {
  const doFetch = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? RESEND_TIMEOUT_MS;
  const url = `${config.apiUrl}/emails`;
  return {
    async send(mail) {
      const signal = AbortSignal.timeout(timeoutMs);
      let res: Response;
      try {
        res = await doFetch(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(resendPayload(mail)),
          signal,
          redirect: "error",
        });
      } catch (err) {
        if (signal.aborted) throw new ResendSendError({ code: "TIMEOUT" });
        const originalCode = causeCode(err);
        throw new ResendSendError({ code: "NETWORK", ...(originalCode ? { originalCode } : {}) });
      }
      // A body that cannot be read (bad JSON, or it stalled past the deadline) changes nothing: the status
      // already says what happened. A 2xx stays a success (never sent twice); an error keeps its status.
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const resendName = token((body as { name?: unknown } | null)?.name);
        throw new ResendSendError({ code: "HTTP", httpStatus: res.status, ...(resendName ? { resendName } : {}) });
      }
      const id = (body as { id?: unknown } | null)?.id;
      // The mail was accepted (2xx) even if the body is odd: never report it as failed, or it could go twice.
      return { messageId: typeof id === "string" && id.length <= 200 ? id : `resend-${res.status}` };
    },
    close() {},
  };
}
