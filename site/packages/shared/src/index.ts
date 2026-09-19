// Contact form contract shared by apps/web (the form) and apps/api (the endpoint).
// The plain constants live in limits.ts (zod-free, its own entry for the web); the import ends in .js so the
// compiled dist/ runs in Node and every workspace still type-checks the source as-is (bundler resolution).
import { z } from "zod";
import { CONTACT_LIMITS, CONTACT_TRAP_FIELD, CONTACT_UNSUPPORTED_MESSAGE, isMultiLine, isOneLine } from "./limits.js";

export {
  CONTACT_LIMITS,
  CONTACT_STAGES,
  CONTACT_TICKET_EXPIRED_MESSAGE,
  CONTACT_TRAP_FIELD,
  CONTACT_UNSUPPORTED_MESSAGE,
  isMultiLine,
  isOneLine,
  type ContactStage,
  type LikeState,
  type SiteStats,
} from "./limits.js";

export const sharedName = "@portfolio/shared";

const L = CONTACT_LIMITS;
const NUL = "\u0000";
/** Postgres text cannot hold NUL, so it is refused here instead of failing at insert. */
const noNul = (s: string) => !s.includes(NUL);
const NUL_ERROR = { error: CONTACT_UNSUPPORTED_MESSAGE };
// The one-line and message character rules (isOneLine, isMultiLine) live in limits.ts, so the web form refuses the same characters.

/**
 * Unknown fields are stripped (Zod's default object mode), not rejected: the API stores only the
 * fields named here, and a stray field never turns a real visitor's message into an error.
 */
export const contactFormSchema = z.object({
  name: z
    .string({ error: "Please enter your name." })
    .trim()
    .min(L.name.min, { error: "Please enter your name." })
    .max(L.name.max, { error: `Please keep your name under ${L.name.max + 1} characters.` })
    .refine(isOneLine, NUL_ERROR),
  email: z
    .string({ error: "Please enter your email." })
    .trim()
    .min(1, { error: "Please enter your email." })
    .max(L.email.max, { error: "That email is too long." })
    .refine(noNul, NUL_ERROR)
    .pipe(z.email({ error: "Please enter a valid email." })),
  message: z
    .string({ error: "Please write a message." })
    .trim()
    .min(L.message.min, { error: `Please write at least ${L.message.min} characters.` })
    .max(L.message.max, { error: `Please keep it under ${L.message.max + 1} characters.` })
    .refine(isMultiLine, NUL_ERROR),
  company: z
    .string({ error: "Invalid company." })
    .trim()
    .max(L.company.max, { error: `Please keep it under ${L.company.max + 1} characters.` })
    .refine(isOneLine, NUL_ERROR)
    .nullish(),
  ticket: z
    .string({ error: "Please reload the page and try again." })
    .min(1, { error: "Please reload the page and try again." })
    .max(L.ticket.max, { error: "Please reload the page and try again." }),
  [CONTACT_TRAP_FIELD]: z.unknown().optional(),
});

/** What the form sends (before trimming). */
export type ContactFormInput = z.input<typeof contactFormSchema>;
/** What the API works with after validation (trimmed, unknown fields gone). */
export type ContactForm = z.output<typeof contactFormSchema>;

/** Field errors as `{ field: message }`, one short message per field. */
export type ContactFieldErrors = Partial<Record<keyof ContactForm, string>>;

export type ContactParseResult = { ok: true; data: ContactForm } | { ok: false; errors: ContactFieldErrors };

/** Validate a form body. Returns field names and short safe messages only, never the input. */
export function parseContactForm(input: unknown): ContactParseResult {
  const result = contactFormSchema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string") {
      // The body itself is not an object: report it against the first field.
      errors.name ??= "Please fill in the form.";
      continue;
    }
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}

/** True when the trap field is absent or empty. */
export function isTrapEmpty(form: Pick<ContactForm, typeof CONTACT_TRAP_FIELD>): boolean {
  const value = form[CONTACT_TRAP_FIELD];
  return value === undefined || value === "";
}
