import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiBase, apiWakeMs, DEFAULT_API_WAKE_MS, fetchTicket, hasApi, mapFieldErrors, pollStatus, postContact, SEND_TIMEOUT_MS, TICKET_TIMEOUT_MS } from "./api";

const BASE = "http://api.test";
const reply = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A fetch that never answers, but rejects like the real one when its signal aborts. */
const hanging = vi.fn(
  (_url: string | URL | Request, init?: RequestInit) =>
    new Promise<Response>((_res, rej) => {
      init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
    }),
);

describe("API wake time (VITE_API_WAKE_MS)", () => {
  it("defaults to 90 s; reads a whole number of ms of 5 s or more; ignores anything else", () => {
    expect(DEFAULT_API_WAKE_MS).toBe(90_000);
    expect(TICKET_TIMEOUT_MS).toBe(DEFAULT_API_WAKE_MS);
    expect(apiWakeMs(undefined)).toBe(90_000);
    expect(apiWakeMs("8000")).toBe(8000);
    expect(apiWakeMs(" 120000 ")).toBe(120_000);
    for (const bad of ["", "4999", "abc", "-1", "1e5", "9000.5"]) expect(apiWakeMs(bad), bad).toBe(90_000);
  });
});

describe("API address (VITE_API_URL)", () => {
  it("an address: the API on its own origin, trailing slashes dropped", () => {
    expect(apiBase("https://api.example.com/", false)).toBe("https://api.example.com");
    expect(hasApi("https://api.example.com", false)).toBe(true);
  });

  it("set but empty: the same origin (base \"\", relative /api paths), in production and in dev", () => {
    for (const dev of [false, true]) {
      expect(apiBase("", dev)).toBe("");
      expect(apiBase("  ", dev)).toBe("");
      expect(hasApi("", dev)).toBe(true);
    }
  });

  it("unset: the local API in dev only; a production build has no API", () => {
    expect(apiBase(undefined, true)).toBe("http://localhost:5181");
    expect(hasApi(undefined, true)).toBe(true);
    expect(apiBase(undefined, false)).toBe("");
    expect(hasApi(undefined, false)).toBe(false);
  });

  it("the same origin sends every request to a relative /api path", async () => {
    const urls: string[] = [];
    const f = vi.fn((url: string | URL | Request) => {
      urls.push(typeof url === "string" ? url : url instanceof URL ? url.href : url.url);
      return Promise.resolve(reply(200, { ticket: "t" }));
    });
    const base = apiBase("", false);
    await fetchTicket(base, { fetch: f as unknown as typeof fetch });
    await postContact(base, { name: "A" }, { fetch: f as unknown as typeof fetch });
    await pollStatus(base, "m 1", "tok", { fetch: f as unknown as typeof fetch });
    expect(urls).toEqual(["/api/contact/ticket", "/api/contact", "/api/contact/m%201/status"]);
  });
});

