-- 016 (1 Dec 2026, Rahul approved): site_counters, real counts refreshed daily by pg_cron, read by the page-data
-- builder for the homepage numbers strip. Replaces live exact counts that timed out and showed 0 facts.
-- Definitions (only stores on the site: scan_enabled and not opted out):
--   facts_on_record      observations with status 'observed'
--   changes_confirmed    change_events on the fact keys the What changed page reports (web/lib/format.ts TRACKED),
--                        not likely_scanner_gap, still the store's latest value at least an hour later (same rule as
--                        web_changes 'confirmed'). Offers are counted as promotions, not here.
--   promotions_logged    distinct promotions recorded
--   stores_on_site, products_tracked, price_points
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.site_counters (
  key        text primary key,
  value      bigint not null,
  label      text,
  as_of      timestamptz not null default now()
);
alter table public.site_counters enable row level security;  -- read with the service key (page-data builder) only

create or replace function public.refresh_site_counters() returns void
language plpgsql security definer set search_path to '' as $$
begin
  set local statement_timeout = '120s';
  insert into public.site_counters (key, value, label, as_of)
  with _live as (select id from public.domains where scan_enabled and not coalesce(opted_out, false))
  select k, v, l, now() from (values
    ('facts_on_record', (select count(*) from public.observations o join _live l on l.id = o.domain_id where o.status = 'observed'), 'dated facts on record'),
    ('changes_confirmed', (select count(*) from public.change_events c join _live l on l.id = c.domain_id
        where not c.likely_scanner_gap
          and c.fact_key ~ '^(payments\.(bnpl_providers|wallets|card_surcharge|layby|gift_cards)|shipping\.(free_shipping_threshold|standard_shipping_cost|express_cost|international_shipping|click_and_collect|same_day_available)|policies\.returns\.(period_days|change_of_mind|free_returns|free_exchanges|return_shipping_payer|restocking_fee)|policies\.warranty_length|loyalty\.(program|joining_fee|welcome_offer|tiers|birthday_reward)|tech_stack\.(platform|detected\.[a-z0-9_]+))$'
          and exists (select 1 from (select coalesce(o.last_seen_at, o.observed_at) ls, o.value from public.observations o
                                      where o.domain_id = c.domain_id and o.fact_key = c.fact_key
                                      order by o.observed_at desc, o.id desc limit 1) z
                       where z.ls > c.detected_at + interval '1 hour' and z.value is not distinct from c.new_value)), 'confirmed changes'),
    ('promotions_logged', (select count(*) from public.promotions p join _live l on l.id = p.domain_id), 'promotions logged'),
    ('stores_on_site', (select count(*) from public.web_site_index), 'stores on the site'),
    ('products_tracked', (select count(*) from public.products p join _live l on l.id = p.domain_id), 'products tracked'),
    ('price_points', (select count(*) from public.price_periods), 'price records')
  ) t(k, v, l)
  on conflict (key) do update set value = excluded.value, label = excluded.label, as_of = excluded.as_of;
end $$;
revoke all on function public.refresh_site_counters() from public, anon, authenticated;

select public.refresh_site_counters();
-- daily at 19:15 UTC, before the daily page-data rebuild (19:41 UTC)
select cron.schedule('refresh-site-counters', '15 19 * * *', $$select public.refresh_site_counters()$$);
