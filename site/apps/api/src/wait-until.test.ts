// The after-response work under Vercel's waitUntil (read from the request context, as @vercel/functions does) and
// the fire-and-forget path off Vercel. No database: the sender is a fake whose work the test finishes by hand.
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { issueTicket } from "./security.ts";
import { brokenPool, silentLogger, testClock, testConfig, TICKET_SECRET } from "./test/helpers.ts";
import { afterResponse, requestWaitUntil, setRequestContextForTests } from "./wait-until.ts";

afterEach(() => setRequestContextForTests(undefined));

/** A promise and its resolver. */
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

/** Resolves true if `p` settles within a few event-loop turns. */
async function settles(p: Promise<unknown>): Promise<boolean> {
  let done = false;
  void p.then(() => (done = true));
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  return done;
}

describe("requestWaitUntil", () => {
  it("is undefined off Vercel (no request context on globalThis)", () => {
    expect(requestWaitUntil()).toBeUndefined();
  });

  it("is undefined when the context has no waitUntil, and the context's own waitUntil when it has one", () => {
    setRequestContextForTests({});
    expect(requestWaitUntil()).toBeUndefined();
    const got: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => got.push(p) });
    const p = Promise.resolve();
    requestWaitUntil()!(p);
    expect(got).toEqual([p]);
  });

  it("reads the same symbol @vercel/functions reads", () => {
    const got: Promise<unknown>[] = [];
    (globalThis as Record<symbol, unknown>)[Symbol.for("@vercel/request-context")] = { get: () => ({ waitUntil: (p: Promise<unknown>) => got.push(p) }) };
    requestWaitUntil()!(Promise.resolve());
    expect(got).toHaveLength(1);
  });
});

describe("afterResponse", () => {
  it("off Vercel: the work just runs; a rejection is swallowed", async () => {
    const a = afterResponse(undefined);
    let ran = false;
    a.add(Promise.resolve().then(() => (ran = true)));
    a.add(Promise.reject(new Error("boom")));
    a.closed();
    await new Promise((r) => setImmediate(r));
    expect(ran).toBe(true);
  });

  it("on Vercel: one waitUntil at once, settled only after close and every piece of work (also one added while waiting)", async () => {
    const handed: Promise<unknown>[] = [];
    const a = afterResponse((p) => handed.push(p));
    expect(handed).toHaveLength(1);
    const first = deferred();
    const second = deferred();
    a.add(first.promise);
    expect(await settles(handed[0]!)).toBe(false);
    a.closed();
    expect(await settles(handed[0]!)).toBe(false);
    a.add(second.promise);
    first.resolve();
    expect(await settles(handed[0]!)).toBe(false);
    second.resolve();
    expect(await settles(handed[0]!)).toBe(true);
    // after it settled, new work goes to waitUntil on its own
    a.add(Promise.resolve());
    expect(handed).toHaveLength(2);
  });

  it("a failing piece of work does not keep the function waiting or reject waitUntil's promise", async () => {
    const handed: Promise<unknown>[] = [];
    const a = afterResponse((p) => handed.push(p));
    a.add(Promise.reject(new Error("send failed")));
    a.closed();
    expect(await settles(handed[0]!)).toBe(true);
  });
});

describe("the app's inline sending under waitUntil", () => {
  function fakeSender() {
    const kicks: ReturnType<typeof deferred>[] = [];
    const nudges: ReturnType<typeof deferred>[] = [];
    return {
      kicks,
      nudges,
      kick: () => {
        const d = deferred();
        kicks.push(d);
        return d.promise;
      },
      nudge: () => {
        const d = deferred();
        nudges.push(d);
        return d.promise;
      },
    };
  }

  it("on Vercel: the request hands one promise to waitUntil that settles after the nudge is done", async () => {
    const handed: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => handed.push(p) });
    const sender = fakeSender();
    const app = createApp({ config: testConfig(), pool: await brokenPool(), logger: silentLogger(), sender });
    await request(app).get("/api/contact/ticket").expect(200);
    expect(handed).toHaveLength(1);
    await new Promise((r) => setImmediate(r));
    expect(sender.nudges).toHaveLength(1);
    expect(await settles(handed[0]!)).toBe(false);
    sender.nudges[0]!.resolve();
    expect(await settles(handed[0]!)).toBe(true);
  });

  it("on Vercel: POST /api/contact keeps the function alive for the send (kick) and the nudge", async () => {
    const handed: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => handed.push(p) });
    const sender = fakeSender();
    const clock = testClock();
    // no database needed to see the kick: a fake client answers every statement of the store transaction
    const pool = { connect: () => Promise.resolve({ query: () => Promise.resolve({ rows: [{ id: "00000000-0000-4000-8000-000000000001" }] }), release: () => {} }) };
    const app = createApp({ config: testConfig(), pool: pool as never, logger: silentLogger(), now: clock.now, sender });
    await request(app)
      .post("/api/contact")
      .send({ name: "Ada Lovelace", email: "ada@example.com", message: "Hello, I would like to talk about a role.", ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000) })
      .expect(202);
    await new Promise((r) => setImmediate(r));
    expect(sender.kicks).toHaveLength(1);
    expect(sender.nudges).toHaveLength(1);
    expect(handed).toHaveLength(1);
    sender.nudges[0]!.resolve();
    expect(await settles(handed[0]!)).toBe(false); // the mail is still going
    sender.kicks[0]!.resolve();
    expect(await settles(handed[0]!)).toBe(true);
  });

  it("off Vercel: the same requests run the kick and the nudge with nothing to hand over", async () => {
    const sender = fakeSender();
    const app = createApp({ config: testConfig(), pool: await brokenPool(), logger: silentLogger(), sender });
    await request(app).get("/api/contact/ticket").expect(200);
    await new Promise((r) => setImmediate(r));
    expect(sender.nudges).toHaveLength(1);
    sender.nudges[0]!.resolve();
  });

  it("the health check is never nudged, and without a sender nothing is handed to waitUntil", async () => {
    const handed: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => handed.push(p) });
    const sender = fakeSender();
    const pool = await brokenPool();
    const app = createApp({ config: testConfig(), pool, logger: silentLogger(), sender });
    await request(app).get("/api/health").expect(200);
    await new Promise((r) => setImmediate(r));
    expect(sender.nudges).toHaveLength(0);
    expect(await settles(handed[0]!)).toBe(true);
    const bare = createApp({ config: testConfig(), pool, logger: silentLogger() });
    await request(bare).get("/api/contact/ticket").expect(200);
    expect(handed).toHaveLength(1);
  });
});
