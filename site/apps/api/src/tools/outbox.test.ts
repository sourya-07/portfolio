// outbox:list and outbox:requeue (PLAN.md section 5.2 step 8) against portfolio_test only: every run
// here passes TEST_DATABASE_URL as DATABASE_URL, never the dev URL.
import { describe, expect, it } from "vitest";
import { testDatabaseUrl, useTestDatabase } from "../test/helpers.ts";
import { insertMessage, outboxRow } from "../test/outbox.ts";
import { runOutboxList, runOutboxRequeue, type ToolIO } from "./outbox.ts";

const db = useTestDatabase();

/** Recognisable visitor data: none of it may ever appear in a tool's output. */
const SECRETLY = {
  name: "Zebulon Quixotic-Marsh",
  email: "zebulon.private@example.org",
  company: "Hidden Orchard Ltd",
  message: "PERSONAL-TEXT-7781: please keep this between us, my number is 555-0199.",
};

function io(env: Record<string, string | undefined> = { DATABASE_URL: testDatabaseUrl() }): ToolIO & { stdout: string[]; stderr: string[]; all: () => string } {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return { env, out: (l) => stdout.push(l), err: (l) => stderr.push(l), stdout, stderr, all: () => [...stdout, ...stderr].join("\n") };
}

/** Seed one row of every status with recognisable visitor data; returns the outbox ids by status. */
async function seed(): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  const statuses = [
    ["pending", "status = 'pending'"],
    ["sending", "status = 'sending', attempts = 1, locked_at = now()"],
    ["sent", "status = 'sent', attempts = 1, sent_at = now(), provider_message_id = '<x@localhost>'"],
    ["dead", "status = 'dead', attempts = 9, dead_at = now(), last_error_code = 'temporary:ETIMEDOUT:SOCKET_TIMEOUT'"],
    ["dead2", "status = 'dead', attempts = 1, dead_at = now() - interval '1 day', last_error_code = 'permanent:EENVELOPE:550'"],
    ["cancelled", "status = 'cancelled', last_error_code = 'sweep:ack_off'"],
  ] as const;
  for (const [label, set] of statuses) {
    const kind = label === "cancelled" || label === "dead2" ? "visitor_ack" : "owner_notify";
    const { outbox } = await insertMessage(db(), { message: SECRETLY, kinds: [kind] });
    const id = outbox[kind]!;
    await db().query(`update email_outbox set ${set} where id = $1`, [id]);
    ids[label] = id;
  }
  return ids;
}

describe("both tools", () => {
  it("refuse to run without DATABASE_URL, and touch nothing", async () => {
    for (const env of [{}, { DATABASE_URL: "" }, { DATABASE_URL: "   " }]) {
      const a = io(env);
      expect(await runOutboxList(a)).toBe(1);
      expect(a.stderr.join()).toContain("DATABASE_URL is not set");
      expect(a.stdout).toEqual([]);
      const b = io(env);
      expect(await runOutboxRequeue(["--all-dead"], b)).toBe(1);
      expect(b.stderr.join()).toContain("DATABASE_URL is not set");
    }
    expect(await runOutboxList(io({ DATABASE_URL: "mysql://x" }))).toBe(1);
  });

  it("print the database name only, never the URL or its password", async () => {
    const a = io();
    expect(await runOutboxList(a)).toBe(0);
    expect(a.stdout[0]).toBe("database: portfolio_test");
    const url = new URL(testDatabaseUrl());
    expect(a.all()).not.toContain(testDatabaseUrl());
    if (url.password) expect(a.all()).not.toContain(decodeURIComponent(url.password));
    expect(a.all()).not.toContain(url.host);
  });

  it("a database that cannot be reached gives a code, never the server's message", async () => {
    const a = io({ DATABASE_URL: "postgres://portfolio_app:secret-pw@127.0.0.1:1/portfolio_test" });
    expect(await runOutboxList(a)).toBe(1);
    expect(a.stderr.join()).toMatch(/^Could not connect to the database \(ECONNREFUSED\)\.$/);
    expect(a.all()).not.toContain("secret-pw");
  });
});

describe("outbox:list", () => {
  it("prints counts by status and kind and the dead rows' ids, with no @, no name and no message text", async () => {
    const ids = await seed();
    const a = io();
    expect(await runOutboxList(a)).toBe(0);
    const out = a.all();
    expect(out).not.toContain("@");
    for (const value of Object.values(SECRETLY)) expect(out).not.toContain(value);
    for (const fragment of ["Zebulon", "PERSONAL-TEXT", "555-0199", "Orchard", "zebulon"]) expect(out).not.toContain(fragment);

    const row = (status: string) => a.stdout.find((l) => l.startsWith(`${status} `))!.trim().split(/\s+/);
    expect(a.stdout[1]!.trim().split(/\s+/)).toEqual(["status", "owner_notify", "visitor_ack", "total"]);
    expect(row("pending")).toEqual(["pending", "1", "0", "1"]);
    expect(row("sending")).toEqual(["sending", "1", "0", "1"]);
    expect(row("sent")).toEqual(["sent", "1", "0", "1"]);
    expect(row("dead")).toEqual(["dead", "1", "1", "2"]);
    expect(row("cancelled")).toEqual(["cancelled", "0", "1", "1"]);

    expect(out).toContain("dead rows: 2");
    expect(out).toContain(ids.dead!);
    expect(out).toContain(ids.dead2!);
    expect(out).toContain("temporary:ETIMEDOUT:SOCKET_TIMEOUT");
    for (const label of ["pending", "sending", "sent", "cancelled"]) expect(out).not.toContain(ids[label]!);
    // Oldest death first.
    expect(out.indexOf(ids.dead2!)).toBeLessThan(out.indexOf(ids.dead!));
  });

  it("says so when nothing is dead", async () => {
    await insertMessage(db());
    const a = io();
    expect(await runOutboxList(a)).toBe(0);
    expect(a.stdout).toContain("dead rows: none");
  });
});

