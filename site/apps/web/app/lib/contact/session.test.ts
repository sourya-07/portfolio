import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Report } from "./queue";
import { sendMessage, StatusPoller, TICKET_MAX_AGE_MS, TicketKeeper, type Clock, type SessionDeps } from "./session";

const BASE = "http://api.test";
const reply = (status: number, body?: unknown) => new Response(JSON.stringify(body ?? {}), { status, headers: { "Content-Type": "application/json" } });
const VALUES = { name: "Ada", email: "ada@example.com", message: "Hello there, friend.", trap: "" };

/** A clock on fake timers: now() is the fake Date, sleep() a fake timeout. */
const clock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms))),
};

type Route = (url: string, init: RequestInit) => Response | Promise<Response>;
function api(route: Route) {
  const calls: { url: string; init: RequestInit; at: number }[] = [];
  const f = vi.fn(async (u: string | URL | Request, init?: RequestInit) => {
    const url = typeof u === "string" ? u : u instanceof URL ? u.href : u.url;
    calls.push({ url, init: init ?? {}, at: Date.now() });
    return route(url, init ?? {});
  });
  const deps: SessionDeps = { base: BASE, fetch: f, clock };
  return { deps, calls };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => vi.useRealTimers());

describe("ticket and send", () => {
  it("holds the send until the ticket is at least 3 s old", async () => {
    const { deps, calls } = api((url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t1" }) : reply(202, { id: "i", token: "k" })));
    const tickets = new TicketKeeper(deps);
    tickets.prefetch(); // the form's first focusin
    await vi.advanceTimersByTimeAsync(500); // a fast visitor submits half a second later
    const p = sendMessage(VALUES, tickets, deps);
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls.filter((c) => c.url.endsWith("/api/contact"))).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await p).toEqual({ kind: "accepted", id: "i", token: "k" });
    const post = calls.find((c) => c.url.endsWith("/api/contact"))!;
    expect(post.at - calls[0]!.at).toBeGreaterThanOrEqual(3000);
    expect(JSON.parse(post.init.body as string)).toMatchObject({ name: "Ada", ticket: "t1", website_url_confirm: "" });
  });

  it("fetches again when the first ticket fetch failed, and fails plainly if it fails again", async () => {
    let n = 0;
    const { deps } = api((url) => (url.endsWith("/ticket") ? (++n === 1 ? reply(500) : reply(200, { ticket: "t2" })) : reply(202, { id: "i", token: "k" })));
    const tickets = new TicketKeeper(deps);
    tickets.prefetch();
    await vi.advanceTimersByTimeAsync(10);
    const p = sendMessage(VALUES, tickets, deps);
    await vi.advanceTimersByTimeAsync(4000);
    expect(await p).toMatchObject({ kind: "accepted" });

    const down = api(() => {
      throw new TypeError("Failed to fetch");
    });
    const p2 = sendMessage(VALUES, new TicketKeeper(down.deps), down.deps);
    await vi.advanceTimersByTimeAsync(10);
    expect(await p2).toEqual({ kind: "failed" });
  });

  it("fetches a new ticket when the kept one is older than 90 minutes", async () => {
    let n = 0;
    const { deps } = api((url) => (url.endsWith("/ticket") ? reply(200, { ticket: `t${++n}` }) : reply(202, { id: "i", token: "k" })));
    const tickets = new TicketKeeper(deps);
    tickets.prefetch();
    await vi.advanceTimersByTimeAsync(TICKET_MAX_AGE_MS + 1000);
    const p = sendMessage(VALUES, tickets, deps);
    await vi.advanceTimersByTimeAsync(4000);
    await p;
    expect(n).toBe(2);
  });

  it("a 400 on the ticket: a new ticket and one silent resend", async () => {
    let posts = 0,
      tickets = 0;
    const { deps, calls } = api((url) => {
      if (url.endsWith("/ticket")) return reply(200, { ticket: `t${++tickets}` });
      return ++posts === 1 ? reply(400, { errors: { ticket: "This form was open too long. Please send it again." } }) : reply(202, { id: "i", token: "k" });
    });
    const p = sendMessage(VALUES, new TicketKeeper(deps), deps);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await p).toMatchObject({ kind: "accepted" });
    const bodies = calls.filter((c) => c.url.endsWith("/api/contact")).map((c) => (JSON.parse(c.init.body as string) as { ticket: string }).ticket);
    expect(bodies).toEqual(["t1", "t2"]);
  });

  it("only one resend: a second ticket refusal is a plain failure", async () => {
    const { deps, calls } = api((url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t" }) : reply(400, { errors: { ticket: "x" } })));
    const p = sendMessage(VALUES, new TicketKeeper(deps), deps);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await p).toEqual({ kind: "failed" });
    expect(calls.filter((c) => c.url.endsWith("/api/contact"))).toHaveLength(2);
  });

  it("field errors come back for the fields; no resend", async () => {
    const { deps, calls } = api((url) => (url.endsWith("/ticket") ? reply(200, { ticket: "t" }) : reply(400, { errors: { email: "Please enter a valid email." } })));
    const p = sendMessage(VALUES, new TicketKeeper(deps), deps);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await p).toEqual({ kind: "invalid", fields: { email: "Please enter a valid email." } });
    expect(calls.filter((c) => c.url.endsWith("/api/contact"))).toHaveLength(1);
  });

  it("the send's wake-time timeout (90 s) is a plain failure", async () => {
    const { deps } = api((url, init) =>
      url.endsWith("/ticket")
        ? reply(200, { ticket: "t" })
        : new Promise<Response>((_r, rej) => init.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))),
    );
    let out: unknown = null;
    void sendMessage(VALUES, new TicketKeeper(deps), deps).then((o) => (out = o));
    // the POST starts when the ticket is 3.15 s old and is aborted 90 s later
    await vi.advanceTimersByTimeAsync(3150 + 89_990);
    expect(out).toBeNull();
    await vi.advanceTimersByTimeAsync(20);
    expect(out).toEqual({ kind: "failed" });
  });
});

