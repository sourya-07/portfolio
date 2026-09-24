import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  checkTicket,
  fakeAccepted,
  hashStatusToken,
  hexEqual,
  ipHmac,
  issueTicket,
  newStatusToken,
  TICKET_MAX_AGE_MS,
  TICKET_MIN_AGE_MS,
  UUID_RE,
} from "./security.ts";

const SECRET = "s".repeat(64);
const T0 = 1_800_000_000_000;

describe("tickets", () => {
  it("are <issuedAtMs>.<hmac hex>", () => {
    expect(issueTicket(SECRET, T0)).toMatch(/^1800000000000\.[0-9a-f]{64}$/);
  });

  it("are valid from 3 seconds to 2 hours old, inclusive", () => {
    const t = issueTicket(SECRET, T0);
    expect(checkTicket(t, SECRET, T0 + TICKET_MIN_AGE_MS - 1)).toBe("too_young");
    expect(checkTicket(t, SECRET, T0 + TICKET_MIN_AGE_MS)).toBe("ok");
    expect(checkTicket(t, SECRET, T0 + TICKET_MAX_AGE_MS)).toBe("ok");
    expect(checkTicket(t, SECRET, T0 + TICKET_MAX_AGE_MS + 1)).toBe("too_old");
    expect(checkTicket(t, SECRET, T0 - 10_000)).toBe("too_young");
  });

  it("refuse a forged or re-dated ticket", () => {
    const t = issueTicket(SECRET, T0);
    const [ts, mac] = t.split(".") as [string, string];
    const flipped = mac.slice(0, -1) + (mac.endsWith("0") ? "1" : "0");
    expect(checkTicket(`${ts}.${flipped}`, SECRET, T0 + 5_000)).toBe("forged");
    expect(checkTicket(`${Number(ts) - 60_000}.${mac}`, SECRET, T0 + 5_000)).toBe("forged");
    expect(checkTicket(issueTicket("other".repeat(10), T0), SECRET, T0 + 5_000)).toBe("forged");
  });

  it("refuse malformed tickets", () => {
    for (const bad of ["", "abc", "123", "123.", ".abc", `x.${"a".repeat(64)}`, `1.${"A".repeat(64)}`, `1.${"a".repeat(63)}`, `1.2.${"a".repeat(64)}`]) {
      expect(checkTicket(bad, SECRET, T0)).toBe("malformed");
    }
  });
});

describe("status tokens and hashes", () => {
  it("tokens are 32 random bytes in base64url, stored as SHA-256 hex", () => {
    const a = newStatusToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(a, "base64url")).toHaveLength(32);
    expect(newStatusToken()).not.toBe(a);
    expect(hashStatusToken(a)).toBe(createHash("sha256").update(a).digest("hex"));
  });

  it("hexEqual compares in constant time and treats different lengths as unequal", () => {
    expect(hexEqual("ab".repeat(32), "ab".repeat(32))).toBe(true);
    expect(hexEqual("ab".repeat(32), "ac".repeat(32))).toBe(false);
    expect(hexEqual("ab", "abab")).toBe(false);
    expect(hexEqual("", "")).toBe(false);
  });

  it("the address HMAC depends on the secret and does not contain the address", () => {
    const h = ipHmac(SECRET, "203.0.113.7");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toBe(ipHmac("t".repeat(64), "203.0.113.7"));
    expect(h).not.toBe(createHash("sha256").update("203.0.113.7").digest("hex"));
  });

  it("a fake answer has the shape of a real one", () => {
    const f = fakeAccepted();
    expect(f.id).toMatch(UUID_RE);
    expect(f.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
