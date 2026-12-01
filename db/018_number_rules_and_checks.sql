-- 018 (1 Dec 2026, Rahul asked for checks and balances on published numbers). One definition per number, used by the
-- website, the counters and the checks; web/lib/format.ts mirrors promo_pct and the change rule (keep them in step).
--
-- 1. promo_pct: a discount percentage counts only if it stands alone (not part of 44.97 or 199; decimals are cut to
--    the whole number) and, in the offer's NAME, only when followed by "off"/"discount". The old pattern read
--    "Aloe 99% Soothing Gel" as 99% off and "44.97% OFF" as 97%.
-- 2. A real change: the fact was actually read before and after (observed / not offered, never "not stated"), the
--    values differ once lists are compared without case, order or repeats, and a scan at least 20 hours later still
--    shows the new value (was: 1 hour, which the same scan could meet). Applied in web_changes 'confirmed' and the
--    changes counter. shipping.international_shipping is no longer tracked (free-text lists: rewordings, not changes).
-- 3. counters_history + site_number_checks(): every published headline number is sanity-checked after each page-data
--    build; any failure fails the workflow so GitHub emails Rahul.

create or replace function public.promo_pct(p_name text, p_discount text) returns integer
language sql immutable set search_path to '' as $$
  select greatest(
    coalesce((select max(m[1]::int) from regexp_matches(coalesce(p_discount, ''), '(?<![0-9.])([0-9]{1,2})(?:\.[0-9]+)?\s*%', 'g') m), 0),
    coalesce((select max(m[1]::int) from regexp_matches(coalesce(p_name, ''), '(?<![0-9.])([0-9]{1,2})(?:\.[0-9]+)?\s*%\s*(?:off|discount)', 'gi') m), 0));
$$;

create or replace function public.web_promo_rows_live(p_industry text default null)
returns table(domain text, store text, industry text, pos integer, name text, type text, discount text,
              starts timestamptz, ends timestamptz, first_seen timestamptz, last_seen timestamptz,
              live boolean, pct integer, is_discount boolean, a timestamptz, b timestamptz)
language sql stable security definer set search_path to '' as $function$
  with latest as (
    select distinct on (s.domain_id) s.domain_id, s.id scan_id from public.scans s
     where s.status <> 'failed' order by s.domain_id, s.started_at desc),
  p as (
    select d.domain, i.name store, i.industry, i.pos, p.name, p.promo_type type, p.discount,
           p.stated_start::timestamptz starts, p.stated_end::timestamptz ends, p.first_seen_at first_seen, p.last_seen_at last_seen,
           exists (select 1 from public.promotion_sightings ps join latest l on l.scan_id = ps.scan_id
                    where ps.promotion_id = p.id and ps.live)
             and (p.stated_end is null or p.stated_end::date >= (now() at time zone 'utc')::date) live,
           public.promo_pct(p.name, p.discount) pct
      from public.promotions p
      join public.domains d on d.id = p.domain_id
      join public.web_site_index i on i.domain = d.domain
     where d.scan_enabled and not coalesce(d.opted_out, false)
       and (p_industry is null or i.industry = p_industry))
  select p.*, p.pct > 0 or coalesce(p.type, '') in ('percent_off', 'dollar_off', 'bogo', 'gift_with_purchase'),
         coalesce(p.starts, p.first_seen),
         greatest(case when p.ends is not null then p.ends + interval '1 day' when p.live then now() else p.last_seen + interval '1 day' end,
                  coalesce(p.starts, p.first_seen) + interval '1 day')
    from p;
$function$;

