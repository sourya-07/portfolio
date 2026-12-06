import { describe, expect, it } from "vitest";
import { useTestDatabase } from "../test/helpers.ts";
import { migrate, readMigrations } from "./migrate.ts";

const db = useTestDatabase();

describe("migrations", () => {
  it("are numbered files read in order", () => {
    const files = readMigrations();
    expect(files.map((f) => f.name)).toEqual(["001_init.sql", "002_outbox_dead_at.sql", "003_worker_state.sql", "004_drop_user_agent.sql", "005_site_counter.sql", "006_rate_limits.sql"]);
  });

  it("are recorded once and a second run applies nothing", async () => {
    expect(await migrate(db())).toEqual([]);
    const { rows } = await db().query<{ version: string }>("select version from schema_migrations order by version");
    expect(rows.map((r) => r.version)).toEqual(["001", "002", "003", "004", "005", "006"]);
  });

  it("create the two tables of section 5.2 with their indexes", async () => {
    const { rows: cols } = await db().query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
        where table_schema = 'public' and table_name in ('contact_messages', 'email_outbox')
        order by table_name, ordinal_position`,
    );
    const by = (t: string) => cols.filter((c) => c.table_name === t).map((c) => c.column_name);
    expect(by("contact_messages")).toEqual([
      "id", "name", "email", "company", "message", "ip_hmac", "status_token_hash", "status_token_expires_at", "created_at",
    ]);
    expect(by("email_outbox")).toEqual([
      "id", "message_id", "kind", "status", "attempts", "next_attempt_at", "locked_at", "sent_at", "provider_message_id", "last_error_code", "created_at", "dead_at",
    ]);
    const { rows: idx } = await db().query<{ indexdef: string }>(
      "select indexdef from pg_indexes where schemaname = 'public' and tablename in ('contact_messages', 'email_outbox')",
    );
    const defs = idx.map((i) => i.indexdef).join("\n");
    expect(defs).toContain("(status, next_attempt_at)");
    expect(defs).toContain("(kind, sent_at)");
    expect(defs).toContain("contact_messages USING btree (created_at)");
    expect(defs).toContain("(message_id, kind)");
  });

  it("enforce kind, status and dead_at rules in the database", async () => {
    const { rows } = await db().query<{ id: string }>(
      `insert into contact_messages (name, email, message, ip_hmac, status_token_hash, status_token_expires_at)
       values ('n', 'e@example.com', 'message text', 'h', 'x', now()) returning id`,
    );
    const id = rows[0]!.id;
    await expect(db().query("insert into email_outbox (message_id, kind) values ($1, 'other')", [id])).rejects.toThrow();
    await db().query("insert into email_outbox (message_id, kind) values ($1, 'owner_notify')", [id]);
    await expect(db().query("insert into email_outbox (message_id, kind) values ($1, 'owner_notify')", [id])).rejects.toThrow();
    await expect(db().query("update email_outbox set status = 'dead' where message_id = $1", [id])).rejects.toThrow();
    await db().query("update email_outbox set status = 'dead', dead_at = now() where message_id = $1", [id]);
    await expect(db().query("update email_outbox set status = 'pending' where message_id = $1", [id])).rejects.toThrow();
    await db().query("delete from contact_messages where id = $1", [id]);
    const { rows: left } = await db().query("select 1 from email_outbox");
    expect(left).toHaveLength(0);
  });

  it("create the visitor counter tables: ip_hmac is the only per-visitor value, and site_counts holds one row", async () => {
    const { rows: cols } = await db().query<{ table_name: string; column_name: string }>(
      `select table_name, column_name from information_schema.columns
        where table_schema = 'public' and table_name in ('site_visitors', 'site_likes', 'site_counts')
        order by table_name, ordinal_position`,
    );
    const by = (t: string) => cols.filter((c) => c.table_name === t).map((c) => c.column_name);
    expect(by("site_visitors")).toEqual(["ip_hmac", "first_seen"]);
    expect(by("site_likes")).toEqual(["ip_hmac", "liked_at"]);
    expect(by("site_counts")).toEqual(["id", "folded_visitors", "folded_likes"]);
    const { rows } = await db().query("select * from site_counts");
    expect(rows).toEqual([{ id: true, folded_visitors: 0, folded_likes: 0 }]);
    await expect(db().query("insert into site_counts (id) values (false)")).rejects.toThrow();
    await expect(db().query("insert into site_counts (id) values (true)")).rejects.toThrow();
  });

  it("006 adds rate_limits: one row per bucket and caller (an HMAC), hits never negative", async () => {
    const { rows: cols } = await db().query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'rate_limits' order by ordinal_position",
    );
    expect(cols.map((c) => c.column_name)).toEqual(["bucket", "ip_hmac", "hits", "reset_at"]);
    await db().query("insert into rate_limits values ('b', 'h', 1, now())");
    await expect(db().query("insert into rate_limits values ('b', 'h', 1, now())")).rejects.toThrow();
    await expect(db().query("insert into rate_limits values ('b', 'g', -1, now())")).rejects.toThrow();
  });

  it("stop when an applied file has changed", async () => {
    const pool = db();
    const { rows } = await pool.query<{ checksum: string }>("select checksum from schema_migrations where version = '001'");
    await pool.query("update schema_migrations set checksum = 'changed' where version = '001'");
    try {
      await expect(migrate(pool)).rejects.toThrow(/changed after it was applied/);
    } finally {
      await pool.query("update schema_migrations set checksum = $1 where version = '001'", [rows[0]!.checksum]);
    }
  });
});
