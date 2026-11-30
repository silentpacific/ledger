-- 014 Store only what changed (Rahul approved 30 Nov 2026; no trimming of existing data).
-- One weekly scan of ~2,100 stores grew the database from 222 to 299 MB and used up the free compute's daily Disk IO
-- budget: every scan re-inserted every fact, every page fingerprint and a full raw copy of the payload.
--
-- 1. observations.last_seen_at: when a scan reads the same status and value as the fact's latest observation, that row
--    gets last_seen_at = this scan's time instead of a new row. A new row (and, through detect_change, a change event)
--    is written only when the status or value differs. Rows written before this have last_seen_at null: readers use
--    coalesce(last_seen_at, observed_at).
-- 2. current_facts.observed_at now means "last seen" (coalesce above); which row is current is still the latest
--    inserted (ordered by the row's own observed_at). Everything built on current_facts (publishable_facts, web_sites,
--    web_sites_in, fact_gaps, the quality rule) keeps working and shows the date the fact was last confirmed.
-- 3. web_changes 'confirmed': the fact's latest row was last seen at least an hour after the change, same value.
-- 4. scan_pages: only page fingerprints ("own:" hashes, the only ones read back, by previous_page_hashes) and only when
--    the page's fingerprint differs from the latest stored for that address. The full fetch list stays in the scan's
--    raw copy.
-- 5. scans.raw_payload: no longer repeats the products and facts lists (both are stored in their own tables).
-- Existing rows are not changed or deleted.

alter table public.observations add column if not exists last_seen_at timestamptz;

create or replace view public.current_facts with (security_invoker = true) as
select distinct on (o.domain_id, o.fact_key)
       d.domain, fd.category, o.fact_key, o.status, o.value, o.unit, o.confidence, o.method,
       o.evidence, o.evidence_verified, o.source_url, coalesce(o.last_seen_at, o.observed_at) as observed_at, o.domain_id
  from public.observations o
  join public.domains d on d.id = o.domain_id
  join public.fact_definitions fd on fd.key = o.fact_key
 order by o.domain_id, o.fact_key, o.observed_at desc;

create or replace function public.ingest_scan(payload jsonb)
returns uuid language plpgsql set search_path = '' as $function$
declare
  s          jsonb := payload->'scan';
  v_domain   bigint;
  v_scan     uuid;
  v_started  timestamptz := (payload->'scan'->>'scan_started_at')::timestamptz;
  f          jsonb;
  p          jsonb;
  v_key      text;
  v_promo    bigint;
  v_product  bigint;
  v_at       timestamptz;
  v_val      jsonb;
  prev       record;
