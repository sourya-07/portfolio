import { describe, expect, it } from "vitest";
import { errorFields } from "./logger.ts";

describe("errorFields", () => {
  it("keeps name, code, frames and the safe Postgres fields; drops message, detail and where", () => {
    const err = Object.assign(new Error('invalid input "zebulon.private@example.org"\n    at fake (visitor text)'), {
      code: "22P02",
      severity: "ERROR",
      routine: "string_to_uuid",
      table: "contact_messages",
      constraint: "some_check",
      detail: "Key (email)=(zebulon.private@example.org)",
      where: "visitor text",
    });
    const fields = errorFields(err);
    const text = JSON.stringify(fields);
    expect(fields).toMatchObject({ errName: "Error", code: "22P02", severity: "ERROR", routine: "string_to_uuid", table: "contact_messages", constraint: "some_check" });
    expect(Array.isArray(fields.frames)).toBe(true);
    expect((fields.frames as string[]).length).toBeGreaterThan(0);
    expect((fields.frames as string[]).every((f) => f.startsWith("at "))).toBe(true);
    expect(text).not.toContain("zebulon");
    expect(text).not.toContain("visitor text");
    expect(fields).not.toHaveProperty("message");
    expect(fields).not.toHaveProperty("detail");
    expect(fields).not.toHaveProperty("where");
  });

  it("handles values that are not errors", () => {
    expect(errorFields("boom")).toEqual({ errType: "string" });
    expect(errorFields(null)).toEqual({ errType: "object" });
  });
});
