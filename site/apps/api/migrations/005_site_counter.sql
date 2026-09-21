-- 005: the unique visitor count and the like button (Phase 7d). No cookies: a visitor is the same
-- scrambled address (ip_hmac, the HMAC the contact form already uses). ip_hmac is the only per-visitor
-- value kept; the browser name (user agent) is read for the bot filter and never stored.
--
-- The counts are plain count(*) over the primary keys plus the folded totals below: the site is small,
-- so no counter cache. The daily retention sweep deletes rows older than RETENTION_MONTHS and adds their
-- number to site_counts in the same transaction, so the totals never drop.

create table site_visitors (
  ip_hmac text primary key,
  first_seen timestamptz not null default now()
);

create table site_likes (
  ip_hmac text primary key,
  liked_at timestamptz not null default now()
);

-- The retention sweep: rows older than RETENTION_MONTHS.
create index site_visitors_first_seen_idx on site_visitors (first_seen);
create index site_likes_liked_at_idx on site_likes (liked_at);

-- Exactly one row (id is always true), holding what the retention sweep folded away.
create table site_counts (
  id boolean primary key default true check (id),
  folded_visitors integer not null default 0 check (folded_visitors >= 0),
  folded_likes integer not null default 0 check (folded_likes >= 0)
);

insert into site_counts (id) values (true);
