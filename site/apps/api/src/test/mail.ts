// A test-only mailer. Every message is really built by Nodemailer (stream transport, the raw
// RFC 5322 bytes are kept for header checks), then the next scripted step decides the result:
// success, a delay, or one of the failures below. The failure objects carry the same fields
// Nodemailer 10 sets (code, command, responseCode, permanent, timeoutType, originalCode); the real
// SMTP tests in worker/errors.test.ts check that a real Nodemailer error classifies the same way.
import nodemailer from "nodemailer";
import type { Mailer, OutgoingMail } from "../mail/transport.ts";

type ErrorFields = {
  code: string;
  command?: string;
  responseCode?: number;
  permanent?: boolean;
  timeoutType?: string;
  originalCode?: string;
};

/** An error shaped like Nodemailer's. The message names an address on purpose: it must never be logged. */
export function smtpError(fields: ErrorFields, message = 'Failed for "ada@example.com"'): Error {
  return Object.assign(new Error(message), fields);
}

export const FAIL = {
  // Login or configuration
  auth: () => smtpError({ code: "EAUTH", command: "AUTH PLAIN", responseCode: 535, permanent: true }, "Invalid login: 535 5.7.8 bad credentials"),
  hostNotFound: () => smtpError({ code: "EDNS", command: "CONN", originalCode: "ENOTFOUND" }),
  // Temporary, before DATA
  refused: () => smtpError({ code: "ESOCKET", command: "CONN", originalCode: "ECONNREFUSED" }),
  connectTimeout: () => smtpError({ code: "ETIMEDOUT", command: "CONN", timeoutType: "CONNECT_TIMEOUT" }),
  greetingTimeout: () => smtpError({ code: "ETIMEDOUT", command: "CONN", timeoutType: "GREETING_TIMEOUT" }),
  rcptBusy: () => smtpError({ code: "EENVELOPE", command: "RCPT TO", responseCode: 451, permanent: false }),
  /** 451 to the DATA command itself, instead of 354: the body was never sent. */
  dataCommandBusy: () => smtpError({ code: "EENVELOPE", command: "DATA", responseCode: 451, permanent: false }),
  // Temporary, during or after DATA
  dataTimeout: () => smtpError({ code: "ETIMEDOUT", command: "CONN", timeoutType: "SOCKET_TIMEOUT" }),
  dataDropped: () => smtpError({ code: "ECONNECTION", command: "CONN" }),
  dataBusy: () => smtpError({ code: "EMESSAGE", command: "DATA", responseCode: 451, permanent: false }),
  // Permanent
  rcptRejected: () => smtpError({ code: "EENVELOPE", command: "RCPT TO", responseCode: 550, permanent: true }),
  messageRejected: () => smtpError({ code: "EMESSAGE", command: "DATA", responseCode: 554, permanent: true }),
} as const;

export type Step = "ok" | Error | { delayMs: number; then: "ok" | Error };

export type SentMail = { outboxId: string; mail: OutgoingMail; raw: string; messageId: string };

export type TestMailer = Mailer & {
  /** Successful sends, in order. */
  sent: SentMail[];
  /** Every call, successful or not. */
  calls: { outboxId: string; at: number }[];
  /** Steps for the next calls; when empty, sends succeed. */
  script: Step[];
  /** Called when a send starts (after the message is built). */
  onSend?: (outboxId: string) => void;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createTestMailer(script: Step[] = []): TestMailer {
  const builder = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows", disableFileAccess: true, disableUrlAccess: true, maxRecipients: 1 });
  const mailer: TestMailer = {
    sent: [],
    calls: [],
    script,
    async send(mail, outboxId) {
      const info = await builder.sendMail(mail);
      const raw = Buffer.isBuffer(info.message) ? info.message.toString("utf8") : "";
      mailer.calls.push({ outboxId, at: Date.now() });
      mailer.onSend?.(outboxId);
      let step = mailer.script.shift() ?? "ok";
      if (typeof step === "object" && !(step instanceof Error)) {
        await sleep(step.delayMs);
        step = step.then;
      }
      if (step instanceof Error) throw step;
      mailer.sent.push({ outboxId, mail, raw, messageId: info.messageId });
      return { messageId: info.messageId };
    },
    close() {
      builder.close();
    },
  };
  return mailer;
}

/** The header block of a raw message, with folded lines joined. */
export function headerBlock(raw: string): string {
  const end = raw.indexOf("\r\n\r\n");
  return (end === -1 ? raw : raw.slice(0, end)).replace(/\r\n[ \t]+/g, " ");
}

export function headerLines(raw: string): string[] {
  return headerBlock(raw).split("\r\n");
}