begin
  if s is null or s->>'domain' is null or v_started is null then
    raise exception 'payload needs scan.domain and scan.scan_started_at';
  end if;

  insert into public.domains (domain, site_type, segment, first_scanned_at, last_scanned_at)
  values (lower(s->>'domain'), s->>'site_type', s->>'segment', v_started, v_started)
  on conflict (domain) do update
    set site_type       = coalesce(excluded.site_type, domains.site_type),
        segment         = coalesce(excluded.segment, domains.segment),
        first_scanned_at = least(domains.first_scanned_at, excluded.first_scanned_at),
        last_scanned_at  = greatest(domains.last_scanned_at, excluded.last_scanned_at)
  returning id into v_domain;

  if (select opted_out from public.domains where id = v_domain) then
    raise exception 'domain % has opted out; scan not stored', s->>'domain';
  end if;

  insert into public.scans (domain_id, started_at, finished_at, schema_version, scanner,
                            scan_location, device, logged_in, status, robots_note, issues, raw_payload)
  values (v_domain, v_started, (s->>'scan_finished_at')::timestamptz,
          coalesce(s->>'schema_version','unknown'), s->>'scanner', s->>'scan_location', s->>'device',
          coalesce((s->>'logged_in')::boolean, false), coalesce(s->>'scan_status','partial'),
          s->>'robots_txt_respected', coalesce(payload->'issues_found','[]'::jsonb),
          payload - 'products' - 'facts')
  returning id into v_scan;

  -- page fingerprints, only when the page changed
  for p in select * from jsonb_array_elements(coalesce(s->'pages_fetched','[]'::jsonb)) loop
    continue when coalesce(p->>'content_hash', '') not like 'own:%';
    continue when (select sp.content_hash
                     from public.scan_pages sp join public.scans sc on sc.id = sp.scan_id
                    where sc.domain_id = v_domain and sp.url = p->>'url' and sp.content_hash like 'own:%'
                    order by sc.started_at desc limit 1) is not distinct from p->>'content_hash';
    insert into public.scan_pages (scan_id, url, http_status, robots_allowed, fetch_method, content_hash, note)
    values (v_scan, p->>'url', (p->>'status')::int, (p->>'robots_allowed')::boolean,
            p->>'fetch_method', p->>'content_hash', p->>'note');
  end loop;

  -- facts: a new row only when the status or value changed; otherwise the current row is marked as seen again
  for f in select * from jsonb_array_elements(coalesce(payload->'facts','[]'::jsonb)) loop
    v_key := f->>'key';
    if v_key not like (f->>'category') || '.%' then
      v_key := (f->>'category') || '.' || v_key;
    end if;
    insert into public.fact_definitions (key, category, value_type, unit, auto_registered)
    values (v_key, f->>'category', jsonb_typeof(f->'value'), f->>'unit', true)
    on conflict (key) do nothing;
    v_at  := coalesce((f->>'observed_at')::timestamptz, v_started);
    v_val := case when jsonb_typeof(f->'value') = 'null' then null else f->'value' end;
    select o.id, o.status, o.value into prev
      from public.observations o
     where o.domain_id = v_domain and o.fact_key = v_key
     order by o.observed_at desc limit 1;
    if found and prev.status is not distinct from f->>'status' and prev.value is not distinct from v_val then
      update public.observations
         set last_seen_at = greatest(coalesce(last_seen_at, observed_at), v_at)
       where id = prev.id;
    else
      insert into public.observations (scan_id, domain_id, fact_key, status, value, unit, source_url,
                                       evidence, evidence_verified, method, confidence, note, observed_at)
      values (v_scan, v_domain, v_key, f->>'status', v_val,
              f->>'unit', f->>'source_url', f->>'evidence', (f->>'evidence_verified')::boolean,
              f->>'method', f->>'confidence', f->>'note', v_at);
    end if;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'promotions','[]'::jsonb)) loop
    insert into public.promotions (domain_id, promo_key, name, promo_type, discount,
                                   stated_start, stated_end, source, first_seen_at, last_seen_at)
    values (v_domain, coalesce(p->>'promo_key', md5(lower(trim(p->>'headline')) || coalesce(p->>'starts',''))),
            p->>'headline', p->>'type', p->>'discount',
            (p->>'starts')::date, (p->>'ends')::date, p->>'source', v_started, v_started)
    on conflict (domain_id, promo_key) do update
      set last_seen_at = greatest(promotions.last_seen_at, excluded.last_seen_at),
          stated_start = coalesce(promotions.stated_start, excluded.stated_start),
          stated_end   = coalesce(excluded.stated_end, promotions.stated_end),
          promo_type   = coalesce(promotions.promo_type, excluded.promo_type),
          discount     = coalesce(promotions.discount, excluded.discount),
          times_seen   = promotions.times_seen + 1
    returning id into v_promo;
    insert into public.promotion_sightings (promotion_id, scan_id, seen_at, live, placement)
    values (v_promo, v_scan, v_started, true,
            array(select jsonb_array_elements_text(coalesce(p->'placement','[]'::jsonb))))
    on conflict (promotion_id, scan_id) do nothing;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'promotion_history_from_terms_page','[]'::jsonb)) loop
    insert into public.promotions (domain_id, promo_key, name, promo_type, stated_start, stated_end,
                                   source, first_seen_at, last_seen_at)
    values (v_domain, coalesce(p->>'promo_key', md5(lower(trim(p->>'name')) || coalesce(p->>'starts',''))),
            p->>'name', p->>'type', (p->>'starts')::date, (p->>'ends')::date,
            'offer_terms_page', v_started, v_started)
    on conflict (domain_id, promo_key) do update
      set last_seen_at = greatest(promotions.last_seen_at, excluded.last_seen_at),
          stated_start = coalesce(promotions.stated_start, excluded.stated_start),
          stated_end   = coalesce(promotions.stated_end, excluded.stated_end),
          promo_type   = coalesce(promotions.promo_type, excluded.promo_type)
    returning id into v_promo;
    insert into public.promotion_sightings (promotion_id, scan_id, seen_at, live)
    values (v_promo, v_scan, v_started, false)
    on conflict (promotion_id, scan_id) do nothing;
  end loop;

  for p in select * from jsonb_array_elements(coalesce(payload->'products','[]'::jsonb)) loop
    insert into public.products (domain_id, external_id, handle, title, product_type, url, gtin,
                                 first_seen_at, last_seen_at)
    values (v_domain, p->>'external_id', p->>'handle', p->>'title', p->>'product_type', p->>'url',
            p->>'gtin', v_started, v_started)
    on conflict (domain_id, external_id) do update
      set title = excluded.title, last_seen_at = excluded.last_seen_at
    returning id into v_product;
    perform public.record_price(v_product, (p->>'price')::numeric, (p->>'compare_at_price')::numeric,
                                (p->>'available')::boolean, v_started, coalesce(p->>'currency','AUD'));
  end loop;

  return v_scan;
end $function$;
revoke all on function public.ingest_scan(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_scan(jsonb) to service_role;

create or replace function public.web_changes(p_days integer default 90, p_domains text[] default null)
returns jsonb language sql stable security definer set search_path to '' as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'domain', c.domain, 'category', c.category, 'key', c.fact_key, 'type', c.event_type,
    'from', c.previous_value, 'to', c.new_value, 'from_status', c.previous_status, 'to_status', c.new_status,
    'at', c.detected_at,
    -- confirmed: the fact's latest row was last seen at least an hour after the change and still has the new value
    'confirmed', coalesce((select coalesce(l.last_seen_at, l.observed_at) > c.detected_at + interval '1 hour'
                                  and l.value is not distinct from c.new_value
                             from public.observations l
                            where l.domain_id = d.id and l.fact_key = c.fact_key
                            order by l.observed_at desc limit 1), false))
    order by c.detected_at desc), '[]'::jsonb)
  from public.change_feed c join public.domains d on d.domain = c.domain
  where c.detected_at > now() - make_interval(days => greatest(1, least(p_days, 730)))
    and d.scan_enabled and not coalesce(d.opted_out, false)
    and (p_domains is null or c.domain = any (p_domains));
$function$;
