-- 015 (1 Dec 2026, Rahul approved): current_facts was reading every observation (226k rows, ~9 s) to answer
-- "facts for one store" when filtered by domain, because a filter on d.domain could not be pushed below
-- DISTINCT ON (domain_id, fact_key). Scans hit the 8 s limit (57014 errors in ingest/run). Putting d.domain in the
-- DISTINCT ON list (it is one-to-one with domain_id, so the result is identical: checked 160,288 rows, 0 differences)
-- lets a filter on either domain or domain_id use the index: ~9,100 ms -> ~5-12 ms. o.id breaks exact-time ties.
create or replace view public.current_facts as
 select distinct on (o.domain_id, d.domain, o.fact_key)
    d.domain, fd.category, o.fact_key, o.status, o.value, o.unit, o.confidence, o.method, o.evidence,
    o.evidence_verified, o.source_url, coalesce(o.last_seen_at, o.observed_at) as observed_at, o.domain_id
   from public.observations o
   join public.domains d on d.id = o.domain_id
   join public.fact_definitions fd on fd.key = o.fact_key
  order by o.domain_id, d.domain, o.fact_key, o.observed_at desc, o.id desc;