describe("outbox:requeue", () => {
  it("<id>: a dead row back to pending, attempts 0, due now, no error code and no dead time", async () => {
    const ids = await seed();
    const a = io();
    expect(await runOutboxRequeue([ids.dead!], a)).toBe(0);
    expect(a.stdout[0]).toBe("database: portfolio_test");
    expect(a.stdout).toContain(`  ${ids.dead}`);
    const row = await outboxRow(db(), ids.dead!);
    expect(row).toMatchObject({ status: "pending", attempts: 0, last_error_code: null, dead_at: null, locked_at: null });
    expect(Math.abs(row.due_in)).toBeLessThan(5);
    // The other dead row is untouched.
    expect(await outboxRow(db(), ids.dead2!)).toMatchObject({ status: "dead", attempts: 1 });
    expect(a.all()).not.toContain("@");
  });

  it("<id>: a cancelled row can be requeued too (upper-case ids are accepted)", async () => {
    const ids = await seed();
    expect(await runOutboxRequeue([ids.cancelled!.toUpperCase()], io())).toBe(0);
    expect(await outboxRow(db(), ids.cancelled!)).toMatchObject({ status: "pending", attempts: 0, last_error_code: null });
  });

  it("--all-dead: every dead owner_notify row, and nothing else; dead acks stay dead and are counted", async () => {
    const ids = await seed();
    const a = io();
    expect(await runOutboxRequeue(["--all-dead"], a)).toBe(0);
    expect(a.stdout).toContain("requeued 1 row (pending, attempts 0, due now)");
    expect(a.stdout).toContain(`  ${ids.dead}`);
    expect(a.stdout.some((l) => l.startsWith("left dead: 1 visitor_ack row "))).toBe(true);
    const row = await outboxRow(db(), ids.dead!);
    expect(row).toMatchObject({ status: "pending", attempts: 0, last_error_code: null, dead_at: null });
    expect(Math.abs(row.due_in)).toBeLessThan(5);
    // dead2 is a visitor_ack: its result is unknown, so it is never requeued in bulk.
    const ack = await outboxRow(db(), ids.dead2!);
    expect(ack).toMatchObject({ status: "dead", attempts: 1, last_error_code: "permanent:EENVELOPE:550" });
    expect(ack.dead_at).toBeInstanceOf(Date);
    expect(a.all()).not.toContain(ids.dead2!);
    expect((await outboxRow(db(), ids.sent!)).status).toBe("sent");
    expect((await outboxRow(db(), ids.sending!)).status).toBe("sending");
    expect((await outboxRow(db(), ids.cancelled!)).status).toBe("cancelled");
    // Running it again finds nothing.
    const b = io();
    expect(await runOutboxRequeue(["--all-dead"], b)).toBe(0);
    expect(b.stdout).toContain("requeued 0 rows (pending, attempts 0, due now)");
    expect(b.stdout.some((l) => l.startsWith("left dead: 1 visitor_ack row "))).toBe(true);
  });

  it("refuses a sent row (it would mail twice), a sending row, an unknown id, and bad arguments", async () => {
    const ids = await seed();
    const sent = io();
    expect(await runOutboxRequeue([ids.sent!], sent)).toBe(1);
    expect(sent.stderr.join()).toContain("already sent");
    expect((await outboxRow(db(), ids.sent!)).status).toBe("sent");

    const sending = io();
    expect(await runOutboxRequeue([ids.sending!], sending)).toBe(1);
    expect((await outboxRow(db(), ids.sending!)).status).toBe("sending");

    const unknown = io();
    expect(await runOutboxRequeue(["00000000-0000-4000-8000-000000000000"], unknown)).toBe(1);
    expect(unknown.stderr.join()).toContain("no outbox row has that id");

    for (const args of [[], ["not-an-id"], ["--all"], [ids.dead!, ids.dead2!]]) {
      const bad = io();
      expect(await runOutboxRequeue(args, bad)).toBe(2);
      expect(bad.stderr.join()).toContain("Usage");
      expect(bad.stdout).toEqual([]);
    }
    expect((await outboxRow(db(), ids.dead!)).status).toBe("dead");
  });
});
