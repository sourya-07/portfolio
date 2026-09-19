import { describe, expect, it } from "vitest";
import {
  CONTACT_LIMITS,
  CONTACT_STAGES,
  CONTACT_TRAP_FIELD,
  contactFormSchema,
  isTrapEmpty,
  parseContactForm,
  sharedName,
} from "./index";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello, I would like to talk.",
  ticket: "1700000000000.abc",
};

function errorsOf(input: unknown) {
  const r = parseContactForm(input);
  return r.ok ? {} : r.errors;
}

describe("contact form schema", () => {
  it("exports its name, limits, stages and trap field", () => {
    expect(sharedName).toBe("@portfolio/shared");
    expect(CONTACT_LIMITS.name.max).toBe(80);
    expect(CONTACT_LIMITS.email.max).toBe(254);
    expect(CONTACT_LIMITS.message).toEqual({ min: 10, max: 2000 });
    expect(CONTACT_LIMITS.company.max).toBe(120);
    expect(CONTACT_STAGES).toEqual(["received", "sending", "sent", "delayed", "saved"]);
    expect(CONTACT_TRAP_FIELD).toBe("website_url_confirm");
  });

  it("accepts a valid body and trims text fields", () => {
    const r = parseContactForm({ ...valid, name: "  Ada  ", email: " ada@example.com ", message: "  " + valid.message + "  ", company: " Acme " });
    expect(r).toEqual({ ok: true, data: { ...valid, name: "Ada", company: "Acme" } });
  });

  it("name: 1 to 80 characters after trim", () => {
    expect(errorsOf({ ...valid, name: "" }).name).toBeDefined();
    expect(errorsOf({ ...valid, name: "     " }).name).toBeDefined();
    expect(parseContactForm({ ...valid, name: "A" }).ok).toBe(true);
    expect(parseContactForm({ ...valid, name: "a".repeat(80) }).ok).toBe(true);
    expect(parseContactForm({ ...valid, name: "  " + "a".repeat(80) + "  " }).ok).toBe(true);
    expect(errorsOf({ ...valid, name: "a".repeat(81) }).name).toBeDefined();
  });

  it("email: valid and 254 or shorter", () => {
    for (const bad of ["", "nope", "a@", "@b.co", "a b@c.co", "a@b"]) {
      expect(errorsOf({ ...valid, email: bad }).email, bad).toBeDefined();
    }
    const local = "a".repeat(64);
    const mid = ["b".repeat(60), "b".repeat(60), "b".repeat(60)].join(".");
    const at254 = `${local}@${mid}.${"c".repeat(254 - (local.length + 1 + mid.length + 1))}`;
    expect(at254.length).toBe(254);
    expect(parseContactForm({ ...valid, email: at254 }).ok).toBe(true);
    expect(errorsOf({ ...valid, email: at254 + "c" }).email).toBeDefined();
  });

  it("message: 10 to 2,000 characters after trim", () => {
    expect(errorsOf({ ...valid, message: "123456789" }).message).toBeDefined();
    expect(errorsOf({ ...valid, message: "   123456789   " }).message).toBeDefined();
    expect(parseContactForm({ ...valid, message: "1234567890" }).ok).toBe(true);
    expect(parseContactForm({ ...valid, message: "m".repeat(2000) }).ok).toBe(true);
    expect(errorsOf({ ...valid, message: "m".repeat(2001) }).message).toBeDefined();
  });

  it("company: optional, 120 or shorter", () => {
    expect(parseContactForm({ ...valid, company: "c".repeat(120) }).ok).toBe(true);
    expect(errorsOf({ ...valid, company: "c".repeat(121) }).company).toBeDefined();
    expect(errorsOf({ ...valid, company: 5 }).company).toBeDefined();
    const nul = parseContactForm({ ...valid, company: null });
    expect(nul).toEqual({ ok: true, data: { ...valid, company: null } });
  });

  it("ticket: a non-empty string is required", () => {
    const noTicket: Record<string, string> = { ...valid };
    delete noTicket.ticket;
    expect(errorsOf(noTicket).ticket).toBeDefined();
    expect(errorsOf({ ...valid, ticket: "" }).ticket).toBeDefined();
    expect(errorsOf({ ...valid, ticket: 123 }).ticket).toBeDefined();
  });

  it("strips unknown fields instead of rejecting them", () => {
    const r = parseContactForm({ ...valid, role: "admin", status: "sent" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.data).sort()).toEqual(["email", "message", "name", "ticket"]);
  });

  it("refuses NUL in name, email, message and company", () => {
    for (const field of ["name", "email", "message", "company"] as const) {
      const value = field === "email" ? "ada\u0000@example.com" : `${valid.message}\u0000x`.slice(0, 40);
      expect(errorsOf({ ...valid, [field]: value })[field], field).toBeDefined();
    }
  });

  it("refuses line breaks, separators, bidi and control characters in name and company", () => {
    const bad = [
      "Ada\r\nBcc: evil@example.com",
      "Ada\nEmail: fake@evil.example\n\nMessage:\nforged",
      "Ada\tLovelace",
      "Ada\u2028Lovelace",
      "Ada\u2029Lovelace",
      "Ada\u202ELovelace",
      "Ada\u202ALovelace",
      "Ada\u2066Lovelace",
      "Ada\u2069Lovelace",
      "Ada\u0007\u001b[31mLovelace",
      "Ada\u007FLovelace",
      "Ada\u0085Lovelace",
    ];
    for (const field of ["name", "company"] as const) {
      for (const value of bad) {
        expect(errorsOf({ ...valid, [field]: value })[field], `${field}: ${JSON.stringify(value)}`).toBe(
          "Please remove unsupported characters.",
        );
      }
    }
    // Ordinary non-ASCII names still pass (letters, accents, an apostrophe, Devanagari).
    for (const name of ["Zoë O'Brien", "Sourya Gupta", "सौर्य", "José-María"]) {
      expect(parseContactForm({ ...valid, name, company: name }).ok, name).toBe(true);
    }
  });

  it("message keeps tab and line breaks but refuses other control and bidi characters", () => {
    expect(parseContactForm({ ...valid, message: "Hello,\r\n\nLine two.\tTabbed." }).ok).toBe(true);
    for (const ch of ["\u0007", "\u001b", "\u000B", "\u007F", "\u0085", "\u2028", "\u2029", "\u202E", "\u2067"]) {
      expect(errorsOf({ ...valid, message: `Hello there${ch}, my message.` }).message, JSON.stringify(ch)).toBe(
        "Please remove unsupported characters.",
      );
    }
  });

  it("accepts any trap value without an error; only absent or empty counts as empty", () => {
    for (const value of [0, null, false, {}, [], "x".repeat(10_000), " "]) {
      const r = parseContactForm({ ...valid, [CONTACT_TRAP_FIELD]: value });
      expect(r.ok, JSON.stringify(value)).toBe(true);
      if (r.ok) expect(isTrapEmpty(r.data)).toBe(false);
    }
  });

  it("does not report a filled trap as an error; isTrapEmpty tells", () => {
    const filled = parseContactForm({ ...valid, [CONTACT_TRAP_FIELD]: "http://spam.example" });
    expect(filled.ok).toBe(true);
    if (filled.ok) expect(isTrapEmpty(filled.data)).toBe(false);
    const empty = parseContactForm({ ...valid, [CONTACT_TRAP_FIELD]: "" });
    if (empty.ok) expect(isTrapEmpty(empty.data)).toBe(true);
    const absent = parseContactForm(valid);
    if (absent.ok) expect(isTrapEmpty(absent.data)).toBe(true);
  });

  it("rejects a body that is not an object, and gives field names with short messages only", () => {
    expect(parseContactForm(null).ok).toBe(false);
    expect(parseContactForm("text").ok).toBe(false);
    expect(parseContactForm([]).ok).toBe(false);
    const errors = errorsOf({ name: "x".repeat(81), email: "secret-input@", message: "short" });
    expect(Object.keys(errors).sort()).toEqual(["email", "message", "name", "ticket"]);
    expect(JSON.stringify(errors)).not.toContain("secret-input");
  });

  it("is a Zod object schema the web can reuse", () => {
    expect(contactFormSchema.shape.name).toBeDefined();
  });
});
