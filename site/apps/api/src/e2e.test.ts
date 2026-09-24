// End to end in one test: POST /api/contact → the worker (woken by NOTIFY) drains → exactly one mail
// file in a temporary MAIL_OUT_DIR (the real json transport) → the status endpoint says "sent".
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { OWNER_NOTIFY_SUBJECT } from "./mail/messages.ts";
import { createMailer } from "./mail/transport.ts";
import { issueTicket } from "./security.ts";
import { silentLogger, testClock, testConfig, testDatabaseUrl, TICKET_SECRET, useTestDatabase } from "./test/helpers.ts";
import { VISITOR, waitFor } from "./test/outbox.ts";
import { createWorker } from "./worker/loop.ts";

const db = useTestDatabase();

describe("end to end", () => {
  it("POST /api/contact → worker drains → exactly one mail file → status sent", async () => {
    const dir = await mkdtemp(join(tmpdir(), "portfolio-e2e-mail-"));
    const config = testConfig({ DATABASE_URL: testDatabaseUrl(), MAIL_TRANSPORT: "json", MAIL_OUT_DIR: dir });
    const mailer = createMailer(config.mail);
    const worker = createWorker({
      pool: db(),
      listenConnectionString: config.databaseUrl,
      mailer,
      mail: config.mail,
      logger: silentLogger(),
      visitorAck: config.visitorAck,
      caps: config.caps,
      retentionMonths: config.retentionMonths,
      tickMs: 600_000,
    });
    try {
      await worker.start();
      expect(worker.listening()).toBe(true);

      const clock = testClock();
      const app = createApp({ config, pool: db(), logger: silentLogger(), now: clock.now });
      const posted = await request(app)
        .post("/api/contact")
        .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000) })
        .expect(202);
      const { id, token } = posted.body as { id: string; token: string };

      let stage = "";
      await waitFor(
        async () => {
          const res = await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
          stage = (res.body as { stage: string }).stage;
          return stage === "sent";
        },
        5_000,
        "the status endpoint to say sent",
      );
      expect(stage).toBe("sent");

      await worker.stop();
      const files = await readdir(dir);
      expect(files).toHaveLength(1);
      const mail = JSON.parse(await readFile(join(dir, files[0]!), "utf8")) as { subject: string; to: { address: string }[]; text: string };
      expect(mail.subject).toBe(OWNER_NOTIFY_SUBJECT);
      expect(mail.to[0]!.address).toBe(config.mail.ownerEmail);
      expect(mail.text).toContain(VISITOR.message);
      // The acknowledgement switch is off by default: no visitor_ack row, so no second file.
      const { rows } = await db().query<{ kind: string; status: string }>("select kind, status from email_outbox where message_id = $1", [id]);
      expect(rows).toEqual([{ kind: "owner_notify", status: "sent" }]);
    } finally {
      await worker.stop();
      mailer.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
});
