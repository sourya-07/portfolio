// Migration runner: applies apps/api/migrations/NNN_name.sql in order, each in its own transaction,
// and records it in schema_migrations. Running it again applies nothing. A file that changed after it
// was applied stops the run (its checksum no longer matches).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type pg from "pg";

/** apps/api/migrations, found from this file (src/db/ or dist/db/). */
export const migrationsDir = fileURLToPath(new URL("../../migrations", import.meta.url));

const FILE = /^(\d{3})_[a-z0-9_]+\.sql$/;
/** Any fixed number; only this runner takes this advisory lock, so two runs never interleave. */
const LOCK_KEY = 718_105_001;

export type MigrationFile = { version: string; name: string; sql: string; checksum: string };

export function readMigrations(dir = migrationsDir): MigrationFile[] {
  const files = readdirSync(dir).filter((f) => FILE.test(f)).sort();
  const seen = new Set<string>();
  return files.map((name) => {
    const version = FILE.exec(name)![1]!;
    if (seen.has(version)) throw new Error(`Two migrations share the number ${version}`);
    seen.add(version);
    const sql = readFileSync(join(dir, name), "utf8");
    return { version, name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
  });
}

/** Apply pending migrations. Returns the names applied in this run. */
export async function migrate(pool: pg.Pool, dir = migrationsDir): Promise<string[]> {
  const migrations = readMigrations(dir);
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_KEY]);
    try {
      await client.query(`create table if not exists schema_migrations (
        version text primary key,
        name text not null,
        checksum text not null,
        applied_at timestamptz not null default now()
      )`);
      const { rows } = await client.query<{ version: string; checksum: string }>("select version, checksum from schema_migrations");
      const done = new Map(rows.map((r) => [r.version, r.checksum]));
      for (const m of migrations) {
        const prior = done.get(m.version);
        if (prior !== undefined) {
          if (prior !== m.checksum) throw new Error(`Migration ${m.name} changed after it was applied`);
          continue;
        }
        await client.query("begin");
        try {
          await client.query(m.sql);
          await client.query("insert into schema_migrations (version, name, checksum) values ($1, $2, $3)", [m.version, m.name, m.checksum]);
          await client.query("commit");
        } catch (err) {
          await client.query("rollback").catch(() => undefined);
          throw err;
        }
        applied.push(m.name);
      }
    } finally {
      await client.query("select pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    }
  } finally {
    client.release();
  }
  return applied;
}
