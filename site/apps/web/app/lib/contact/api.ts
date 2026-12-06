import { CONTACT_STAGES, type ContactStage } from "@portfolio/shared/limits";
import type { FieldName } from "../validate";

// The contact API as the form uses it (brief 8 items 2–4; PLAN 5.2 endpoints). Plain fetch, JSON only.
// Every request has a timeout through an AbortController. Results are reduced to what the form needs and
// never carry internals: a failure is just "failed". The status token is passed in and sent only in the
// X-Status-Token header (never in the URL, storage or logs).

/** The default for API_WAKE_MS: a free host that slept wakes in about a minute; this leaves room past that. */
export const DEFAULT_API_WAKE_MS = 90_000;

/**
 * How long a request may wait while the API wakes up, from VITE_API_WAKE_MS at build time (default 90 s). A host
 * that sleeps when idle (Render's free plan) answers its first request after a sleep in about a minute; an
 * always-on host can set a short value. Values below 5 s or that are not a number fall back to the default.
 */
export function apiWakeMs(raw: unknown = import.meta.env.VITE_API_WAKE_MS): number {
  const n = typeof raw === "string" && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;
  return Number.isSafeInteger(n) && n >= 5000 ? n : DEFAULT_API_WAKE_MS;
}

/**
 * POST /api/contact gives up after this long (the form then offers the mailto link). It is the wake time: a
 * visitor who wrote for longer than the host's idle time sends to a sleeping API, and the button stays in its
 * "Sending" state while it wakes instead of failing early.
 */
export const SEND_TIMEOUT_MS = apiWakeMs();
/** GET /api/contact/ticket gives up after this long (it is often the request that wakes the API). */
export const TICKET_TIMEOUT_MS = apiWakeMs();
/** One status poll gives up after this long (the next poll waits for it; polls never overlap). */
export const POLL_TIMEOUT_MS = 4000;

/**
 * The API's base address from VITE_API_URL at build time:
 * - an address (`https://api.example.com`): the API on its own origin (cross-origin, CORS);
 * - set but empty (`VITE_API_URL=`, as the Vercel build sets it): the API at /api on the site's own origin, so the
 *   base is "" and every request goes to a relative `/api/...` path;
 * - unset: only the dev server falls back to the local API. A production build without it has no API (hasApi() is
 *   false: the counter is left out, and the form's requests fail so it offers the mailto link), so it never calls
 *   a visitor's own localhost.
 */
export function apiBase(raw: unknown = import.meta.env.VITE_API_URL, dev: boolean = import.meta.env.DEV): string {
  const v = typeof raw === "string" ? raw.trim() : undefined;
  return (v || (v === undefined && dev ? DEV_API : "")).replace(/\/+$/, "");
}

/** The dev server's local API. Folded to "" in a production build, so that address never ships. */
const DEV_API = import.meta.env.DEV ? "http://localhost:5181" : "";

/** The build talks to an API: an address, the same origin (VITE_API_URL set but empty), or the dev server's local one. */
export function hasApi(raw: unknown = import.meta.env.VITE_API_URL, dev: boolean = import.meta.env.DEV): boolean {
  return apiBase(raw, dev) !== "" || (typeof raw === "string" && raw.trim() === "");
}