describe("status poller", () => {
  const run = (route: Route) => {
    const { deps, calls } = api(route);
    const got: Report[] = [];
    const p = new StatusPoller(deps, "id-1", "tok", Date.now(), (r) => got.push(r));
    p.start();
    return { p, got, calls };
  };

  it("polls once a second and stops at Sent", async () => {
    let n = 0;
    const { got, calls } = run(() => reply(200, { stage: ++n < 3 ? "received" : "sent" }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls.map((c) => c.at - 1_000_000)).toEqual([1000, 2000, 3000]);
    expect(got.map((r) => r.stage)).toEqual(["received", "received", "sent"]);
    expect((calls[0]!.init.headers as Record<string, string>)["X-Status-Token"]).toBe("tok");
  });

  it("stops at the 30 s cap", async () => {
    const { calls } = run(() => reply(200, { stage: "received" }));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(29);
    expect(calls.at(-1)!.at - 1_000_000).toBe(29_000);
  });

  it("a 404 before any answer is `lost`; later errors are skipped", async () => {
    const a = run(() => reply(404, { error: "not_found" }));
    await vi.advanceTimersByTimeAsync(5000);
    expect(a.got.map((r) => r.stage)).toEqual(["lost"]);
    expect(a.calls).toHaveLength(1);

    let n = 0;
    const b = run(() => (++n === 1 ? reply(200, { stage: "sending" }) : n < 4 ? reply(404) : reply(200, { stage: "sent" })));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(b.got.map((r) => r.stage)).toEqual(["sending", "sent"]);
  });

  it("stop() ends polling and aborts the request in flight", async () => {
    const { p, calls } = run((_u, init) => new Promise<Response>((_r, rej) => init.signal?.addEventListener("abort", () => rej(new DOMException("x", "AbortError")))));
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toHaveLength(1);
    p.stop();
    expect(calls[0]!.init.signal!.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(1);
  });
});
