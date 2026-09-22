// The mail transport (PLAN.md section 5.2, "Send" and "Mail in development and tests").
// MAIL_TRANSPORT=json: Nodemailer's JSON transport; every message is also written to
//   MAIL_OUT_DIR/<timestamp>-<outboxId>.json so a person can check it. Nothing leaves the machine.
// MAIL_TRANSPORT=smtp: Nodemailer over SMTP with connection, greeting, DNS and socket timeouts of
//   30 s or less (option names from the Nodemailer 10.6.3 SMTPConnectionOptions declarations).
// MAIL_TRANSPORT=resend: Resend's HTTPS API with plain fetch (mail/resend.ts), for hosts that block SMTP.
import { mkdir, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import nodemailer, { type Address, type SMTPTransportOptions } from "nodemailer";
import { apiRoot, type MailConfig } from "../config.ts";
import { createResendMailer } from "./resend.ts";

/** One message. Every header value comes from config or from the validated visitor email only. */
export type OutgoingMail = {
  from: string;
  to: string | Address;
  replyTo?: Address;
  subject: string;
  text: string;
};

export type SendResult = { messageId: string };

export interface Mailer {
  /** Send one message for outbox row `outboxId`. Rejects with the transport's error. */
  send(mail: OutgoingMail, outboxId: string): Promise<SendResult>;
  close(): void;
}

/** SMTP timeouts in ms. Each is 30 s or less (PLAN.md 5.2 step 4). */
export const SMTP_TIMEOUTS = {
  /** TCP (and TLS for port 465) connection. */
  connectionTimeout: 20_000,
  /** The server's 220 greeting after connecting. */
  greetingTimeout: 15_000,
  /** Inactivity on an open socket, including while the message body is sent. */
  socketTimeout: 30_000,
  /** Resolving the host name. */
  dnsTimeout: 15_000,
} as const;

/**
 * The whole send, end to end. A server that trickles bytes never trips the inactivity timeout, so
 * this caps it. It stays under the 2-minute sweep window (phase 7c), so a send in flight is not
 * taken back while it can still finish. Nodemailer reports it as EABORT.
 */
export const SMTP_SEND_DEADLINE_MS = 90_000;

/** Options every transport gets: no file or URL content, one recipient per message. */
const SAFE = { disableFileAccess: true, disableUrlAccess: true, maxRecipients: 1 } as const;

export function resolveOutDir(outDir: string): string {
  return isAbsolute(outDir) ? outDir : join(apiRoot, outDir);
}

/** A file name safe on every file system: ISO time with ':' and '.' replaced. */
function fileStamp(date: Date): string {
  return date.toISOString().replace(/[:.]/g, "-");
}

export function smtpTransportOptions(mail: MailConfig, overrides: Partial<SMTPTransportOptions> = {}): SMTPTransportOptions {
  const smtp = mail.smtp;
  if (!smtp) throw new Error("MAIL_TRANSPORT=smtp needs SMTP_HOST");
  return {
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    // Without implicit TLS (port 465), insist on STARTTLS: the login and the visitor's words never
    // cross the network in clear. A server without it fails as ETLS, a configuration error.
    requireTLS: !smtp.secure,
    ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.pass } } : {}),
    ...SMTP_TIMEOUTS,
    ...SAFE,
    // Nodemailer's own logger stays off: its lines carry addresses.
    logger: false,
    ...overrides,
  };
}

export function createJsonMailer(outDir: string): Mailer {
  const dir = resolveOutDir(outDir);
  const transporter = nodemailer.createTransport({ jsonTransport: true, ...SAFE });
  return {
    async send(mail, outboxId) {
      const info = await transporter.sendMail(mail);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${fileStamp(new Date())}-${outboxId}.json`), `${info.message}\n`, { mode: 0o600 });
      return { messageId: info.messageId };
    },
    close() {
      transporter.close();
    },
  };
}

export function createSmtpMailer(mail: MailConfig, overrides: Partial<SMTPTransportOptions> = {}, deadlineMs = SMTP_SEND_DEADLINE_MS): Mailer {
  const transporter = nodemailer.createTransport(smtpTransportOptions(mail, overrides));
  return {
    async send(message) {
      const info = await transporter.sendMail({ ...message, signal: AbortSignal.timeout(deadlineMs) });
      return { messageId: info.messageId };
    },
    close() {
      transporter.close();
    },
  };
}

/** The mailer for this config. */
export function createMailer(mail: MailConfig): Mailer {
  if (mail.transport === "smtp") return createSmtpMailer(mail);
  if (mail.transport === "resend") {
    if (!mail.resend) throw new Error("MAIL_TRANSPORT=resend needs RESEND_API_KEY");
    return createResendMailer(mail.resend);
  }
  return createJsonMailer(mail.outDir);
}
