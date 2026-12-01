-- 017 (1 Dec 2026, Rahul approved): the promotions calendar and promotion search (web_promo_calendar,
-- web_promo_search) called web_promo_rows, which rebuilt every promotion row from promotions, sightings, scans and
-- regex matching on each page request (~250 ms each; 128,600 calls by 1 Dec, peaks hitting the website's 3 s limit).
-- Now the rows are worked out once an hour into promo_rows_cache and web_promo_rows just reads them.
-- web_promo_rows_live keeps the original logic (service role only). Same columns, same results; "live" can be up to
-- an hour old, which matches the site's hourly page refresh.

alter function public.web_promo_rows(text) rename to web_promo_rows_live;
revoke all on function public.web_promo_rows_live(text) from public, anon, authenticated;

create table if not exists public.promo_rows_cache (
  domain text, store text, industry text, pos integer, name text, type text, discount text,
  starts timestamptz, ends timestamptz, first_seen timestamptz, last_seen timestamptz,
  live boolean, pct integer, is_discount boolean, a timestamptz, b timestamptz
);
create index if not exists promo_rows_cache_industry on public.promo_rows_cache (industry);
alter table public.promo_rows_cache enable row level security;  -- read only through the security-definer functions

create or replace function public.refresh_promo_rows_cache() returns void
language plpgsql security definer set search_path to '' as $$
begin
  set local statement_timeout = '60s';
  delete from public.promo_rows_cache;
  insert into public.promo_rows_cache select * from public.web_promo_rows_live(null);
end $$;
revoke all on function public.refresh_promo_rows_cache() from public, anon, authenticated;

create or replace function public.web_promo_rows(p_industry text default null)
returns table(domain text, store text, industry text, pos integer, name text, type text, discount text,
              starts timestamptz, ends timestamptz, first_seen timestamptz, last_seen timestamptz,
              live boolean, pct integer, is_discount boolean, a timestamptz, b timestamptz)
language sql stable security definer set search_path to '' as $$
  select c.domain, c.store, c.industry, c.pos, c.name, c.type, c.discount, c.starts, c.ends, c.first_seen, c.last_seen,
         c.live, c.pct, c.is_discount, c.a, c.b
    from public.promo_rows_cache c
   where p_industry is null or c.industry = p_industry;
$$;
revoke all on function public.web_promo_rows(text) from public, anon, authenticated;
grant execute on function public.web_promo_rows(text) to service_role;

select public.refresh_promo_rows_cache();
select cron.schedule('refresh-promo-rows-cache', '7 * * * *', $$select public.refresh_promo_rows_cache()$$);
