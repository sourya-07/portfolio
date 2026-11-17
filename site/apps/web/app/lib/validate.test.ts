import { describe, expect, it } from "vitest";
import { badField, unsupportedField, validate } from "./validate";

// Phase 9c F4 (web): the form refuses the characters the API's schema refuses, so the visitor sees it on the field.

describe("validate", () => {
  const ok = { name: "Ada Lovelace", email: "ada@example.com", message: "Hello there, this is a note." };

  it("passes a normal message, line breaks and tabs in the message included", () => {
    expect(validate(ok)).toEqual({ name: false, email: false, message: false });
    expect(badField("message", "Line one\nLine two\r\n\tindented")).toBe(false);
  });

  it.each([
    ["CR LF", "Ada\r\nBcc: evil@example.com"],
    ["LF", "Ada\nEmail: fake@evil.example"],
    ["U+2028 line separator", "Ada x"],
    ["U+202E right-to-left override", "Ada‮evil"],
    ["U+2066 isolate", "Ada⁦x"],
    ["BEL and an ANSI colour code", "Ada\u0007\u001B[31m"],
    ["NUL", "Ada\u0000"],
    ["C1 control", "Ada\u0085"],
  ])("refuses a name with %s", (_label, name) => {
    expect(unsupportedField("name", name)).toBe(true);
    expect(badField("name", name)).toBe(true);
  });

  it("refuses control and bidi characters in the message, but not tab and line breaks", () => {
    expect(badField("message", "Hello there\u0007, a bell")).toBe(true);
    expect(badField("message", "Hello there ‮ reversed")).toBe(true);
    expect(unsupportedField("message", "Hello\n\tthere\r\n")).toBe(false);
  });

  it("refuses control characters in the email", () => {
    expect(badField("email", "ada@exam\u0001ple.com")).toBe(true);
  });

  it("a plain length error is not an unsupported-character error", () => {
    expect(badField("name", "")).toBe(true);
    expect(unsupportedField("name", "")).toBe(false);
  });
});
