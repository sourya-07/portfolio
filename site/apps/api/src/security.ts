import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";
import type { Request } from "express";

export const TICKET_MIN_AGE_MS = 3_000;
export const TICKET_MAX_AGE_MS = 2 * 60 * 60 * 1_000;
export const STATUS_TOKEN_TTL_MINUTES = 15;

function hmacHex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

/** Compare two equal-format hex strings in constant time. Different lengths are simply unequal. */
export function hexEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ab.length === bb.length && ab.length > 0 && timingSafeEqual(ab, bb);
}

/** `"<issuedAtMs>.<hmacSha256Hex(issuedAtMs, secret)>"` */
export function issueTicket(secret: string, nowMs: number): string {
  const issuedAt = String(Math.floor(nowMs));
  return `${issuedAt}.${hmacHex(secret, issuedAt)}`;
}

export type TicketCheck = "ok" | "malformed" | "forged" | "too_young" | "too_old";

export function checkTicket(ticket: string, secret: string, nowMs: number): TicketCheck {
  const m = /^(\d{1,16})\.([0-9a-f]{64})$/.exec(ticket);
  if (!m) return "malformed";
  const [, issuedAt, mac] = m as unknown as [string, string, string];
  if (!hexEqual(mac, hmacHex(secret, issuedAt))) return "forged";
  const age = nowMs - Number(issuedAt);
  if (age < TICKET_MIN_AGE_MS) return "too_young";
  if (age > TICKET_MAX_AGE_MS) return "too_old";
  return "ok";
}

/** 32 random bytes as base64url: returned once to the visitor. */
export function newStatusToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What is stored: SHA-256 hex of the token. */
export function hashStatusToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** The caller's address as Express sees it (after `trust proxy`). */
export function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

/** The visitor's address, keyed with a secret (a plain hash of an IPv4 address can be reversed). */
export function ipHmac(secret: string, ip: string): string {
  return hmacHex(secret, ip);
}

/** A believable fake answer for a trap hit: same shape as a real one. */
export function fakeAccepted(): { id: string; token: string } {
  return { id: randomUUID(), token: newStatusToken() };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The eight 16-bit groups of a valid IPv6 address (checked with isIPv6 first), with any dotted IPv4 tail folded in. */
function ipv6Groups(address: string): number[] {
  let s = address.toLowerCase();
  const v4 = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number) as [number, number, number, number];
    s = `${s.slice(0, v4.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head = "", tail] = s.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const fill = tail === undefined ? 0 : 8 - h.length - t.length;
  return [...h, ...Array<string>(fill).fill("0"), ...t].map((g) => parseInt(g, 16));
}

/**
 * The address the counter treats as one visitor. IPv4 as it is; an IPv4-mapped IPv6 address
 * (`::ffff:1.2.3.4`) as its IPv4; any other IPv6 address cut to its /64, because a device rotates
 * its privacy addresses inside one /64 and would otherwise be counted again each time. A zone
 * (`%eth0`) is dropped. Anything else (for example "unknown") is used as it is.
 */
export function counterAddress(ip: string): string {
  const zone = ip.indexOf("%");
  const a = (zone >= 0 ? ip.slice(0, zone) : ip).trim();
  if (isIPv4(a)) return a;
  if (!isIPv6(a)) return a;
  const g = ipv6Groups(a);
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    return [g[6]! >> 8, g[6]! & 0xff, g[7]! >> 8, g[7]! & 0xff].join(".");
  }
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(":")}::/64`;
}

/**
 * The counter's visitor key. Domain-separated from the contact form's ip_hmac (the "counter:" prefix),
 * so a visit or a like can never be joined to a named contact message, even by someone holding both
 * tables: the same address gives two unrelated values.
 */
export function counterHmac(secret: string, ip: string): string {
  return hmacHex(secret, `counter:${counterAddress(ip)}`);
}

/**
 * Tokens of browser names (User-Agent) that are not a person viewing the page: crawlers, link
 * previewers, headless browsers, audit tools, HTTP libraries, uptime monitors. Kept specific so a
 * real browser never matches: "bot" only as the end of a word and never in the CUBOT phone brand;
 * previews and monitors only by their known names.
 */
const BOT_TOKENS = [
  "(?<!cu)bot\\b", // Googlebot/2.1, bingbot, Slackbot-LinkExpanding, AdsBot-Google, GPTBot; not "CUBOT P30"
  "crawl",
  "spider",
  "slurp",
  "headless",
  "lighthouse",
  "pagespeed",
  "google-inspectiontool",
  "mediapartners-google",
  "facebookexternalhit",
  "embedly",
  "iframely",
  "link ?preview",
  "web preview",
  "bingpreview",
  "skypeuripreview",
  "^whatsapp/",
  "\\bcurl\\b",
  "\\bwget\\b",
  "python-requests",
  "python-urllib",
  "aiohttp",
  "\\bhttpx\\b",
  "go-http-client",
  "okhttp",
  "^java/",
  "libwww",
  "httpclient",
  "\\baxios\\b",
  "node-fetch",
  "\\bundici\\b",
  "scrapy",
  "phantomjs",
  "selenium",
  "puppeteer",
  "playwright",
  "pingdom",
  "uptimerobot",
  "uptime-kuma",
  "statuscake",
  "site24x7",
  "newrelicpinger",
  "freshping",
  "hetrixtools",
  "checkly",
  "datadogsynthetics",
  "w3c_validator",
  "validator\\.nu",
  "ia_archiver",
  "feedfetcher",
];

/** Matched case-insensitively anywhere in the value. */
export const BOT_USER_AGENT_RE = new RegExp(BOT_TOKENS.join("|"), "i");

/**
 * True when the visit must not be counted: no User-Agent, a blank one, or one that looks like a bot.
 * The value is only tested here; it is never stored or logged.
 */
export function isBotUserAgent(userAgent: string | undefined): boolean {
  if (!userAgent || userAgent.trim() === "") return true;
  return BOT_USER_AGENT_RE.test(userAgent);
}
