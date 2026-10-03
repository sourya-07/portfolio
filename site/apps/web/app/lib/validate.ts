import { CONTACT_LIMITS as L, isMultiLine, isOneLine } from "@portfolio/shared/limits";

// The demo's client validation (app.js, contact form submit handler), with the limits shared with the API
// (packages/shared): name 1–80, email 254 or shorter and valid, message 10–2,000 (all after trimming).
// The same characters the API refuses are refused here (isOneLine, isMultiLine from @portfolio/shared/limits):
// control and bidi characters anywhere, and line breaks in the name and the email.
export type FieldName = "name" | "email" | "message";

export const FIELDS: readonly FieldName[] = ["name", "email", "message"];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** True when the field holds a character the API refuses (the form then shows CONTACT_UNSUPPORTED_MESSAGE). */
export function unsupportedField(k: FieldName, value: string): boolean {
  const v = value.trim();
  return k === "message" ? !isMultiLine(v) : !isOneLine(v);
}

/** True when the field's value is bad. */
export function badField(k: FieldName, value: string): boolean {
  if (unsupportedField(k, value)) return true;
  const v = value.trim();
  if (k === "name") return v.length < L.name.min || v.length > L.name.max;
  if (k === "email") return v.length > L.email.max || !EMAIL_RE.test(v);
  return v.length < L.message.min || v.length > L.message.max;
}

export function validate(values: Record<FieldName, string>): Record<FieldName, boolean> {
  return { name: badField("name", values.name), email: badField("email", values.email), message: badField("message", values.message) };
}
