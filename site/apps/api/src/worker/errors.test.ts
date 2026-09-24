// Failure classes. The first block runs real Nodemailer 10 SMTP sends against a tiny SMTP server on
// 127.0.0.1 (nothing leaves the machine) so the classifier is checked on the error objects
// Nodemailer really produces. The second block covers cases a local server cannot produce.
import { once } from "node:events";
import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import type { MailConfig } from "../config.ts";
import { createSmtpMailer, SMTP_TIMEOUTS, smtpTransportOptions } from "../mail/transport.ts";
import { FAIL, smtpError } from "../test/mail.ts";
import { classifySendError } from "./errors.ts";
import { decide, OWNER_BACKOFF_SECONDS, OWNER_MAX_ATTEMPTS, VISITOR_ACK_MAX_ATTEMPTS } from "./send.ts";

type FailAt = "dataCmd451" | "none" | "auth" | "rcpt550" | "rcpt451" | "data451" | "data554" | "dataHang" | "greetingHang" | "mailFrom553";

/** A minimal SMTP server: greeting, EHLO with AUTH PLAIN, MAIL, RCPT, DATA, QUIT; fails where told. */
async function fakeSmtp(failAt: FailAt): Promise<{ port: number; close: () => Promise<void> }> {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => undefined);
    let inData = false;
    let buffer = "";
    const reply = (line: string) => socket.write(`${line}\r\n`);
    if (failAt !== "greetingHang") reply("220 localhost ESMTP test");
    socket.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        if (inData) {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end === -1) return;
          buffer = buffer.slice(end + 5);
          inData = false;
          if (failAt === "dataHang") continue;
          reply(failAt === "data451" ? "451 4.3.0 try again later" : failAt === "data554" ? "554 5.6.0 message refused" : "250 2.0.0 queued as TEST1");
          continue;
        }
        const nl = buffer.indexOf("\r\n");
        if (nl === -1) return;
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 2);
        const verb = line.toUpperCase();
        if (verb.startsWith("EHLO")) reply("250-localhost\r\n250 AUTH PLAIN");
        else if (verb.startsWith("AUTH")) reply(failAt === "auth" ? "535 5.7.8 authentication failed" : "235 2.7.0 ok");
        else if (verb.startsWith("MAIL FROM")) reply(failAt === "mailFrom553" ? "553 5.7.1 sender not allowed" : "250 ok");
        else if (verb.startsWith("RCPT TO"))
          reply(failAt === "rcpt550" ? "550 5.1.1 no such user here" : failAt === "rcpt451" ? "451 4.7.1 greylisted" : "250 ok");
        else if (verb === "DATA" && failAt === "dataCmd451") reply("451 4.3.0 not now");
        else if (verb === "DATA") {
          inData = true;
          reply("354 go ahead");
        } else if (verb === "QUIT") {
          reply("221 bye");
          socket.end();
        } else if (verb === "RSET") reply("250 ok");
        else reply("502 not implemented");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = (server.address() as net.AddressInfo).port;
  return {
    port,
    close: async () => {
      for (const s of sockets) s.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

const MAIL: OutgoingMailConfig = { from: "Portfolio <no-reply@localhost>", ownerEmail: "owner@example.com" };
type OutgoingMailConfig = Pick<MailConfig, "from" | "ownerEmail">;
const MESSAGE = { from: MAIL.from, to: "visitor@example.com", subject: "s", text: "t" };

function smtpConfig(port: number): MailConfig {
  return { transport: "smtp", outDir: "unused", ...MAIL, smtp: { host: "127.0.0.1", port, secure: false, user: "u", pass: "p" } };
}

describe("real Nodemailer SMTP errors from a local test server", () => {
  let closeServer: (() => Promise<void>) | undefined;
  afterEach(async () => {
    await closeServer?.();
    closeServer = undefined;
  });

  // As in production (greeting 15 s, socket 30 s), the greeting wait is shorter than the socket
  // inactivity timeout; otherwise a silent server is reported as SOCKET_TIMEOUT, not GREETING_TIMEOUT.
  async function sendVia(failAt: FailAt): Promise<unknown> {
    const server = await fakeSmtp(failAt);
    closeServer = server.close;
    const mailer = createSmtpMailer(smtpConfig(server.port), { greetingTimeout: 300, socketTimeout: 600, requireTLS: false });
    try {
      return await mailer.send(MESSAGE, "id");
    } catch (err) {
      return err;
    } finally {
      mailer.close();
    }
  }

  it("without STARTTLS on a non-465 port the default options refuse to send (ETLS, a configuration error)", async () => {
    const server = await fakeSmtp("none");
    closeServer = server.close;
    const mailer = createSmtpMailer(smtpConfig(server.port));
    const err = await mailer.send(MESSAGE, "id").catch((e: unknown) => e);
    mailer.close();
    expect(classifySendError(err, "owner_notify").class).toBe("config");
  });

  it("a working server: the send resolves with the Message-ID", async () => {
    const result = (await sendVia("none")) as { messageId: string };
    expect(result.messageId).toMatch(/^<.+@localhost>$/);
  });

  it.each([
    ["auth", "owner_notify", "config", true, "config:EAUTH:535"],
    ["mailFrom553", "owner_notify", "config", true, "config:EENVELOPE:553"],
    ["rcpt550", "visitor_ack", "permanent", true, "permanent:EENVELOPE:550"],
    ["rcpt451", "visitor_ack", "temporary", true, "temporary:EENVELOPE:451"],
    ["greetingHang", "visitor_ack", "temporary", true, "temporary:ETIMEDOUT:GREETING_TIMEOUT"],
    ["dataCmd451", "visitor_ack", "temporary", true, "temporary:EENVELOPE:451"],
    ["data451", "visitor_ack", "temporary", false, "temporary:EMESSAGE:451"],
    ["data554", "owner_notify", "permanent", false, "permanent:EMESSAGE:554"],
    ["dataHang", "visitor_ack", "temporary", false, "temporary:ETIMEDOUT:SOCKET_TIMEOUT"],
  ] as const)("%s → %s: %s, beforeData %s", async (failAt, kind, cls, beforeData, code) => {
    const err = await sendVia(failAt);
    expect(err).toBeInstanceOf(Error);
    const failure = classifySendError(err, kind);
    expect(failure).toEqual({ class: cls, beforeData, code });
  });

  it("connection refused is temporary and before DATA", async () => {
    const server = await fakeSmtp("none");
    const port = server.port;
    await server.close();
    const mailer = createSmtpMailer(smtpConfig(port), { requireTLS: false });
    const err = await mailer.send(MESSAGE, "id").catch((e: unknown) => e);
    mailer.close();
    expect(classifySendError(err, "visitor_ack")).toEqual({ class: "temporary", beforeData: true, code: "temporary:ESOCKET:ECONNREFUSED" });
  });

  it("the stored code never carries the address or server text the error message holds", async () => {
    const err = (await sendVia("rcpt550")) as Error & { rejected?: string[] };
    expect(err.rejected).toEqual(["visitor@example.com"]);
    const { code } = classifySendError(err, "visitor_ack");
    expect(code).not.toMatch(/@|example|user/);
  });
});

describe("SMTP transport options", () => {
  it("connection, greeting, DNS and socket timeouts are all 30 s or less, and file/URL content is off", () => {
    const opts = smtpTransportOptions(smtpConfig(587));
    for (const key of ["connectionTimeout", "greetingTimeout", "socketTimeout", "dnsTimeout"] as const) {
      expect(opts[key]).toBe(SMTP_TIMEOUTS[key]);
      expect(opts[key]).toBeLessThanOrEqual(30_000);
    }
    expect(opts).toMatchObject({ host: "127.0.0.1", port: 587, secure: false, requireTLS: true, auth: { user: "u", pass: "p" }, disableFileAccess: true, disableUrlAccess: true, maxRecipients: 1, logger: false });
  });
});

describe("classification of errors a local server cannot produce", () => {
  it.each([
    ["host not found (DNS)", FAIL.hostNotFound(), "config", true],
    ["DNS lookup timing out", smtpError({ code: "EDNS", command: "CONN", originalCode: "ETIMEOUT" }), "temporary", true],
    ["missing credentials", smtpError({ code: "ENOAUTH", command: "API" }), "config", false],
    ["invalid config", smtpError({ code: "ECONFIG" }), "config", false],
    ["TLS handshake failure", smtpError({ code: "ETLS", command: "CONN" }), "config", false],
    ["connect timeout", FAIL.connectTimeout(), "temporary", true],
    ["connection dropped mid-session", FAIL.dataDropped(), "temporary", false],
    ["socket reset mid-session", smtpError({ code: "ESOCKET", command: "CONN", originalCode: "ECONNRESET" }), "temporary", false],
    ["host unreachable (may hit an open connection)", smtpError({ code: "ESOCKET", command: "CONN", originalCode: "EHOSTUNREACH" }), "temporary", false],
    ["network unreachable (may hit an open connection)", smtpError({ code: "ESOCKET", command: "CONN", originalCode: "ENETUNREACH" }), "temporary", false],
    ["554 at the greeting (client host blocked)", smtpError({ code: "ECONNECTION", command: "CONN", responseCode: 554, permanent: true }), "config", false],
    ["550 answer to EHLO", smtpError({ code: "ECONNECTION", command: "EHLO", responseCode: 550, permanent: true }), "config", true],
    ["421 at the greeting stays temporary", smtpError({ code: "ECONNECTION", command: "CONN", responseCode: 421, permanent: false }), "temporary", false],
    ["send deadline (abort)", smtpError({ code: "EABORT" }), "temporary", false],
    ["503 bad sequence", smtpError({ code: "EENVELOPE", command: "RCPT TO", responseCode: 503, permanent: false }), "temporary", true],
    ["no code at all", new Error("weird"), "temporary", false],
    ["not an error", "boom", "temporary", false],
  ] as const)("%s → %s (beforeData %s)", (_label, err, cls, beforeData) => {
    const failure = classifySendError(err, "owner_notify");
    expect(failure.class).toBe(cls);
    expect(failure.beforeData).toBe(beforeData);
  });

  it("Nodemailer's own envelope check: config for owner_notify (our addresses), permanent for visitor_ack", () => {
    const err = smtpError({ code: "EENVELOPE", command: "API" }, 'Invalid recipient "x@y"');
    expect(classifySendError(err, "owner_notify").class).toBe("config");
    expect(classifySendError(err, "visitor_ack").class).toBe("permanent");
  });

  it("a code that is not a plain identifier is stored as UNKNOWN", () => {
    expect(classifySendError(smtpError({ code: "evil ada@example.com" }), "owner_notify").code).toBe("temporary:UNKNOWN");
  });
});

describe("decide: what happens to the row", () => {
  const temp = { class: "temporary", code: "t", beforeData: true } as const;
  const tempAfterData = { ...temp, beforeData: false } as const;

  it("owner_notify: 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h, then dead", () => {
    const delays = [];
    for (let attempts = 1; attempts < OWNER_MAX_ATTEMPTS; attempts++) {
      const d = decide({ kind: "owner_notify", attempts }, temp);
      expect(d.to).toBe("pending");
      if (d.to === "pending") delays.push(d.delaySeconds);
    }
    expect(delays).toEqual([...OWNER_BACKOFF_SECONDS]);
    expect(decide({ kind: "owner_notify", attempts: OWNER_MAX_ATTEMPTS }, temp)).toEqual({ to: "dead" });
    // A failure after DATA does not matter for owner_notify: a duplicate note to the owner is harmless.
    expect(decide({ kind: "owner_notify", attempts: 1 }, tempAfterData).to).toBe("pending");
  });

  it("visitor_ack: before DATA up to three attempts; after DATA never again", () => {
    expect(decide({ kind: "visitor_ack", attempts: 1 }, temp)).toEqual({ to: "pending", delaySeconds: 60, refund: false });
    expect(decide({ kind: "visitor_ack", attempts: 2 }, temp)).toEqual({ to: "pending", delaySeconds: 300, refund: false });
    expect(decide({ kind: "visitor_ack", attempts: VISITOR_ACK_MAX_ATTEMPTS }, temp)).toEqual({ to: "dead" });
    expect(decide({ kind: "visitor_ack", attempts: 1 }, tempAfterData)).toEqual({ to: "dead" });
  });

  it("config: back to pending in 5 minutes without using the attempt; permanent: dead", () => {
    expect(decide({ kind: "owner_notify", attempts: 1 }, { ...temp, class: "config" })).toEqual({ to: "pending", delaySeconds: 300, refund: true });
    expect(decide({ kind: "visitor_ack", attempts: 1 }, { ...temp, class: "permanent" })).toEqual({ to: "dead" });
  });
});
