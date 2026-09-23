// Failure classes for a send (PLAN.md section 5.2 step 6), read from the fields Nodemailer 10 puts on
// its errors (dist/esm/errors.d.ts, NodemailerError): `code` (ERROR_CODES), `originalCode` (the
// system code under it, such as ECONNREFUSED), `command` (the SMTP command in flight: "CONN" for
// socket-level events, "API" for local checks, otherwise "EHLO", "STARTTLS", "AUTH PLAIN",
// "MAIL FROM", "RCPT TO", "DATA"), `responseCode` with `permanent` (set from the reply class), and
// `timeoutType` (which wait an ETIMEDOUT ended). With command "DATA", `code` tells the two apart:
// EENVELOPE is a refusal of the DATA command (before the body), EMESSAGE a refusal of the body.
//
// Only codes are kept from an error. `message`, `response`, `recipient` and `rejected` can carry an
// address and are never read into a log or the database.
import type { OutboxKind } from "../mail/messages.ts";
import { ResendSendError } from "../mail/resend.ts";

export type FailureClass = "config" | "temporary" | "permanent";

export type Failure = {
  class: FailureClass;
  /** Safe for `last_error_code` and logs: the class and codes only, e.g. "temporary:ETIMEDOUT:CONNECT_TIMEOUT". */
  code: string;
  /**
   * True only when the error proves the server never received the message body: the failure was
   * while connecting, at the greeting or TLS setup, or at an SMTP command before DATA.
   */
  beforeData: boolean;
};

type ErrorLike = {
  code?: unknown;
  originalCode?: unknown;
  command?: unknown;
  responseCode?: unknown;
  permanent?: unknown;
  timeoutType?: unknown;
};

/** Login or configuration problems: ours to fix; retrying the next message would fail the same way. */
const CONFIG_CODES = new Set(["EAUTH", "ENOAUTH", "EOAUTH2", "ECONFIG", "ETLS", "EREQUIRETLS", "ERR_ACCESS_DENIED"]);
/** SMTP replies that mean "log in first" or "your login is wrong", whatever command they answer. */
const AUTH_REPLIES = new Set([530, 534, 535, 538]);
/** DNS answers that say the host does not exist (a typo in SMTP_HOST), not that DNS is slow. */
const HOST_NOT_FOUND = new Set(["ENOTFOUND", "ENODATA", "ENONAME"]);
/** The message itself cannot be sent; trying again sends the same thing. */
const MESSAGE_CODES = new Set(["EMESSAGE", "ESTREAM", "EMAXRECIPIENTS", "EFILEACCESS", "EURLACCESS", "EOTP"]);
/** SMTP commands that come before DATA. */
const PRE_DATA_COMMAND = /^(EHLO|HELO|LHLO|STARTTLS|AUTH\b|MAIL FROM|RCPT TO)/;
/** Timeouts of the connection setup phases (connect, greeting, TLS upgrade): no session yet. */
const SETUP_TIMEOUTS = new Set(["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT"]);
/**
 * Socket errors that only happen while opening a connection. EHOSTUNREACH and ENETUNREACH are left
 * out on purpose: they can also end a connection that is already open (Nodemailer reports both
 * cases as ESOCKET/CONN), so they do not prove the body was never sent.
 */
const CONNECT_ERRNOS = new Set(["ECONNREFUSED", "EADDRNOTAVAIL", "ENOTFOUND", "EAI_AGAIN"]);

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const token = (v: string | undefined): string | undefined => (v && /^[A-Z][A-Z0-9_]{0,39}$/.test(v) ? v : undefined);

function isBeforeData(e: ErrorLike, code: string | undefined): boolean {
  const command = str(e.command);
  if (command && PRE_DATA_COMMAND.test(command)) return true;
  // The server refused the DATA command itself instead of answering 354: the body was never sent.
  // Nodemailer 10.6.3 (smtp-connection _actionDATA) reports that as EENVELOPE + "DATA", and a
  // refusal after the body (_actionSMTPStream) as EMESSAGE + "DATA", which stays "after".
  if (command === "DATA") return code === "EENVELOPE";
  if (command !== "CONN") return false;
  // "CONN" is also used for a socket timeout or a dropped connection in the middle of DATA, so only
  // the setup-only cases count.
  const timeoutType = str(e.timeoutType);
  if (code === "ETIMEDOUT") return timeoutType !== undefined && SETUP_TIMEOUTS.has(timeoutType);
  if (code === "EDNS") return true;
  if (code === "ESOCKET") return CONNECT_ERRNOS.has(str(e.originalCode) ?? "");
  return false;
}

