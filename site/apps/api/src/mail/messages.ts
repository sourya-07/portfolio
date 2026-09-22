// The two emails (PLAN.md section 5.2, "Emails"). Header rule: the visitor's words never go into a
// header. Subjects are fixed strings, From and the owner's To come from config, and the only visitor
// value in any header is the validated email address, passed as an address object (never parsed from
// a string with a display name), in Reply-To for owner_notify and in To for visitor_ack. The name,
// company and message go only into the plain-text body.
import type { MailConfig } from "../config.ts";
import type { OutgoingMail } from "./transport.ts";

export type OutboxKind = "owner_notify" | "visitor_ack";

/** The stored message, as the worker loads it. */
export type ContactMessage = { name: string; email: string; company: string | null; message: string };

export const OWNER_NOTIFY_SUBJECT = "New message from your portfolio";
export const VISITOR_ACK_SUBJECT = "Thanks for your message";
export const VISITOR_ACK_TEXT = "Thanks, I got your message and will reply soon. — Sourya\n";

export function ownerNotify(mail: Pick<MailConfig, "from" | "ownerEmail">, m: ContactMessage): OutgoingMail {
  const text = [
    "A new message came in through the contact form.",
    "",
    `Name: ${m.name}`,
    `Email: ${m.email}`,
    `Company: ${m.company ?? "-"}`,
    "",
    "Message:",
    m.message,
    "",
    "Reply to this email to answer them.",
    "",
  ].join("\n");
  return {
    from: mail.from,
    to: mail.ownerEmail,
    replyTo: { name: "", address: m.email },
    subject: OWNER_NOTIFY_SUBJECT,
    text,
  };
}

export function visitorAck(mail: Pick<MailConfig, "from">, m: Pick<ContactMessage, "email">): OutgoingMail {
  return {
    from: mail.from,
    to: { name: "", address: m.email },
    subject: VISITOR_ACK_SUBJECT,
    text: VISITOR_ACK_TEXT,
  };
}

export function buildMail(kind: OutboxKind, mail: Pick<MailConfig, "from" | "ownerEmail">, m: ContactMessage): OutgoingMail {
  return kind === "owner_notify" ? ownerNotify(mail, m) : visitorAck(mail, m);
}
