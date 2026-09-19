// The contact form's plain constants and the visitor counter's answer types, with no dependencies (no zod): the web imports only this entry
// (`@portfolio/shared/limits`), so the schema library never reaches the page's up-front JS. The schema and
// the API use the same values through the main entry, which re-exports this file.

/** Field limits. The web form uses these for maxLength and its own messages. */
export const CONTACT_LIMITS = {
  name: { min: 1, max: 80 },
  email: { max: 254 },
  message: { min: 10, max: 2000 },
  company: { max: 120 },
  ticket: { max: 200 },
} as const;

/**
 * The hidden trap field. A name browsers do not autofill. The form keeps it empty, out of the tab
 * order and hidden from assistive technology. The schema accepts any value here on purpose: a filled
 * trap must look like a success to a bot (the API answers 202 and stores nothing), so it is never
 * reported as a validation error. Anything other than absent or "" is a hit; use `isTrapEmpty`.
 */
export const CONTACT_TRAP_FIELD = "website_url_confirm" as const;

/** The error for a field that holds characters the form refuses (see `isOneLine`, `isMultiLine`). */
export const CONTACT_UNSUPPORTED_MESSAGE = "Please remove unsupported characters.";

/**
 * One-line fields (name, company) refuse every control character (C0, DEL, C1: this includes the line
 * breaks), the Unicode line and paragraph separators, and the bidi embedding, override and isolate
 * characters. A name with a line break could add a fake "Email:" line to the owner's mail body, and a
 * bidi override could make the text read differently from what it is.
 */
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const ONE_LINE_BAD = /[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
/** The message keeps tab and normal line breaks (\t \n \r); everything else in the set above is refused. */
// eslint-disable-next-line no-control-regex -- matching control characters is the point
const MULTI_LINE_BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;

/** True when a one-line field (name, company) holds none of the refused characters. Used by the schema and the web form. */
export const isOneLine = (s: string): boolean => !ONE_LINE_BAD.test(s);
/** True when the message holds none of the refused characters (tab and line breaks are fine). */
export const isMultiLine = (s: string): boolean => !MULTI_LINE_BAD.test(s);

/** The tracker stages the status endpoint can return, in order. */
export const CONTACT_STAGES = ["received", "sending", "sent", "delayed", "saved"] as const;
export type ContactStage = (typeof CONTACT_STAGES)[number];

/**
 * The `ticket` error when a correctly signed ticket is over 2 hours old (the form stayed open too
 * long). The web fetches a new ticket and asks the visitor to send again; nothing is lost silently.
 */
export const CONTACT_TICKET_EXPIRED_MESSAGE = "This form was open too long. Please send it again.";

/** `GET /api/stats`: the unique visitor count, the like count, and whether this caller has liked. */
export type SiteStats = { visitors: number; likes: number; liked: boolean };

/** `PUT /api/like` and `DELETE /api/like`: the like count and this caller's state after the change. */
export type LikeState = { likes: number; liked: boolean };
