-- 006: rate-limit counters shared by every server instance (RATE_LIMIT_STORE=postgres, the Vercel setup). On a
-- serverless host each instance has its own memory, so an in-memory counter would let a caller spread requests over
-- instances. One row per limiter (bucket) and caller; the caller is kept only as an HMAC of the address, the same
-- ip_hmac the contact form stores (never the address itself). Fixed window per caller: the window starts at the
-- caller's first request and resets at reset_at, like express-rate-limit's memory store.
--
-- Rows whose window is over are deleted by the daily retention sweep (worker/maintenance.ts).

create table rate_limits (
  bucket text not null,
  ip_hmac text not null,
  hits integer not null check (hits >= 0),
  reset_at timestamptz not null,
  primary key (bucket, ip_hmac)
);

-- The retention sweep: windows that are over.
create index rate_limits_reset_at_idx on rate_limits (reset_at);
