// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_API_WAKE_MS } from "./contact/api";
import { COUNTER_TIMEOUT_MS, counterApi, parseLike, parseStats } from "./counterApi";

// The counter routes (apps/api/README.md): the right method and path, no body, no credentials, and every failure
// reduced to null so the counter stays silent.

const BASE = "http://api.test";
const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("parse", () => {
  it("accepts only whole, non-negative counts and a boolean", () => {
    expect(parseStats({ visitors: 3, likes: 1, liked: true })).toEqual({ visitors: 3, likes: 1, liked: true });
    expect(parseStats({ visitors: -1, likes: 1, liked: true })).toBeNull();
    expect(parseStats({ visitors: 1.5, likes: 1, liked: true })).toBeNull();
    expect(parseStats({ visitors: "3", likes: 1, liked: true })).toBeNull();
    expect(parseStats(null)).toBeNull();
    expect(parseLike({ likes: 4, liked: false })).toEqual({ likes: 4, liked: false });
    expect(parseLike({ likes: 4 })).toBeNull();
  });
});

describe("counterApi", () => {
  it("waits for a sleeping API: real numbers after 70 s still arrive (nothing shown before them)", async () => {
    vi.useFakeTimers();
    try {
      expect(COUNTER_TIMEOUT_MS).toBe(DEFAULT_API_WAKE_MS);
      const fetch = vi.fn(
        () => new Promise<Response>((res) => setTimeout(() => res(reply(200, { visitors: 7, likes: 1, liked: false })), 70_000)),
      );
      let got: unknown = "pending";
      const p = counterApi(BASE, { fetch }).stats().then((s) => (got = s));
      await vi.advanceTimersByTimeAsync(69_000);
      expect(got).toBe("pending");
      await vi.advanceTimersByTimeAsync(1_000);
      await p;
      expect(got).toEqual({ visitors: 7, likes: 1, liked: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it("POST /api/visit, GET /api/stats, PUT and DELETE /api/like, without a body or credentials", async () => {
    const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      void url;
      if (init?.method === "POST") return Promise.resolve(reply(204));
      if (init?.method === "GET") return Promise.resolve(reply(200, { visitors: 10, likes: 2, liked: false }));
      return Promise.resolve(reply(200, { likes: init?.method === "PUT" ? 3 : 2, liked: init?.method === "PUT" }));
    });
    const api = counterApi(BASE, { fetch });
    await api.visit();
    expect(await api.stats()).toEqual({ visitors: 10, likes: 2, liked: false });
    expect(await api.like(true)).toEqual({ likes: 3, liked: true });
    expect(await api.like(false)).toEqual({ likes: 2, liked: false });
    expect(fetch.mock.calls.map(([u, i]) => [u as string, i?.method])).toEqual([
      [`${BASE}/api/visit`, "POST"],
      [`${BASE}/api/stats`, "GET"],
      [`${BASE}/api/like`, "PUT"],
      [`${BASE}/api/like`, "DELETE"],
    ]);
    for (const [, init] of fetch.mock.calls) {
      expect(init?.body).toBeUndefined();
      expect(init?.credentials).toBe("omit");
    }
  });

  it("409, 429, 403, a bad body and a network error are all null", async () => {
    for (const r of [reply(409, { error: "visit_first" }), reply(429, { error: "rate_limited" }), reply(403, { error: "forbidden_origin" }), reply(200, { nope: 1 })]) {
      const api = counterApi(BASE, { fetch: () => Promise.resolve(r.clone()) });
      expect(await api.like(true)).toBeNull();
      expect(await api.stats()).toBeNull();
    }
    const down = counterApi(BASE, { fetch: () => Promise.reject(new TypeError("Failed to fetch")) });
    expect(await down.stats()).toBeNull();
    await expect(down.visit()).resolves.toBeUndefined();
  });

  it("counts the visit only once the page is visible", async () => {
    const state = { v: "hidden" };
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state.v });
    const fetch = vi.fn(() => Promise.resolve(reply(204)));
    const p = counterApi(BASE, { fetch }).visit();
    await Promise.resolve();
    expect(fetch).not.toHaveBeenCalled();
    state.v = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    await p;
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
