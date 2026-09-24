// MAIL_TRANSPORT=resend with a mocked fetch: the request (URL, key in the header only, the same message
// content as the other transports), the error classes (403/422 permanent, 401 config, 429/5xx retryable) and
// the end of the line through sendClaimed against portfolio_test. Nothing here reaches the network.
import { afterEach, describe, expect, it, vi } from "vitest";
import { setSendingPaused } from "../health-state.ts";
import { captureLogger, testConfig, useTestDatabase } from "../test/helpers.ts";
import { insertMessage, outboxRow, VISITOR } from "../test/outbox.ts";
import { claimNext } from "../worker/claim.ts";
import { classifySendError } from "../worker/errors.ts";
import { OWNER_BACKOFF_SECONDS, sendClaimed } from "../worker/send.ts";
import { buildMail, OWNER_NOTIFY_SUBJECT, VISITOR_ACK_SUBJECT, VISITOR_ACK_TEXT } from "./messages.ts";
import { createResendMailer, resendPayload, ResendSendError } from "./resend.ts";
import { createMailer } from "./transport.ts";

const db = useTestDatabase();
const KEY = "re_test_key_do_not_log_0123456789";
const RESEND = { apiKey: KEY, apiUrl: "https://api.resend.test" };
const MAIL = testConfig({ MAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY }).mail;

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type FetchArgs = [string, RequestInit];
function mockFetch(answer: (url: string, init: RequestInit) => Promise<Response> | Response) {
  return vi.fn((url: string | URL | Request, init?: RequestInit) => Promise.resolve(answer(url as string, init ?? {})));
}

afterEach(() => {
  setSendingPaused(false);
});

describe("resend transport: the request", () => {
  it("POSTs the same owner_notify content to /emails with the key in the Authorization header only", async () => {
    const fetch = mockFetch(() => json(200, { id: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" }));
    const mailer = createResendMailer(RESEND, { fetch });
    const mail = buildMail("owner_notify", MAIL, VISITOR);
    expect(await mailer.send(mail, "outbox-1")).toEqual({ messageId: "4ef9a417-02e9-4d39-ad75-9611e0fcc33c" });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as FetchArgs;
    expect(url).toBe("https://api.resend.test/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const raw = init.body as string;
    const body = JSON.parse(raw) as Record<string, unknown>;
    expect(body).toEqual({
      from: MAIL.from,
      to: [MAIL.ownerEmail],
      subject: OWNER_NOTIFY_SUBJECT,
      text: mail.text,
      reply_to: VISITOR.email,
    });
    expect(raw).not.toContain(KEY);
    // The visitor's words are only in the text body, never in a header-like field.
    for (const field of ["from", "to", "subject", "reply_to"]) expect(JSON.stringify(body[field])).not.toContain(VISITOR.name);
  });

  it("visitor_ack goes to the visitor's address, with no reply_to", () => {
    const body = resendPayload(buildMail("visitor_ack", MAIL, VISITOR));
    expect(body).toEqual({ from: MAIL.from, to: [VISITOR.email], subject: VISITOR_ACK_SUBJECT, text: VISITOR_ACK_TEXT });
  });

  it("createMailer picks the resend transport from config", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(200, { id: "abc" }));
    try {
      const mailer = createMailer({ ...MAIL, resend: RESEND });
      expect(await mailer.send(buildMail("owner_notify", MAIL, VISITOR), "o1")).toEqual({ messageId: "abc" });
      expect(spy.mock.calls[0]![0]).toBe("https://api.resend.test/emails");
    } finally {
      spy.mockRestore();
    }
  });

  it("errors carry codes only: never the key, the response message or an address", async () => {
    const fetch = mockFetch(() => json(422, { statusCode: 422, name: "validation_error", message: `Invalid \`to\` field: ${VISITOR.email}` }));
    const err = await createResendMailer(RESEND, { fetch })
      .send(buildMail("owner_notify", MAIL, VISITOR), "o1")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ResendSendError);
    expect(err).toMatchObject({ code: "HTTP", httpStatus: 422, resendName: "VALIDATION_ERROR" });
    const text = `${String((err as Error).message)} ${JSON.stringify(err)}`;
    expect(text).not.toContain(KEY);
    expect(text).not.toContain(VISITOR.email);
  });

  it("a network failure keeps the system code; a hang ends at the timeout", async () => {
    const refused = mockFetch(() => Promise.reject(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } })));
    await expect(createResendMailer(RESEND, { fetch: refused }).send(buildMail("owner_notify", MAIL, VISITOR), "o1")).rejects.toMatchObject({
      code: "NETWORK",
      originalCode: "ECONNREFUSED",
    });
    const hang = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("timed out", "TimeoutError")))),
    );
    await expect(createResendMailer(RESEND, { fetch: hang, timeoutMs: 50 }).send(buildMail("owner_notify", MAIL, VISITOR), "o1")).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });

  it("a 2xx with an odd body still counts as sent (never sent twice)", async () => {
    const fetch = mockFetch(() => new Response("not json", { status: 200 }));
    expect(await createResendMailer(RESEND, { fetch }).send(buildMail("owner_notify", MAIL, VISITOR), "o1")).toEqual({ messageId: "resend-200" });
  });

  it("a 2xx whose body stalls past the deadline still counts as sent; an error keeps its status", async () => {
    const stalled = (status: number) =>
      vi.fn((_url: string | URL | Request, init?: RequestInit) =>
        Promise.resolve({
          status,
          ok: status < 300,
          json: () => new Promise((_res, rej) => init?.signal?.addEventListener("abort", () => rej(new DOMException("timed out", "TimeoutError")))),
        } as unknown as Response),
      );
    const ok = createResendMailer(RESEND, { fetch: stalled(200), timeoutMs: 50 });
    expect(await ok.send(buildMail("owner_notify", MAIL, VISITOR), "o1")).toEqual({ messageId: "resend-200" });
    const bad = createResendMailer(RESEND, { fetch: stalled(503), timeoutMs: 50 });
    await expect(bad.send(buildMail("owner_notify", MAIL, VISITOR), "o1")).rejects.toMatchObject({ code: "HTTP", httpStatus: 503 });
  });
});

