// createPool's options for the serverless setup. No connection is opened (creating a pool never connects).
import { describe, expect, it } from "vitest";
import { createPool, isPoolerUrl } from "./pool.ts";

type Opts = { max: number; idleTimeoutMillis: number; connectionTimeoutMillis: number; statement_timeout?: number; query_timeout: number };
const opts = (p: ReturnType<typeof createPool>) => (p as unknown as { options: Opts }).options;

const DIRECT = "postgresql://app:pw@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
const POOLED = "postgresql://app:pw@ep-cool-name-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

describe("createPool", () => {
  it("knows Neon's pooled host by its -pooler suffix", () => {
    expect(isPoolerUrl(POOLED)).toBe(true);
    expect(isPoolerUrl(DIRECT)).toBe(false);
    expect(isPoolerUrl("postgres://u@localhost/portfolio_dev")).toBe(false);
    expect(isPoolerUrl("not a url")).toBe(false);
  });

  it("a direct host gets statement_timeout at connect; a pooled one does not (PgBouncer refuses it); both keep the client deadline", async () => {
    const direct = createPool(DIRECT);
    const pooled = createPool(POOLED);
    expect(opts(direct).statement_timeout).toBe(5_000);
    expect(opts(pooled).statement_timeout).toBeUndefined();
    expect(opts(pooled).query_timeout).toBe(7_000);
    await direct.end();
    await pooled.end();
  });

  it("size, connect timeout and idle timeout come from the caller (the Vercel defaults: 2 and 5 s)", async () => {
    const p = createPool(DIRECT, undefined, 2, { connectTimeoutMs: 4_000, idleTimeoutMs: 5_000 });
    expect(opts(p)).toMatchObject({ max: 2, connectionTimeoutMillis: 4_000, idleTimeoutMillis: 5_000 });
    const d = createPool(DIRECT);
    expect(opts(d)).toMatchObject({ max: 5, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 });
    await p.end();
    await d.end();
  });
});
