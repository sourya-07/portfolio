-- 003: small worker bookkeeping that must survive restarts and be shared by every worker process.
-- One row per job, holding when it last ran. The daily retention sweep (PLAN.md 5.2 step 10) uses
-- key 'retention': it runs only when its row is missing or more than 24 hours old.

create table worker_state (
  key text primary key,
  last_run_at timestamptz not null
);