-- lists compared without case, order or repeats
create or replace function public.norm_fact_value(v jsonb) returns jsonb
language sql immutable set search_path to '' as $$
  select case when jsonb_typeof(v) = 'array'
    then coalesce((select jsonb_agg(x order by x) from (select distinct lower(trim(e #>> '{}')) x from jsonb_array_elements(v) e) z), '[]'::jsonb)
    else v end;
$$;

-- the single rule for "this store changed this fact" (used by web_changes and the counters)
create or replace function public.is_real_change(p_domain_id bigint, p_fact_key text, p_prev_status text, p_new_status text,
                                                 p_prev jsonb, p_new jsonb, p_detected timestamptz) returns boolean
language sql stable set search_path to '' as $$
  select coalesce(p_prev_status in ('observed', 'not_offered') and p_new_status in ('observed', 'not_offered')
    and public.norm_fact_value(p_prev) is distinct from public.norm_fact_value(p_new)
    and (select coalesce(o.last_seen_at, o.observed_at) > p_detected + interval '20 hours'
                and o.value is not distinct from p_new
           from public.observations o
          where o.domain_id = p_domain_id and o.fact_key = p_fact_key
          order by o.observed_at desc, o.id desc limit 1), false);
$$;

create or replace function public.web_changes(p_days integer default 90, p_domains text[] default null)
returns jsonb language sql stable security definer set search_path to '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'domain', c.domain, 'category', c.category, 'key', c.fact_key, 'type', c.event_type,
    'from', c.previous_value, 'to', c.new_value, 'from_status', c.previous_status, 'to_status', c.new_status,
    'at', c.detected_at,
    'confirmed', public.is_real_change(d.id, c.fact_key, c.previous_status, c.new_status, c.previous_value, c.new_value, c.detected_at))
    order by c.detected_at desc), '[]'::jsonb)
  from public.change_feed c join public.domains d on d.domain = c.domain
  where c.detected_at > now() - make_interval(days => greatest(1, least(p_days, 730)))
    and d.scan_enabled and not coalesce(d.opted_out, false)
    and (p_domains is null or c.domain = any (p_domains));
$function$;

-- the fact keys the What changed page reports (web/lib/format.ts TRACKED)
create or replace function public.is_tracked_change_key(k text) returns boolean
language sql immutable set search_path to '' as $$
  select k ~ '^(payments\.(bnpl_providers|wallets|card_surcharge|layby|gift_cards)|shipping\.(free_shipping_threshold|standard_shipping_cost|express_cost|click_and_collect|same_day_available)|policies\.returns\.(period_days|change_of_mind|free_returns|free_exchanges|return_shipping_payer|restocking_fee)|policies\.warranty_length|loyalty\.(program|joining_fee|welcome_offer|tiers|birthday_reward)|tech_stack\.(platform|detected\.[a-z0-9_]+))$';
$$;

create table if not exists public.counters_history (
  day   date not null,
  key   text not null,
  value bigint not null,
  primary key (day, key)
);
alter table public.counters_history enable row level security;

create or replace function public.refresh_site_counters() returns void
language plpgsql security definer set search_path to '' as $$
begin
  set local statement_timeout = '120s';
  insert into public.site_counters (key, value, label, as_of)
  with _live as (select id from public.domains where scan_enabled and not coalesce(opted_out, false))
  select k, v, l, now() from (values
    ('facts_on_record', (select count(*) from public.observations o join _live l on l.id = o.domain_id where o.status = 'observed'), 'dated facts on record'),
    ('changes_confirmed', (select count(*) from public.change_events c join _live l on l.id = c.domain_id
        where not c.likely_scanner_gap and public.is_tracked_change_key(c.fact_key)
          and public.is_real_change(c.domain_id, c.fact_key, c.previous_status, c.new_status, c.previous_value, c.new_value, c.detected_at)),
        'policy, payment and tech changes confirmed'),
    ('promotions_logged', (select count(*) from public.promotions p join _live l on l.id = p.domain_id), 'promotions recorded'),
    ('stores_on_site', (select count(*) from public.web_site_index), 'stores tracked'),
    ('products_tracked', (select count(*) from public.products p join _live l on l.id = p.domain_id), 'products price-tracked'),
    ('price_points', (select count(*) from public.price_periods), 'price records')
  ) t(k, v, l)
  on conflict (key) do update set value = excluded.value, label = excluded.label, as_of = excluded.as_of;
  insert into public.counters_history (day, key, value)
  select (now() at time zone 'Australia/Adelaide')::date, key, value from public.site_counters
  on conflict (day, key) do update set value = excluded.value;
end $$;
revoke all on function public.refresh_site_counters() from public, anon, authenticated;

-- Sanity checks on every published headline number. A row with ok = false fails the page-data workflow.
create or replace function public.site_number_checks()
returns table(check_name text, ok boolean, detail text)
language plpgsql stable security definer set search_path to '' as $$
declare
  home jsonb := (select data from public.web_views where key = 'home');
  wk   jsonb := (select data from public.web_views where key = 'weekly:all');
  prev_day date := (select max(day) from public.counters_history where day < (now() at time zone 'Australia/Adelaide')::date);
  r record;
begin
  -- counters exist, are positive and fresh
  for r in select k from unnest(array['facts_on_record','promotions_logged','stores_on_site','products_tracked']) k loop
    return query select 'counter ' || r.k, coalesce(c.value > 0 and c.as_of > now() - interval '36 hours', false),
                        coalesce(c.value::text || ' as of ' || c.as_of::text, 'missing')
                   from (select 1) x left join public.site_counters c on c.key = r.k;
  end loop;
  -- no headline count falls more than 10% overnight (stores leaving, a broken count)
  return query select 'no overnight drop ' || c.key, h.value is null or c.value >= h.value * 0.9,
                      coalesce(h.value::text, 'no history') || ' -> ' || c.value
                 from public.site_counters c left join public.counters_history h on h.key = c.key and h.day = prev_day
                where c.key in ('facts_on_record','promotions_logged','stores_on_site','products_tracked');
  -- the site's store count agrees with the list of stores on the site
  return query select 'stores counter = stores on the site', c.value = (select count(*) from public.web_site_index),
                      c.value || ' vs ' || (select count(*) from public.web_site_index)
                 from public.site_counters c where c.key = 'stores_on_site';
  -- the homepage shows exactly the counters (or nothing)
  return query select 'homepage numbers = counters',
                      home->'totals' is null or jsonb_typeof(home->'totals') = 'null' or (
                        (home#>>'{totals,facts}')::bigint = (select value from public.site_counters where key = 'facts_on_record')
                        and (home#>>'{totals,promotions}')::bigint = (select value from public.site_counters where key = 'promotions_logged')),
                      coalesce(home->>'totals', 'none');
  -- discount reading: known tricky offers read the way a person would
  return query select 'discount reading: ' || t.name || ' / ' || coalesce(t.discount, ''), public.promo_pct(t.name, t.discount) = t.expect,
                      'got ' || public.promo_pct(t.name, t.discount) || ', expected ' || t.expect
                 from (values ('Aloe 99% Soothing Gel Mask Sheet sale price', '$1.50 off, $4.99 reduced to $3.49 AUD', 0),
                              ('Tough Move Case', '44.97% OFF (was $99.95, now $55.00)', 44),
                              ('40-90% OFF COLLECTION', '40-90% off', 90), ('Black Friday Sale', 'Save up to 90% on selected items', 90),
                              ('25% off sitewide', null, 25), ('100% cotton tee sale', '$10 off', 0),
                              ('Spend $199, get 15% off', null, 15), ('Free Delivery on orders over $75', null, 0)) t(name, discount, expect);
  -- no live offer reads as 95% off or more (almost always a misread)
  return query select 'no live discount of 95% or more', not exists (select 1 from public.promo_rows_cache where live and pct >= 95),
                      coalesce((select string_agg(domain || ' ' || pct || '%', ', ') from public.promo_rows_cache where live and pct >= 95), 'none');
  -- This week's percentages are percentages, and its change count matches the database rule
  return query select 'this week: on-sale share 0-100', coalesce((wk->>'pctNow')::numeric between 0 and 100, false), coalesce(wk->>'pctNow', 'missing');
  return query select 'this week: changes match the real-change rule',
                      coalesce((wk->>'changes')::int <= (select count(*) from public.change_events c join public.domains d on d.id = c.domain_id
                         where d.scan_enabled and not coalesce(d.opted_out, false) and not c.likely_scanner_gap
                           and c.detected_at > now() - interval '8 days' and public.is_tracked_change_key(c.fact_key)
                           and public.is_real_change(c.domain_id, c.fact_key, c.previous_status, c.new_status, c.previous_value, c.new_value, c.detected_at)), false),
                      coalesce(wk->>'changes', 'missing') || ' on the page';
end $$;
revoke all on function public.site_number_checks() from public, anon, authenticated;
grant execute on function public.site_number_checks() to service_role;

select public.refresh_promo_rows_cache();
select public.refresh_site_counters();