function classOf(e: ErrorLike, code: string | undefined, kind: OutboxKind): FailureClass {
  const command = str(e.command);
  const reply = typeof e.responseCode === "number" ? e.responseCode : undefined;
  if (code && CONFIG_CODES.has(code)) return "config";
  if (reply !== undefined && AUTH_REPLIES.has(reply)) return "config";
  if (code === "EDNS") return HOST_NOT_FOUND.has(str(e.originalCode) ?? "") ? "config" : "temporary";
  // Nodemailer's own envelope check refused an address before talking to the server. For
  // owner_notify both addresses are config (MAIL_FROM, OWNER_EMAIL); for visitor_ack it is the visitor's.
  if (code === "EENVELOPE" && command === "API") return kind === "owner_notify" ? "config" : "permanent";
  if (reply !== undefined) {
    const permanent = e.permanent === true || (e.permanent === undefined && reply >= 500 && reply !== 503);
    // Only a refusal of the recipient (RCPT TO) or of the message (DATA) is about this mail. A
    // permanent refusal anywhere else (greeting, EHLO/HELO such as "554 client host blocked", or
    // MAIL FROM refusing our sender) is about us: ours to fix, so sending pauses.
    if (permanent && command !== "RCPT TO" && command !== "DATA") return "config";
    return permanent ? "permanent" : "temporary";
  }
  if (code && MESSAGE_CODES.has(code)) return "permanent";
  // Connection drops, timeouts, socket errors, protocol noise, an aborted send, anything unknown.
  return "temporary";
}

/** Resend error names (upper-cased) that mean the API key or the account is unusable. */
const RESEND_KEY_ERRORS = new Set(["INVALID_API_KEY", "RESTRICTED_API_KEY", "SUSPENDED_API_KEY", "MISSING_API_KEY"]);

/** Network failures from fetch that only happen while opening the connection (undici and system codes). */
const FETCH_CONNECT_CODES = new Set([...CONNECT_ERRNOS, "UND_ERR_CONNECT_TIMEOUT"]);

/**
 * A Resend (HTTPS API) failure. 401 (no or a wrong key), a 403 naming the key or account (invalid, restricted or
 * suspended key) and 404/405 (a wrong RESEND_API_URL) are ours to fix: sending pauses. Other 400, 403 and 422
 * answers are refusals of this mail (Resend's 403 is also "this address may not get
 * mail from an unverified domain"): permanent, never retried in a loop. 429 (rate or quota) was refused before
 * Resend took the mail: temporary, and safe to retry even for visitor_ack. 409, 5xx, a timeout or a dropped
 * connection have an unknown result: temporary, after the body (visitor_ack is not retried then). A connect
 * failure (refused, DNS) is temporary and before the body.
 */
function classifyResend(e: ResendSendError): Failure {
  const parts = [e.code, e.httpStatus === undefined ? undefined : String(e.httpStatus), e.resendName, e.originalCode].filter(
    (p): p is string => p !== undefined,
  );
  const failure = (cls: FailureClass, beforeData: boolean): Failure => ({ class: cls, code: [cls, "RESEND", ...parts].join(":"), beforeData });
  const status = e.httpStatus;
  if (e.code === "HTTP" && status !== undefined) {
    if (status === 401 || status === 404 || status === 405) return failure("config", true);
    // A 403 about the key or the account (not about this mail) is ours to fix: pause, do not kill every mail.
    if (status === 403 && RESEND_KEY_ERRORS.has(e.resendName ?? "")) return failure("config", true);
    if (status === 429) return failure("temporary", true);
    if (status === 409 || status >= 500) return failure("temporary", false);
    return failure("permanent", true);
  }
  if (e.code === "NETWORK") return failure("temporary", FETCH_CONNECT_CODES.has(e.originalCode ?? ""));
  return failure("temporary", false);
}

export function classifySendError(err: unknown, kind: OutboxKind): Failure {
  if (err instanceof ResendSendError) return classifyResend(err);
  const e: ErrorLike = typeof err === "object" && err !== null ? err : {};
  const code = token(str(e.code));
  const cls = classOf(e, code, kind);
  const parts: string[] = [cls, code ?? "UNKNOWN"];
  if (typeof e.responseCode === "number" && Number.isInteger(e.responseCode)) parts.push(String(e.responseCode));
  const timeoutType = token(str(e.timeoutType));
  if (timeoutType) parts.push(timeoutType);
  const originalCode = token(str(e.originalCode));
  if (originalCode && originalCode !== code) parts.push(originalCode);
  return { class: cls, code: parts.join(":"), beforeData: isBeforeData(e, code) };
}
