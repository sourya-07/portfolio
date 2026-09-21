-- 002: when an outbox row died. A dead row has no sent_at, and created_at / next_attempt_at do not
-- say when it died, so /api/health ("an owner_notify row died in the last 7 days") needs its own time.
-- The check keeps it honest: dead_at is set exactly when status is 'dead' (the worker sets it on the
-- way to 'dead'; requeue clears it with the status).

alter table email_outbox add column dead_at timestamptz;

-- Rows that were already dead before this column existed get the best time we have (their last lock,
-- else their last schedule, else creation), so the check below holds for every existing row.
update email_outbox set dead_at = coalesce(locked_at, next_attempt_at, created_at) where status = 'dead';

alter table email_outbox add constraint email_outbox_dead_at_matches_status
  check ((status = 'dead') = (dead_at is not null));

-- The health check: owner_notify rows that died recently.
create index email_outbox_dead_idx on email_outbox (kind, dead_at) where dead_at is not null;
