import { CONTACT } from "@portfolio/content";

// The `mailto:` fallback (brief 8 item 3; PLAN 2.2 and 5.2): when the message cannot be sent, or the
// mailbox is not answering, the visitor gets a link with everything they wrote already filled in.
// Subject "Message from <name>"; body: the name, email, company (when given) and message. Each part is
// encoded with encodeURIComponent, and the body is cut (at a whole character, ending in "…") so the whole
// link stays under MAILTO_MAX characters, which mail apps and browsers accept.

export const MAILTO_MAX = 1800;
const CUT = "…";

export interface MailtoValues {
  name: string;
  email: string;
  message: string;
  company?: string;
}

/** The body text: one line each for name, email and company (if any), a blank line, then the message. */
export function mailtoBody(v: MailtoValues): string {
  const B = CONTACT.live.body;
  const lines = [`${B.name}: ${v.name.trim()}`, `${B.email}: ${v.email.trim()}`];
  if (v.company?.trim()) lines.push(`${B.company}: ${v.company.trim()}`);
  return `${lines.join("\r\n")}\r\n\r\n${v.message.trim()}`;
}

/** A `mailto:` link to `to` with the subject and body filled in, shorter than MAILTO_MAX characters. */
export function buildMailto(to: string, v: MailtoValues): string {
  // a function replacement, so "$&" or "$1" in a name stays literal; line breaks never reach the subject
  const name = v.name.trim().replace(/[\r\n]+/g, " ");
  const subject = CONTACT.live.subject.replace("{name}", () => name);
  const head = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=`;
  const room = MAILTO_MAX - 1 - head.length;
  const body = mailtoBody(v);
  const full = encodeURIComponent(body);
  if (full.length <= room) return head + full;
  // cut by whole code points (never half a surrogate pair), longest prefix that still fits with the mark
  const chars = Array.from(body);
  const fits = (n: number) => encodeURIComponent(chars.slice(0, n).join("") + CUT).length <= room;
  let lo = 0,
    hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid - 1;
  }
  return head + encodeURIComponent(chars.slice(0, lo).join("").trimEnd() + CUT);
}
