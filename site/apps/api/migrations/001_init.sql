-- 001: the contact message and its email outbox (PLAN.md section 5.2, exactly).

create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, company text,
  message text not null,
  ip_hmac text not null, user_agent text,
  status_token_hash text not null,
  status_token_expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table email_outbox (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references contact_messages(id) on delete cascade,
  kind text not null check (kind in ('owner_notify','visitor_ack')),
  status text not null default 'pending'
    check (status in ('pending','sending','sent','dead','cancelled')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz, sent_at timestamptz,
  provider_message_id text,
  last_error_code text,          -- an error class or code only, never an address
  created_at timestamptz not null default now(),
  unique (message_id, kind)
);

-- The worker's claim: pending rows whose time has come.
create index email_outbox_status_next_attempt_idx on email_outbox (status, next_attempt_at);
-- The daily caps: rows of one kind sent in the last 24 hours.
create index email_outbox_kind_sent_at_idx on email_outbox (kind, sent_at);
-- The retention sweep: messages older than 12 months.
create index contact_messages_created_at_idx on contact_messages (created_at);