describe("resend transport: failure classes", () => {
  const http = (httpStatus: number, resendName?: string) => new ResendSendError({ code: "HTTP", httpStatus, ...(resendName ? { resendName } : {}) });

  it("403 and 422 (and 400) are permanent: no endless retry", () => {
    expect(classifySendError(http(403, "VALIDATION_ERROR"), "owner_notify")).toEqual({
      class: "permanent",
      code: "permanent:RESEND:HTTP:403:VALIDATION_ERROR",
      beforeData: true,
    });
    expect(classifySendError(http(422), "visitor_ack").class).toBe("permanent");
    expect(classifySendError(http(400), "owner_notify").class).toBe("permanent");
  });

  it("a 403 about the key or account pauses (config); a 403 about this mail stays permanent", () => {
    for (const name of ["INVALID_API_KEY", "RESTRICTED_API_KEY", "SUSPENDED_API_KEY"]) {
      expect(classifySendError(http(403, name), "owner_notify").class, name).toBe("config");
    }
    expect(classifySendError(http(403, "VALIDATION_ERROR"), "owner_notify").class).toBe("permanent");
    expect(classifySendError(http(403), "owner_notify").class).toBe("permanent");
  });

  it("401 (no or a wrong key) and 404 (a wrong RESEND_API_URL) pause sending as configuration errors", () => {
    expect(classifySendError(http(401, "MISSING_API_KEY"), "owner_notify")).toMatchObject({ class: "config", code: "config:RESEND:HTTP:401:MISSING_API_KEY" });
    expect(classifySendError(http(404), "owner_notify").class).toBe("config");
  });

  it("429 is retryable before the body; 5xx, 409 and a timeout are retryable with an unknown result", () => {
    expect(classifySendError(http(429, "RATE_LIMIT_EXCEEDED"), "visitor_ack")).toMatchObject({ class: "temporary", beforeData: true });
    expect(classifySendError(http(500), "owner_notify")).toMatchObject({ class: "temporary", beforeData: false });
    expect(classifySendError(http(503), "owner_notify")).toMatchObject({ class: "temporary", beforeData: false });
    expect(classifySendError(http(409), "owner_notify")).toMatchObject({ class: "temporary", beforeData: false });
    expect(classifySendError(new ResendSendError({ code: "TIMEOUT" }), "owner_notify")).toMatchObject({ class: "temporary", beforeData: false });
  });

  it("a refused connection is before the body; a dropped one is not", () => {
    expect(classifySendError(new ResendSendError({ code: "NETWORK", originalCode: "ECONNREFUSED" }), "visitor_ack")).toMatchObject({
      class: "temporary",
      beforeData: true,
    });
    expect(classifySendError(new ResendSendError({ code: "NETWORK", originalCode: "ECONNRESET" }), "visitor_ack")).toMatchObject({
      class: "temporary",
      beforeData: false,
    });
  });
});

describe("resend transport through the outbox (portfolio_test)", () => {
  async function sendOnce(status: number, body: unknown) {
    const { outbox } = await insertMessage(db());
    const id = outbox.owner_notify!;
    const fetch = mockFetch(() => json(status, body));
    const { logger, text } = captureLogger();
    const row = await claimNext(db());
    const outcome = await sendClaimed({ pool: db(), mailer: createResendMailer(RESEND, { fetch }), mail: MAIL, logger }, row!);
    return { id, outcome, text: text(), row: await outboxRow(db(), id) };
  }

  it("200: sent, with Resend's id kept", async () => {
    const r = await sendOnce(200, { id: "resend-id-1" });
    expect(r.outcome.result).toBe("sent");
    expect(r.row).toMatchObject({ status: "sent", provider_message_id: "resend-id-1" });
  });

  it("403 (e.g. an unverified domain): dead at once, the message stays saved; the log has no key or address", async () => {
    const r = await sendOnce(403, { statusCode: 403, name: "validation_error", message: `You can only send testing emails to your own email address (${VISITOR.email})` });
    expect(r.outcome.result).toBe("dead");
    expect(r.row).toMatchObject({ status: "dead", last_error_code: "permanent:RESEND:HTTP:403:VALIDATION_ERROR" });
    expect(r.text).not.toContain(KEY);
    expect(r.text).not.toContain(VISITOR.email);
  });

  it("429: back to pending after the first backoff step", async () => {
    const r = await sendOnce(429, { statusCode: 429, name: "rate_limit_exceeded", message: "Too many requests" });
    expect(r.outcome).toMatchObject({ result: "retry", delaySeconds: OWNER_BACKOFF_SECONDS[0] });
    expect(r.row).toMatchObject({ status: "pending", attempts: 1, last_error_code: "temporary:RESEND:HTTP:429:RATE_LIMIT_EXCEEDED" });
  });

  it("401: sending pauses, the attempt is refunded", async () => {
    const r = await sendOnce(401, { statusCode: 401, name: "missing_api_key", message: "Missing API key" });
    expect(r.outcome.result).toBe("paused");
    expect(r.row).toMatchObject({ status: "pending", attempts: 0 });
    expect(r.text).toMatch(/SENDING PAUSED/);
    expect(r.text).not.toContain(KEY);
  });
});