describe("POST /api/contact", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    hanging.mockClear();
  });

  it("waits out a sleeping API: still pending at 60 s, a 202 after 70 s is accepted", async () => {
    const slow = vi.fn(
      () => new Promise<Response>((res) => setTimeout(() => res(reply(202, { id: "m1", token: "tok" })), 70_000)),
    );
    let done = false;
    const p = postContact(BASE, { name: "A" }, { fetch: slow as unknown as typeof fetch }).then((r) => {
      done = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await p).toEqual({ kind: "accepted", id: "m1", token: "tok" });
  });

  it("gives up after the wake time (90 s) and reports a plain failure", async () => {
    expect(SEND_TIMEOUT_MS).toBe(DEFAULT_API_WAKE_MS);
    let done = false;
    const p = postContact(BASE, { name: "A" }, { fetch: hanging as unknown as typeof fetch }).then((r) => {
      done = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toEqual({ kind: "failed" });
    expect(hanging.mock.calls[0]![1]!.signal!.aborted).toBe(true);
  });

  it("a body that stalls after the headers is bounded by the same timeout", async () => {
    const stall = vi.fn((_url: string, init: RequestInit) =>
      Promise.resolve({
        status: 202,
        ok: true,
        json: () => new Promise((_res, rej) => init.signal!.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))),
      } as unknown as Response),
    );
    let done = false;
    const p = postContact(BASE, { name: "A" }, { fetch: stall as unknown as typeof fetch }).then((r) => {
      done = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(SEND_TIMEOUT_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toEqual({ kind: "failed" });
  });

  it("an outside abort also stops a body read in progress", async () => {
    const outer = new AbortController();
    const stall = vi.fn((_url: string, init: RequestInit) =>
      Promise.resolve({
        status: 200,
        ok: true,
        json: () => new Promise((_res, rej) => init.signal!.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))),
      } as unknown as Response),
    );
    const p = pollStatus(BASE, "i", "t", { fetch: stall as unknown as typeof fetch, signal: outer.signal });
    await vi.advanceTimersByTimeAsync(10);
    outer.abort();
    expect(await p).toEqual({ kind: "error" });
  });

  it("202 with id and token is accepted; JSON body, no cookies", async () => {
    const f = vi.fn(() => Promise.resolve(reply(202, { id: "abc", token: "secret" })));
    expect(await postContact(BASE, { name: "A" }, { fetch: f as unknown as typeof fetch })).toEqual({ kind: "accepted", id: "abc", token: "secret" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BASE}/api/contact`);
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body as string)).toEqual({ name: "A" });
  });

  it("400 with errors is invalid; 429, 500, a bad 202 and a network error all fail", async () => {
    const run = (r: () => Promise<Response>) => postContact(BASE, {}, { fetch: r as unknown as typeof fetch });
    expect(await run(() => Promise.resolve(reply(400, { errors: { name: "x" } })))).toEqual({ kind: "invalid", errors: { name: "x" } });
    expect(await run(() => Promise.resolve(reply(429, { error: "rate_limited" })))).toEqual({ kind: "failed" });
    expect(await run(() => Promise.resolve(reply(500, { error: "internal" })))).toEqual({ kind: "failed" });
    expect(await run(() => Promise.resolve(reply(202, { id: "abc" })))).toEqual({ kind: "failed" });
    expect(await run(() => Promise.resolve(reply(400, { error: "invalid_json" })))).toEqual({ kind: "failed" });
    expect(
      await run(() => Promise.reject(new TypeError("Failed to fetch"))),
    ).toEqual({ kind: "failed" });
  });
});

describe("ticket and status", () => {
  it("fetches the ticket, or null on any failure", async () => {
    expect(await fetchTicket(BASE, { fetch: (() => Promise.resolve(reply(200, { ticket: "t1" }))) as unknown as typeof fetch })).toBe("t1");
    expect(await fetchTicket(BASE, { fetch: (() => Promise.resolve(reply(500, {}))) as unknown as typeof fetch })).toBeNull();
    expect(await fetchTicket(BASE, { fetch: (() => Promise.resolve(reply(200, { nope: 1 }))) as unknown as typeof fetch })).toBeNull();
  });

  it("sends the status token only in the X-Status-Token header", async () => {
    const f = vi.fn(() => Promise.resolve(reply(200, { stage: "sending" })));
    expect(await pollStatus(BASE, "id-1", "tok", { fetch: f as unknown as typeof fetch })).toEqual({ kind: "stage", stage: "sending" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BASE}/api/contact/id-1/status`);
    expect(url).not.toContain("tok");
    expect((init.headers as Record<string, string>)["X-Status-Token"]).toBe("tok");
  });

  it("404 is missing; an unknown stage or a server error is an error", async () => {
    const run = (r: Response) => pollStatus(BASE, "i", "t", { fetch: (() => Promise.resolve(r)) as unknown as typeof fetch });
    expect(await run(reply(404, { error: "not_found" }))).toEqual({ kind: "missing" });
    expect(await run(reply(200, { stage: "delivered" }))).toEqual({ kind: "error" });
    expect(await run(reply(429, {}))).toEqual({ kind: "error" });
  });
});

describe("field-error mapping", () => {
  it("puts name, email and message errors on their fields, with the API's words", () => {
    expect(mapFieldErrors({ name: "Please enter your name.", message: "Please write at least 10 characters." })).toEqual({
      fields: { name: "Please enter your name.", message: "Please write at least 10 characters." },
      ticket: false,
      other: false,
    });
  });

  it("flags a ticket error apart from the fields", () => {
    expect(mapFieldErrors({ ticket: "This form was open too long. Please send it again." })).toEqual({ fields: {}, ticket: true, other: false });
  });

  it("an error the form has no field for, or a broken errors value, is `other`", () => {
    expect(mapFieldErrors({ company: "too long" })).toMatchObject({ other: true });
    expect(mapFieldErrors(null)).toMatchObject({ other: true });
    expect(mapFieldErrors({})).toMatchObject({ other: true });
    expect(mapFieldErrors({ email: 5 })).toEqual({ fields: { email: "" }, ticket: false, other: false });
  });
});
