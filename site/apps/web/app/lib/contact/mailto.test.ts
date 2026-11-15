import { describe, expect, it } from "vitest";
import { buildMailto, MAILTO_MAX, mailtoBody } from "./mailto";

const TO = "someone@example.com";
const parse = (href: string) => {
  const [addr, q] = href.slice("mailto:".length).split("?");
  const params = Object.fromEntries((q ?? "").split("&").map((kv) => kv.split("=") as [string, string]));
  return { addr, subject: decodeURIComponent(params.subject ?? ""), body: decodeURIComponent(params.body ?? "") };
};

describe("mailto builder", () => {
  it("fills the subject and the body with the name, email and message", () => {
    const href = buildMailto(TO, { name: " Ada ", email: "ada@example.com", message: "Hello there, a short note." });
    const p = parse(href);
    expect(p.addr).toBe(TO);
    expect(p.subject).toBe("Message from Ada");
    expect(p.body).toBe("Name: Ada\r\nEmail: ada@example.com\r\n\r\nHello there, a short note.");
  });

  it("a name with $ patterns stays literal; line breaks in it become one space in the subject", () => {
    expect(parse(buildMailto(TO, { name: "A$&B $1 $'", email: "a@b.co", message: "0123456789" })).subject).toBe("Message from A$&B $1 $'");
    expect(parse(buildMailto(TO, { name: "Ada\r\n\nBcc: x@y.z", email: "a@b.co", message: "0123456789" })).subject).toBe("Message from Ada Bcc: x@y.z");
  });

  it("adds the company line only when there is one", () => {
    expect(mailtoBody({ name: "A", email: "a@b.co", message: "0123456789", company: "  " })).not.toContain("Company");
    expect(mailtoBody({ name: "A", email: "a@b.co", message: "0123456789", company: "Acme" })).toContain("Company: Acme\r\n");
  });

  it("encodes every part, so &, ?, #, = and line breaks cannot break the link", () => {
    const href = buildMailto(TO, { name: "A&B ?x=1#y", email: "a@b.co", message: "one & two\nthree? #four = 5%" });
    expect(href.split("?")).toHaveLength(2);
    expect(href.split("&")).toHaveLength(2); // only the subject/body separator
    expect(href).not.toContain("#");
    expect(href).not.toMatch(/\s/);
    const p = parse(href);
    expect(p.subject).toBe("Message from A&B ?x=1#y");
    expect(p.body).toContain("one & two\nthree? #four = 5%");
  });

  it("keeps the whole link under 1,800 characters, cutting the body at a whole character", () => {
    const message = "é😀 long words & more. ".repeat(200);
    const href = buildMailto(TO, { name: "N".repeat(80), email: "a@b.co", message });
    expect(href.length).toBeLessThan(MAILTO_MAX);
    expect(href.length).toBeGreaterThan(MAILTO_MAX - 40); // it uses the room it has
    const p = parse(href); // decodeURIComponent throws on half a surrogate pair or a broken escape
    expect(p.body.endsWith("…")).toBe(true);
    expect(p.body.startsWith(`Name: ${"N".repeat(80)}\r\nEmail: a@b.co\r\n\r\né😀 long words`)).toBe(true);
  });

  it("leaves a short message whole", () => {
    const message = "x".repeat(1000);
    const href = buildMailto(TO, { name: "Ada", email: "ada@example.com", message });
    expect(href.length).toBeLessThan(MAILTO_MAX);
    expect(parse(href).body.endsWith(message)).toBe(true);
  });
});
