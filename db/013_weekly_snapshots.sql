-- 013 Weekly snapshots of the site's headline figures (Rahul approved 30 Nov 2026).
-- The page-data builder saves a copy of a few small views (counts, medians, overview, industries, matrix:<kind>)
-- under the week they describe (Monday, UTC). Each run in the same week overwrites that week's copy, so the
-- stored copy is the week's latest. Pages show "since last week" by comparing today's figures with the
-- previous week's copy; the builder works the comparison out, so no public read access is needed.

create table if not exists public.web_view_snapshots (
  week date not null,           -- Monday of the week (UTC)
  key text not null,            -- the web_views key that was copied
  data jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (week, key)
);
alter table public.web_view_snapshots enable row level security;  -- no policies: service role only
revoke all on public.web_view_snapshots from anon, authenticated;
