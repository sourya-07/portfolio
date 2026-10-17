import type { LikeState, SiteStats } from "@portfolio/shared/limits";
import { apiWakeMs, fetchJson, type ApiOptions } from "./contact/api";
import type { CounterApi } from "./counter";

// The counter routes of the API (apps/api/README.md, "Visitor count and likes"), through the contact form's bounded
// fetch helper (timeout through an AbortController, no credentials, no cache): POST /api/visit, GET /api/stats,
// PUT and DELETE /api/like. No body on any of them. Every failure is reduced to null; the counter stays silent.

/**
 * One counter request gives up after this long: the wake time (VITE_API_WAKE_MS, default 90 s). The visit is
 * often the request that wakes a sleeping API; the counter stays hidden until real numbers come, and nothing
 * waits for it.
 */
export const COUNTER_TIMEOUT_MS = apiWakeMs();

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;

/** A `GET /api/stats` body, or null when it is not one. */
export function parseStats(v: unknown): SiteStats | null {
  return isObj(v) && isCount(v.visitors) && isCount(v.likes) && typeof v.liked === "boolean"
    ? { visitors: v.visitors, likes: v.likes, liked: v.liked }
    : null;
}

/** A `PUT` / `DELETE /api/like` body, or null when it is not one. */
export function parseLike(v: unknown): LikeState | null {
  return isObj(v) && isCount(v.likes) && typeof v.liked === "boolean" ? { likes: v.likes, liked: v.liked } : null;
}

/** Waits until the page is visible (a tab opened in the background, a prerender), then resolves. */
function whenVisible(): Promise<void> {
  if (document.visibilityState === "visible") return Promise.resolve();
  return new Promise((done) => {
    const on = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", on);
      done();
    };
    document.addEventListener("visibilitychange", on);
  });
}

/** The counter API at `base` (the same VITE_API_URL as the contact form). */
export function counterApi(base: string, opts: ApiOptions = {}): CounterApi {
  const o = { ...opts, timeoutMs: opts.timeoutMs ?? COUNTER_TIMEOUT_MS };
  return {
    visit: async () => {
      await whenVisible();
      await fetchJson(`${base}/api/visit`, { method: "POST" }, o, COUNTER_TIMEOUT_MS, () => false);
    },
    stats: async () => {
      const res = await fetchJson(`${base}/api/stats`, { method: "GET" }, o, COUNTER_TIMEOUT_MS, (st) => st === 200);
      return res?.status === 200 ? parseStats(res.body) : null;
    },
    like: async (liked) => {
      const res = await fetchJson(`${base}/api/like`, { method: liked ? "PUT" : "DELETE" }, o, COUNTER_TIMEOUT_MS, (st) => st === 200);
      return res?.status === 200 ? parseLike(res.body) : null;
    },
  };
}