export interface ApiOptions {
  fetch?: typeof fetch;
  /** Aborts the request from outside (the visitor left the page or pressed "Send another"). */
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Runs one fetch with a timeout and reads its JSON body under the same timeout and abort: a server that
 * sends the headers and then stalls the body still ends at the deadline. Resolves with the status and the
 * parsed body (null when it is not JSON or was not read), or null on a network error, timeout or abort.
 */
export async function fetchJson(
  url: string,
  init: RequestInit,
  opts: ApiOptions,
  fallbackMs: number,
  readBody: (status: number) => boolean = () => true,
): Promise<{ status: number; ok: boolean; body: unknown } | null> {
  const f = opts.fetch ?? fetch;
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  if (opts.signal?.aborted) return null;
  opts.signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, opts.timeoutMs ?? fallbackMs);
  try {
    const res = await f(url, { ...init, signal: ctl.signal, credentials: "omit", cache: "no-store" });
    let body: unknown = null;
    if (readBody(res.status)) {
      try {
        body = await res.json();
      } catch {
        if (ctl.signal.aborted) return null; // the body did not come in time
        body = null;
      }
    }
    return { status: res.status, ok: res.ok, body };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", stop);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** GET /api/contact/ticket: the signed ticket, or null when it could not be fetched. */
export async function fetchTicket(base: string, opts: ApiOptions = {}): Promise<string | null> {
  const res = await fetchJson(`${base}/api/contact/ticket`, { method: "GET" }, opts, TICKET_TIMEOUT_MS, (st) => st >= 200 && st < 300);
  if (!res?.ok) return null;
  const body = res.body;
  return isObj(body) && typeof body.ticket === "string" && body.ticket ? body.ticket : null;
}

export type SendResult =
  | { kind: "accepted"; id: string; token: string }
  | { kind: "invalid"; errors: Record<string, unknown> }
  | { kind: "failed" };

/** POST /api/contact with the wake-time timeout (SEND_TIMEOUT_MS). 202 → accepted; 400 with field errors → invalid; anything else → failed. */
export async function postContact(base: string, body: Record<string, string>, opts: ApiOptions = {}): Promise<SendResult> {
  const res = await fetchJson(
    `${base}/api/contact`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    opts,
    SEND_TIMEOUT_MS,
    (st) => st === 202 || st === 400,
  );
  if (!res) return { kind: "failed" };
  const data = res.body;
  if (res.status === 202 && isObj(data) && typeof data.id === "string" && typeof data.token === "string" && data.id && data.token) {
    return { kind: "accepted", id: data.id, token: data.token };
  }
  if (res.status === 400 && isObj(data) && isObj(data.errors)) return { kind: "invalid", errors: data.errors };
  return { kind: "failed" };
}

export type PollResult = { kind: "stage"; stage: ContactStage } | { kind: "missing" } | { kind: "error" };

/** GET /api/contact/:id/status with the token in X-Status-Token. 404 → missing; a bad answer or no answer → error. */
export async function pollStatus(base: string, id: string, token: string, opts: ApiOptions = {}): Promise<PollResult> {
  const res = await fetchJson(
    `${base}/api/contact/${encodeURIComponent(id)}/status`,
    { method: "GET", headers: { "X-Status-Token": token } },
    opts,
    POLL_TIMEOUT_MS,
    (st) => st >= 200 && st < 300,
  );
  if (!res) return { kind: "error" };
  if (res.status === 404) return { kind: "missing" };
  if (!res.ok) return { kind: "error" };
  const body = res.body;
  const stage = isObj(body) ? body.stage : undefined;
  return typeof stage === "string" && (CONTACT_STAGES as readonly string[]).includes(stage) ? { kind: "stage", stage: stage as ContactStage } : { kind: "error" };
}

export interface MappedErrors {
  /** One message per form field, as the API worded it. */
  fields: Partial<Record<FieldName, string>>;
  /** The ticket was refused (over 2 hours old): fetch a new one and send again. */
  ticket: boolean;
  /** An error the form has no field for (it cannot be fixed by the visitor): offer the mailto link. */
  other: boolean;
}

const FORM_FIELDS: readonly FieldName[] = ["name", "email", "message"];

/** Maps a 400's `errors` object to the form's fields. */
export function mapFieldErrors(errors: unknown): MappedErrors {
  const out: MappedErrors = { fields: {}, ticket: false, other: false };
  if (!isObj(errors)) return { ...out, other: true };
  for (const [k, v] of Object.entries(errors)) {
    if ((FORM_FIELDS as readonly string[]).includes(k)) out.fields[k as FieldName] = typeof v === "string" && v ? v : "";
    else if (k === "ticket") out.ticket = true;
    else out.other = true;
  }
  if (!out.ticket && !out.other && Object.keys(out.fields).length === 0) out.other = true;
  return out;
}
