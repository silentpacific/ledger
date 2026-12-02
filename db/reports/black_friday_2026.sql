-- Black Friday 2026 report snapshot (frozen 2 Dec 2026). Window: offers seen 26-30 Nov 2026; prices in force 27-30 Nov.
-- Stores = the 2,075 on the site. Discount % = public.promo_pct (db/018). Re-running this gives the published numbers.
with live as (select d.id, d.domain, i.name, i.industry from public.domains d join public.web_site_index i on i.domain = d.domain),
pr as (select p.domain_id, p.promo_type, public.promo_pct(p.name, p.discount) pct, p.name || ' ' || coalesce(p.discount, '') txt
         from public.promotions p join live l on l.id = p.domain_id
        where p.first_seen_at < '2026-12-01' and p.last_seen_at >= '2026-11-26'),
offer as (select domain_id, max(pct) headline,
            bool_or(txt ~* 'black friday|black nov|blackout|bf sale') bf,
            bool_or(txt ~* 'sitewide|storewide|site-wide|store-wide|everything') sitewide,
            bool_or(promo_type = 'gift_with_purchase') gwp,
            bool_or(promo_type = 'free_shipping') free_ship,
            bool_or(pct > 0 or promo_type in ('percent_off')) pct_off,
            bool_or(promo_type = 'dollar_off') dollar_off
            from pr group by 1),
px as (select pr.domain_id, x.price, x.compare_at_price c,
              case when x.compare_at_price > x.price then 100 * (1 - x.price / x.compare_at_price) end md
         from public.price_periods x join public.products pr on pr.id = x.product_id join live l on l.id = pr.domain_id
        where x.price > 0 and x.valid_from <= '2026-11-30 23:59+00' and (x.valid_to is null or x.valid_to >= '2026-11-27')),
act as (select domain_id, count(*) watched, count(md) discounted,
               round(percentile_cont(0.5) within group (order by md)::numeric) typ_md,           -- typical cut on its discounted watched products
               round(percentile_cont(0.5) within group (order by coalesce(md, 0))::numeric) all_md -- median across all watched products
          from px group by 1),
store as (select l.domain, l.name, l.industry, o.*, a.watched, a.discounted, a.typ_md, a.all_md
            from live l left join offer o on o.domain_id = l.id left join act a on a.domain_id = l.id),
ind as (select industry,
          count(*) stores, count(headline) with_offer,
          round(100.0 * count(*) filter (where bf) / count(*)) bf_pct,
          percentile_cont(0.5) within group (order by headline) filter (where headline > 0) med_headline,
          round(100.0 * count(*) filter (where headline >= 50) / nullif(count(*) filter (where headline > 0), 0)) pct_50plus,
          round(100.0 * count(*) filter (where sitewide) / nullif(count(headline), 0)) sitewide_pct,
          round(100.0 * count(*) filter (where gwp) / nullif(count(headline), 0)) gwp_pct,
          round(100.0 * count(*) filter (where free_ship) / nullif(count(headline), 0)) free_ship_pct,
          round(100.0 * count(*) filter (where pct_off) / nullif(count(headline), 0)) pct_off_pct,
          round(100.0 * count(*) filter (where dollar_off) / nullif(count(headline), 0)) dollar_off_pct,
          sum(watched) watched, sum(discounted) discounted,
          round(100.0 * sum(discounted) / nullif(sum(watched), 0)) watched_discounted_pct,
          percentile_cont(0.5) within group (order by typ_md) filter (where typ_md is not null) med_typ_md
        from store group by rollup(industry)),
cm as (select a.product_id, a.price p_bf, a.compare_at_price c_bf, b.price p_cm
         from public.price_periods a join public.price_periods b on b.product_id = a.product_id
          and b.valid_from::date = '2026-11-30' and a.valid_to is not null and a.valid_to <= b.valid_from + interval '1 second'
          and a.valid_from::date between '2026-11-27' and '2026-11-29'
        where a.price > 0),
cmj as (select cm.*, pr.title, l.domain, l.name, l.industry from cm join public.products pr on pr.id = cm.product_id join live l on l.id = pr.domain_id),
cm_sum as (select count(*) filter (where p_cm >= p_bf * 1.05) rose, count(distinct domain) filter (where p_cm >= p_bf * 1.05) rose_stores,
                  count(*) filter (where p_cm >= p_bf * 1.05 and c_bf is not null and abs(p_cm - c_bf) <= 0.01 * c_bf) back_to_was,
                  count(*) filter (where p_cm <= p_bf * 0.95) fell, count(distinct domain) filter (where p_cm <= p_bf * 0.95) fell_stores,
                  count(distinct domain) stores_both
             from cmj),
cm_ex as (select distinct on (industry) domain, name, industry, title, p_bf, c_bf, p_cm
            from cmj where c_bf is not null and abs(p_cm - c_bf) <= 0.01 * c_bf and p_cm >= p_bf * 1.2 and p_cm between 30 and 600
             and length(title) between 8 and 60
           order by industry, (p_cm - p_bf) / p_cm desc)
select jsonb_build_object(
  'frozen', '2026-12-02', 'window', jsonb_build_object('offers', '2026-11-26/2026-11-30', 'prices', '2026-11-27/2026-11-30'),
  'industries', (select jsonb_agg(to_jsonb(ind) order by med_headline desc nulls last) from ind where industry is not null),
  'all', (select to_jsonb(ind) from ind where industry is null),
  'stores', (select jsonb_agg(jsonb_build_object('d', domain, 'n', name, 'i', industry, 'h', headline, 't', coalesce(typ_md, 0),
                     'w', watched, 'k', discounted, 'b', bf, 's', sitewide, 'g', gwp) order by domain)
               from store where headline > 0 and watched >= 5),
  'deepest', (select jsonb_agg(x) from (select domain, name, industry, watched, discounted, all_md from store
                where watched >= 10 order by all_md desc nulls last, watched desc limit 10) x),
  'cyber', (select to_jsonb(cm_sum) from cm_sum),
  'cyber_examples', (select jsonb_agg(to_jsonb(cm_ex)) from cm_ex)
) report;
