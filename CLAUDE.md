# SentientLogs (formerly Ledger): handover notes for Claude

Read this first in any new chat about SentientLogs / Ledger ("Digital Commerce Facts"). Renamed 27 Nov 2026:
site name in web/lib/brand.ts (BRAND = "SentientLogs"); crawler SentientLogsBot (ledger_scanner/config.py), which also
obeys robots.txt rules written for the old name LedgerBot (config.ROBOTS_AGENTS). The repo and folders keep the ledger name.
Analytics (production only, web/app/layout.tsx): GTM-W7QFJH7G, GA4 G-GKKZBSND4H (gtag config) and Clarity zk7kvropmo.

## Read the whole spec before working
The spec doc (link below) is long, and the Claude Docs tool returns it in pages. Keep reading:
when a reply says complete='false' or ends in a `<gap cap='true' .../>` with a `next` value, send
that `next` back as the next read ({"kind": "view", ...next}) until a reply has no `next`. Only
then start work, and never say the doc was "cut off". Check you saw every section below.

Spec sections (Digital Commerce Facts – Scan Specification v1):
- Overview: site types; categories and cadence; reliability tiers (A auto, B auto + check, C browser, D other source)
- Common metadata on every observation: scan record, observation record
- 1. Site identity & footprint (monthly)
- 2. Policies (monthly): per policy page; returns and refunds; warranty; subscription and cancellation; T&Cs / privacy
- 3. Shipping & fulfilment (monthly)
- 4. Products watch list (weekly): how products are chosen; category setup; top-10 per category; list snapshots; price summary; SaaS plans
- 5. Promotions (weekly): per promotion; site-level summary; not covered in v1
- 6. Payment options (monthly): BNPL provider ceilings; BNPL facts per site
- 7. Tech stack & apps (monthly)
- 8. Journey, conversion & performance (monthly): homepage, listings, product page, lead forms, PageSpeed/CrUX, Tier C later
- 9. Trust & support, on-site (monthly)
- 10. External reviews (monthly)
- 11. Loyalty & retention (monthly)
- 12. Content & marketing activity (weekly): catalogue activity, publishing, homepage messaging, SEO footprint
- 13. AI-readiness (monthly): robots.txt crawler access, AI files, structured data, derived score
- Choosing the first vertical: criteria, scoring, one-week check
- Change events and scope: change event record, out-of-scope sources, open questions
- Front-end website v1: pages, suggest a site, display rules
- Legal & compliance rules
- Backlog
If the doc's headings no longer match this list, update the list.

## What it is
A URL-first tool that turns Australian ecommerce sites into dated, sourced commerce facts:
policies, prices, promotions, payments and tech. Change history is the core intelligence.
Owner: Rahul. Public site: https://au.sentientlogs.com (sentientlogs.com and www. redirect there with a temporary 307 set on the Vercel project domains; the old ledger-au.vercel.app redirects permanently, web/next.config.mjs). Spec doc: https://claude.ai/artifact/FzXm4hXW3CkSQY7ansgNoG
Design canvas: https://claude.ai/artifact/NoBzCz8tVCS3vySd9jpf77

## Rules Rahul set
- No manual checks: quality comes from automatic rules.
- Haiku reads each page twice (Rahul, 27 Nov 2026: keep two reads); a fact counts only if both reads agree,
  its quote is on the page and numbers/money appear in the quote. Keep overall costs extremely low. Sonnet is a capped last resort (agreed 27 Nov 2026): re-reads a core fact (returns window,
  change of mind, free-shipping threshold, delivery fee) the two reads can't settle, and picks likely policy pages
  from the site's link list when returns/shipping can't be found. Caps: ESCALATION_MAX_PER_SITE (2) and
  ESCALATION_RUN_BUDGET_USD ($0.50) per run; ESCALATION_MODEL 'off' disables. The terms gate still needs
  two Haiku reads to clear a keyword hit.
- Finding policy pages: up to 3 candidates per core type, follows links from summary pages, Shopify's
  /policies/* pages, empty pages rendered once then skipped, homepage boilerplate stripped before the AI read,
  free-shipping threshold also read from the homepage by code.
- Unchanged pages are skipped (agreed 27 Nov 2026): each AI-read page stores a fingerprint "own:<sha256>"
  of its own text + the site's question set + model in scan_pages.content_hash; a full scan that sees the
  same fingerprint reuses that page's stored facts (previous_page_hashes RPC) with no AI call.
- Batch mode (half price, built 27 Nov 2026): `run.py --batch` / workflow input batch=true; scheduled runs use
  it by default (set the repo variable USE_BATCH=false to turn it off). Sites are scanned in rounds (ledger_scanner/batch.py): AI requests
  are collected, sent as one Message Batch, and each site is re-run from a per-run fetch cache until nothing is
  left to ask (max 5 rounds, then finished with what's answered). Cost rows count each site's active time only.
- Schedule changes 27 Nov 2026: full scan of all sites run early (27 Nov); weekly 30 Nov (Cyber Monday) kept;
  1 Dec monthly skipped via SKIP_SCHEDULED_DATES in scan.yml; weekly 7/14/21/28 Dec; monthly from 1 Jan.
- Scan cadence is the same for every industry: weekly = promotions, products watch list, content;
  monthly (1st) = everything else. The 30 Nov non-jewellery full rescan is a one-off for new questions.
- Runs pause at a budget (RUN_BUDGET_USD var, default $4) and exit 3 so GitHub emails him.
  If the Anthropic account runs out of credit, the run stops and stores nothing for that site.
- Firecrawl mode (Rahul, 27 Nov 2026): when a site's homepage rejects our direct requests (connection dropped,
  429, 202 holding page, 403/503), Fetcher.fetch_home switches that site to Firecrawl's standard fetch (never
  stealth) for the whole scan; robots.txt is re-read through Firecrawl and the terms gate still runs. Costs
  ~US$0.10/site/month. Used for Petstock, Pet Circle, PetPost. Bare domains that don't answer are retried
  on www. first (Bonds, Sheridan now read that way, no Firecrawl needed).
- JavaScript-built sites (27 Nov 2026): a homepage with <400 characters of text switches the site to render
  mode (Fetcher.render_html): HTML pages through Firecrawl, sitemaps/robots/JSON fetched directly.
- Help centres (27 Nov 2026, ledger_scanner/helpcentre.py): when returns/shipping core facts are still missing
  after the store's own pages, the scanner looks for a help centre linked from the homepage (help./support.
  subdomains, Zendesk, Gorgias, Intercom, Freshdesk...) or tries help.<store> and support.<store>, then reads up to
  3 matching articles (Zendesk search API, else article links by title). Runs before Sonnet's link-picking.
  Each help-centre host's own robots.txt is respected (Fetcher._other_host_robots). A help centre that rejects
  direct requests (Zendesk 403, e.g. Lyka) is read through Firecrawl's standard fetch (helpcentre._get).
- Site cleanup 27 Nov 2026: domains fixed (wilsonandfrenchy.com.au, pe-nation.com, au.citta.com, peto.com.au
  = ex My Pet Warehouse, savour-life.com.au, muktiorganics.com, mr-smith.com.au); switched off (scan_enabled=false, reason in last_scan_error, data kept):
  wireless1.com.au, kohepets.com.au, milandirect.com.au.
- Store discovery (27 Nov 2026, discover_stores.py + .github/workflows/discover.yml): .com.au/.au domains from
  the public Tranco top-1M list in rank order, not yet tracked; homepage read once (robots.txt respected, our UA);
  a store only if the page loads a commerce platform's files (Shopify/WooCommerce/BigCommerce/Magento/Neto/SFCC)
  AND has product markup or add-to-cart, and isn't news/media; industry by keywords and it must appear in the
  store's own title/description; books, liquor, records, markets, hardware etc. skipped. Inserts with
  full_scan_requested and starts N parallel scan.yml runs (manual scan runs no longer share one concurrency
  group). Test runs 27 Nov: first version let in news sites (fixed), second misfiled books/liquor (fixed); the
  bad test additions are switched off with a reason in last_scan_error.
- Discovery from Common Crawl (27 Nov 2026 night, now the default --source commoncrawl): the latest crawl's columnar
  URL index (parquet on data.commoncrawl.org, read with DuckDB; their search API rate-limits bulk use) gives .com.au
  sites with /products/, /collections/ or /product/ pages: 56,491 in CC-MAIN-2026-47 (shuffled with a fixed seed so
  runs continue in the same order). Repeats skipped: tracked domains, the address a site redirects to, and the same
  store name (og:site_name / title) as a tracked store. JavaScript-only homepages (<400 chars text) skipped while
  Firecrawl is out. Test yield: ~1 in 8 checked sites qualifies.
  The list comes in the same order every run, so pass --skip (workflow input skip) to go past sites earlier runs
  checked: run 46149955487 (28 Nov) checked the first 12,000 (901 found); run 46238013458 (29 Nov, skip=12000) checked 14,000 more (1,000 found); next run: skip=26000.
- Quality rule for new stores (Rahul, 27 Nov 2026, quality_gate.py, run at the start of every "page data"
  workflow): a store created from QUALITY_SINCE (2026-11-27T13:00Z) with a finished scan stays on the site only if it
  has at least 2 of the 4 key facts (returns window, change of mind, free-shipping minimum, delivery fee); otherwise
  scan_enabled=false with the reason in last_scan_error (data kept). Existing stores aren't affected.
- Terms: scan sites with no terms page. The Shopify template anti-scraping clause is ignored
  (verdict template_clause, site scanned). Custom anti-scraping clauses block (Michael Hill,
  Paspaley, By Charlotte...). Blocked/prohibited sites are switched off and listed in the
  `sites_refusing_scraping` view; never re-enable them automatically.
- Secrets live only in GitHub secrets. Never paste the Supabase secret key anywhere.
  Don't use Rahul's personal email. Delete data only with his approval.
- Ask Rahul before featuring any individual store (homepage, examples, marketing).

## Pieces
- Repo: github.com/silentpacific/ledger (main). Scanner = Python in ledger_scanner/, run.py.
  Tests: `python -m pytest -q tests`.
- Scans run on GitHub Actions (.github/workflows/scan.yml): weekly Mon 02:13 UTC, monthly on the
  1st 03:17 UTC (+ terms recheck). Manual: `gh api -X POST repos/silentpacific/ledger/actions/workflows/scan.yml/dispatches -f ref=main -f 'inputs[domain]=a.com,b.com' -f 'inputs[mode]=full' -f 'inputs[budget]=4'`
  Other inputs: model, recheck_refusals, dedupe_promotions, no_ai, dry_run. Logs: `gh run view ID --log` after it finishes.
- Database: Supabase project `ledger-db`, id iqxscslcntachstcdeve. Key tables: domains
  (industry, scan_enabled, terms_verdict), scans, terms_checks, promotions. Schema changes go through
  apply_migration (needs Rahul's approval) and are recorded in db/*.sql.
- Website: Next.js 15.5 in web/, Vercel project prj_V1XtQGPACcTPdBQ6DCC7r9qqNOZX
  (team team_JBupfPXHwDsuPQWn9DezvHWE, region syd1). Auto-deploys on push. Pages refresh hourly (ISR).
  Data only via web_* RPCs with the publishable key; raw tables are RLS-locked.
- Industries: jewellery, fashion, beauty, health, homewares, pet, baby-kids, sports-outdoors, electronics.
  Every page covers all industries with an industry filter (industry tabs, then secondary dropdowns).
  Segments are switched off (27 Nov 2026, web/lib/data.ts SEGMENTS_ENABLED=false): overlapping, single-store and
  not industry-standard. Data kept in domains.segment. Revisit later with an industry-standard scheme.
  Nav: This week, Industries (sortable stats table), Sites, Payments (/payments overview, /payments/[provider];
  also /platforms + /platforms/[value], /policies + /policies/[value]; all old /explore/[kind]/[value] addresses
  redirect permanently (lib/format facetHref is the one place that maps a list to its address), /explore is gone), Compare
  (starts empty, search picker), Benchmarks, Promotions, Tech (/tech, /tech/[tool]; commerce tools only).
  Industry stats show a median only when >=60% of that industry's sites state the value (lib/stats.ts).
- Questions per industry: extract.FIELDS (common) + extract.INDUSTRY_FIELDS (extras per industry).
  domains.full_scan_requested = true makes a weekly run do a full scan of that site, then it clears.

## How it's built (summary, 30 Nov 2026; details in Status below)
Pipeline, in order:
1. Find stores: discover_stores.py (.github/workflows/discover.yml). Common Crawl's .com.au list (56,491 sites, fixed shuffle;
   ~26,000 checked by 30 Nov, next run starts at skip=26000) -> homepage read once -> commerce platform + product markup ->
   keyword industry -> Haiku judge (store? which industry?) -> inserted with full_scan_requested and scan runs started.
   Skips JavaScript-only homepages and homepages that reject direct requests (both need Firecrawl; not counted yet).
2. Scan: run.py / ledger_scanner (scan.yml). Terms gate first; policy pages, help centres, products, promotions, payments,
   tech; two Haiku reads per page, quote + number checks, capped Sonnet escalation; batch mode at half price; unchanged
   pages reuse stored facts. Each attempt writes scan_costs. ~US$0.006 per new store full scan, ~US$0.001 weekly.
3. Quality rule: quality_gate.py at the start of every views.yml run (new stores need 2 of 4 key facts; switches its
   own switch-offs back on when a later scan meets the rule).
4. Page data: web/scripts/build-views.ts (views.yml: after scans, every 6 h, on web/lib + web/scripts pushes) reads all
   stores in chunks, works out every page (lib/views.ts) and publishes web_views + web_site_index (publish retries on timeout).
5. Website: Next.js 15.5 in web/ on Vercel (au.sentientlogs.com), pages refresh hourly from page data.
Website pages: / (scroll-scene hero, live numbers, returns chart, industry tabs), /industries + /industries/[slug],
/sites + /sites/[domain], /compare, /changes, /promotions, /benchmarks, /payments(/[provider]), /tech(/[tool]),
/platforms(/[value]), /policies(/[value]), /pricing, /about, /contact, /opt-out, /privacy, /terms, /search, /llms.txt,
sitemap.xml, robots.txt (allows every crawler). /methodology and /explore/* redirect. Every overview/industry/store page:
dated key-fact sentence, FAQs with FAQPage data, "About our data" citation box, generated sharing image, structured data.
Header: live search-as-you-type for stores and industries (components/HeaderSearch.tsx). Compare picker: industries ->
first 50 stores -> typed search (components/SitePicker.tsx). Design: white pages, near-black buttons, yellow #FACC15,
one dark grey band per page (.h-break / .ov-dark), industry colours in lib/accent.ts.
Email: forms@sentientlogs.com sends via Resend; hello@sentientlogs.com forwards via ImprovMX (MX/SPF on Vercel DNS).
Database API returns at most 1,000 rows per request: anything that lists stores must page (ledger_scanner/db.get_all,
db.domains_due, build-views.ts allSites/inChunks). Before 30 Nov several readers didn't, see Status 30 Nov.

## 1 Dec 2026 (branch seo-fixes-counters; Rahul approved the database changes)
- db/015 current_facts: d.domain added to DISTINCT ON so a filter on domain OR domain_id uses the index (scanner's
  per-store read 9.1 s -> 13 ms; it was hitting the 8 s limit = the 57014 ingest/scan errors). Same rows (checked 160,288, 0 diff).
- db/016 site_counters + refresh_site_counters(), pg_cron 'refresh-site-counters' daily 19:15 UTC. Homepage strip
  (build-views.ts totals()) reads it; if missing it leaves the strip out (never 0 or made-up). Stores on the site only.
  "changes" = confirmed changes on the What-changed fact keys (was every change_events row incl. product counts: 9,521 vs 102).
  Homepage label now "confirmed changes". Other keys: stores_on_site, products_tracked, price_points.
- db/017 promo_rows_cache, refreshed hourly by pg_cron 'refresh-promo-rows-cache' (:07); web_promo_rows reads it,
  web_promo_rows_live has the original logic (service role). Calendar ~250 ms -> ~90 ms per request.
- Gap-filling scans: workflow inputs fill_gaps (FILL_GAPS=1: Sonnet picks pages when SOME core facts are missing, not only
  when none) and escalation_budget (ESCALATION_RUN_BUDGET_USD for the run). Pilot run 46646175131 on 45 stores.
- Homepage: own canonical ("/"), space between the two H1 lines (text read as "Intelligence.At").
- Search Console and Bing Webmaster Tools verified by Rahul (1 Dec).

## Missing facts (agreed 27 Nov 2026)
- Views fact_gaps, fact_gaps_summary, fact_coverage (db/009). After each scan: `select * from fact_gaps_summary;`
  and `select * from fact_coverage;` show which stores miss which key facts and why. Report these with scan results.

## Cost index (agreed 27 Nov 2026)
- Every scan attempt writes a row to scan_costs (AI tokens by model, pages, Firecrawl pages, runtime,
  conflicting facts, issues, outcome). A failed write fails the run (exit 4). Never rely on GitHub logs for costs.
- Prices, A$100/h labour rate, labour minutes per warning sign and the 1-100 scale live in
  cost_index_settings (one row). Scale: log, monthly A$0.05 = 1, A$50 = 100.
- When Rahul asks for the cost index: `select * from cost_index_industries order by median_index desc;`
  and `select * from cost_index_sites order by cost_index desc;` (typical month = avg full scan + 4.33 x avg weekly).

## Status (27 Nov 2026, evening)
- Stores: ~150 at the start of 27 Nov; +20 pet stores (ids 609-628; 17 read, The Vet Shed and Mad Paws refuse by
  terms, Waggly blocks); +183 stores across the other 8 industries (ids >628, drafted from knowledge without web
  searches to save Rahul's Claude usage; jewellery got 15 as it already had 38). The 183 are scanning in two batch
  runs (45960639175, 45960659695, US$4 cap each): expect some refusals (big chains) and some wrong domains to fix.
- Full scan 27 Nov of the original stores: 151 stored, 0 failed, ~US$1.32 AI for the day. Key facts found:
  returns window 99, change of mind 98, free-shipping minimum 82, delivery fee 80, BNPL 84 (of 151).
- Unreadable-store cleanup 27 Nov (17 stores): 9 now read (Firecrawl mode or www fix or corrected domain),
  wireless1/kohepets/milandirect switched off, snowys + healthylife + savour-life switched off by their own terms,
  still unreadable: myprotein.com.au (503 even via Firecrawl), anaconda.com.au (no answer).
- JavaScript sites + help centres (27 Nov): the 9 JS stores went from 36 missing key facts to 15 (Platypus, The
  Athlete's Foot, Chemist Discount Centre now 4/4). Zanui still empty even rendered. Freedom and Lyka now read
  from their Zendesk help centres. Pet coverage 48% -> 59% average key facts (10 -> 27 stores).
- Website changes 27 Nov:
  - Homepage hero "Type a store, see its profile" (StoreLookup) and the record look on every page (see below).
  - Compare: equal-width value columns with wrapping (table.cmp); picker list is a solid .picker-list (never
    see-through); Enter adds the highlighted / exact / first match even if typed before hydration; the box clears
    after each add (Rahul's latest call; earlier he wanted the term to persist) and the list stays open.
  - Payments (/payments overview: BNPL share, providers per store, sortable options table, BNPL by industry,
    providers offered together, recent changes), Platforms (/platforms), Policies (/policies); detail pages via
    lib/facetRoutes.ts; FacetIndex component for the platform/policy overviews.
  - Promotions: pill counts = stores with that offer type in the month/year being viewed (not live-now).
  - Sites filters labelled with KIND_SINGULAR (Technology, Policy). Methodology no longer mentions template wording.
  - About page: founder story removed (Rahul doesn't want one).
- Website look (27 Nov): the hero's "record" style across all pages (globals.css "the record look"): .card is a
  ruled section (ink top rule, no box), .kv rows use dotted leaders, .stat is a big-number strip, .band is the dark
  prompt (compare). No all-caps labels. Product name lives only in web/lib/brand.ts (BRAND) for the rename;
  the crawler name is separate (ledger_scanner/config.py USER_AGENT).
- SEO: app/sitemap.ts is generated automatically and refreshed hourly; lastmod = each store's last scan for
  store pages, the latest scan for list pages, STATIC_UPDATED (in sitemap.ts; bump it when editing them) for
  About/Contact/Methodology. Structured data (lib/schema.ts): Organization + WebSite with SearchAction on every
  page (layout); every page has its page type + BreadcrumbList; list pages an ItemList; store pages a ProfilePage
  with the store as OnlineStore (+ MerchantReturnPolicy from observed returns facts only); benchmarks a Dataset.
- Page data (27 Nov night, Rahul approved; db/010): no page downloads every store. web/scripts/build-views.ts (workflow
  .github/workflows/views.yml "page data": after each Scan run, every 6 h, on pushes to web/lib or web/scripts) loads
  everything once with the service key, works out each page with lib/views.ts (same logic the pages had) and calls
  publish_web_data (service role only) to replace web_views (one row per page + industry: home, feed:<ind>,
  industries, industry:<slug>, payments|tech|benchmarks|platform|policy|filters:<all|slug>, facet:<kind>:<value>,
  facets, counts, medians, compare) and web_site_index (one row per store: name, industry, tags like
  'payments:afterpay', table row, homepage record card). Pages read getView(key); stores tables are paged 50 at a
  time via web_site_list (components/StoreTable + Pager); store pages use web_site + web_promotions/web_changes for
  that domain and are built on first visit; compare uses web_sites_in; the homepage lookup and compare picker search
  as you type from the browser (lib/client.ts, publishable key); the promotions calendar and promotion search are
  worked out in SQL (web_promo_calendar, web_promo_search via web_promo_rows); homepage feed 50 items a page,
  calendar 100 rows a page. When page logic changes, change lib/views.ts and the page together; a push re-runs the
  builder. Local builds: dry-run the builder with LEDGER_FIXTURE_DIR=<dir> VIEWS_OUT=<dir>/views.json, then
  `LEDGER_FIXTURE_DIR=<dir> npx next build` (lib/fixture.ts stands in for the database). Stores never featured as
  examples are in the not_featured table (not in the public code). getSites()/web_sites is for the builder only.
- Build data (27 Nov, before page data): web_sites is >3 MB (over Next's 2 MB data cache), so lib/data.ts memoises each RPC per
  build worker/server instance and retries 5xx; without it every page refetched and Supabase timed out (57014),
  which failed the deploys of the /payments and /platforms changes. On the live site the memo lasts 5 minutes.
  Vercel's shared data cache kept serving an old 144-store web_sites copy (fresh >2 MB copies can't be stored):
  fixed by versioning the cache key (X-Ledger-Data header in lib/data.ts); bump it if a stale copy ever sticks.
  The site also drops empty list entries on load (lib/data.ts clean()), after null entries broke a deploy.
- Opt-out proposal (27 Nov, awaiting Rahul): robots.txt Disallow for our crawler = stop tracking (already works);
  removal of past data only after proof of control (code in /.well-known/ file or DNS TXT), checked automatically,
  confirmation sent to a role address (legal@/privacy@); email alone is never enough. Needs a schema change
  (approval) and the final crawler name. Rationale given: robots.txt is the industry norm; a narrow opt-out
  reduces disputes and blocking; lawyer review (item 15) should decide whether removal covers past data.
- 27 Nov night: goal 1,000 stores. Discovery 45982623141 found only 319 qualifying stores in the 5,385 untracked
  Tranco .au domains (strict filter); all scanned. Spot check showed ~25% wrong (incl. adult stores filed under
  baby-kids), so Haiku now makes the final call in discovery (discover_stores.judge) and a review run re-judged
  everything added since 10:00 UTC: 13 moved industry, 15 switched off (Pet City and Petso wrongly, restored).
  Adult/tobacco names (clubx, sexyland, naughtyboy, bintel) switched off. Tranco is exhausted for .au: more
  stores need another source (e.g. platform store lists or directories). Firecrawl credits ran out 27 Nov ~22:00
  (Rahul asked about buying more).
- Firecrawl out of credits (27 Nov, resets 23 Dec; Rahul declined the US$19 Smart Upgrade for now): on HTTP 402
  the scanner stops calling Firecrawl for the rest of the run (fetch.FIRECRAWL_OUT) and stores that needed it get
  the issue fetch.NEEDS_FIRECRAWL; rescan those when credits are back:
  `select distinct d.domain from scans s join domains d on d.id=s.domain_id where s.issues::text like '%needs Firecrawl%'`.
- Scaling to 5,000 stores (Rahul's goal, 27 Nov) hits limits: GitHub Actions minutes (solved: Rahul made the repo
  public 27 Nov, so minutes are free; nothing secret is in it, history checked; was a private repo, ~1,365 of the
  free 2,000/month used in Nov; batch mode idles while waiting so a store costs ~1-2 runner minutes), Supabase
  free 500 MB (67 MB at ~565 stores, raw_payload is most of it), Vercel (solved 27 Nov by page data, above), and a new store source (Tranco .au is used up; Common Crawl
  index next). Decisions put to Rahul 27 Nov.
- 28 Nov ~00:15 Adelaide: Rahul asked for as many quality stores as possible by morning at half price, with only
  ~US$7 Anthropic credit. Discovery run 46008912929: up to 800 stores, 8 batch scan runs capped at US$0.50 each
  (~US$4) + ~US$1 store checks, ~US$2 kept for the 30 Nov Cyber Monday scan. More stores need more credit.
  What happened: the 8 scans stopped at the start (first-round estimate $0.51 > $0.50 cap). The AI store check
  (discover_stores.judge) was failing silently: Haiku returned a thinking block first and thinking used up the
  60-token answer, so keyword guesses got in. Fixed (structured JSON answer, thinking off, retries; a store without
  a verdict is never added; failure reasons are logged). Re-check of the 800: 160 switched off (outside our industries
  / not shops), 73 moved industry; 591 confirmed stores scanning in 8 batch runs from 46029973464 ($0.60 cap each).
  Real cost of a new store's full scan: ~US$0.0063. Credit is nearly used up: Rahul must top up before the
  Mon 30 Nov 02:13 UTC weekly scan.
- Rahul's Claude usage was ~82% of his weekly limit on 27 Nov evening: prefer SQL and code over web searches,
  and keep checks compact. He'll upgrade Anthropic API / Firecrawl if needed: warn before limits are hit.
- Redesign 28 Nov (design canvas https://claude.ai/artifact/5ajzXhwy5ftzYLyLsTNGPC, board MainV2): white site, near-black buttons,
  yellow (#FACC15) = quoted/changed/paid. New Header (Insights menu) and one-row Footer for every page. Homepage rebuilt (app/page.tsx,
  app/home.css, components/home/*): scroll scene hero (phone -> 4 isometric layers, CSS view-timeline; phones/old browsers get the
  first frame), live numbers strip (home.totals from build-views), returns chart for the biggest industry (home.retHist), quote-to-fact
  and market-moves animations (example store "Linden Goods", no real store named), industry plates (lib/iso.ts), industry tabs,
  Locked placeholder (GA4 event locked_feature_click). The old activity feed moved to /changes; /pricing is a placeholder.
  Release flow (Rahul, 28 Nov): push work to a branch, send him the Vercel preview link; merge to main (= live) only when he says so.
  Released 28 Nov (night): homepage mobile work; industry pages (each industry's own plate, colour and a "what stands out"
  line from lib/views.ts standOut(); charts in components/charts.tsx; returns and promotions on dark grey bands); every stores
  table sorts by any column across the whole list (data.listSitesSorted, no DB change) with centred cells and a left first column;
  overview pages: Industries (scorecard from views.overview), Payments/Tech/Platforms/Policies via components/FacetOverview
  (views matrix:<kind>), Promotions and Benchmarks with a heat-map/headline; one dark grey band per page (.h-break / .ov-dark).
  Greyed-out Export buttons say "Coming early 2027" (components/ComingSoon). Previews that need new page data: run views.yml on the branch.
  Released 29 Nov: Stores list + store pages (industry plate header, lib/storeLine.ts sentence, comparison with industry medians,
  the record with highlighted quotes, change history on the dark band); What changed (/changes: feed summary from views feed:<scope>.summary,
  before -> after values via format.changeValues, "Key facts only" ?key=1); Compare (store cards with lines best, "where they differ most",
  median column when all stores share an industry, ?diff=1); Pricing (Free / Premium / Pro, prices "To be announced", no email signup
  until there's storage and a privacy policy). Table rows shade on hover (globals.css). "1,236 changes" in change_events includes the
  baseline reads; the site counts only confirmed post-baseline changes.
  Page data (29 Nov): web_sites timed out at ~1,500 stores, so build-views.ts lists domains (paged, 1,000 rows a request) and fetches
  stores 10 at a time via web_sites_in. If stores grow a lot more, page getPromotions/getChanges the same way.
- Methodology page removed 29 Nov 2026 (Rahul: how we collect and check facts is private IP; don't publish method details
  such as two AI reads, quote checks, "confirmed on the next scan" or model names anywhere on the site, 29 Nov). /methodology redirects to /about; opt-out, privacy and
  terms have their own pages (/opt-out, /privacy, /terms). Contact: hello@sentientlogs.com, Adelaide, ABN 35 340 346 478.
  Marketing emails (approved 29 Nov): the contact form has an unticked opt-in box; contact_messages.marketing_consent +
  consent_at record it (db/012), and the form email shows it. Any future form that collects an email needs the same box.
  Forms (29 Nov): contact + opt-out save to contact_messages, then email via Resend (app/api/contact/route.ts) when the
  Vercel settings RESEND_API_KEY and CONTACT_TO are set (CONTACT_TO = Rahul's forms inbox, kept out of this public repo;
  sender forms@sentientlogs.com needs the domain verified in Resend). Every "Suggest a site" submission is saved in
  site_suggestions with its outcome (db/011).
- Search + AI answers (29 Nov 2026): every overview/industry page has a dated "Key fact" sentence under the headline, a
  FAQ section with FAQPage data and an "About our data" box with a citation (lib/answers.ts writes them from views.overview,
  matrix:<kind> and counts; components/Answers.tsx renders them). Store pages get FAQs from their own facts. Generated
  sharing images (lib/og.tsx; opengraph-image.tsx at the root, industries/[slug], sites/[domain]), favicon (app/icon.tsx,
  apple-icon.tsx, "SL" mark until a logo), live /llms.txt (app/llms.txt/route.ts), /changes and /pricing in the sitemap.
  Organization data has logo + email; no address (Rahul, 29 Nov: add later). Never put method details in any of these.
- Homepage v2 "Questions" (FAQ) section: keep for now; Rahul will most likely ask to remove it before launch (28 Nov).
- Waiting on Rahul: privacy policy, terms, opt-out response time, a crawler contact email on sentientlogs.com
  (CRAWLER_CONTACT; not his personal one), a logo, lawyer review. (No founder story.)
- Scheduled: Mon 30 Nov Cyber Monday weekly scan (batch); 1 Dec monthly skipped; weekly 7/14/21/28 Dec;
  monthly from 1 Jan.
- Stores 28-29 Nov: discovery 46149955487 (28 Nov, first 12,000 Common Crawl sites, 901 found) and 46238013458 (29 Nov,
  skip=12000, 14,000 checked, 1,000 found of which 988 new). By 30 Nov: 3,266 stores in domains, 2,151 switched on
  (2,099 on the site), 557 off by the quality rule, 333 off by their own terms/robots, ~225 off for other reasons (outside
  our industries, adult, not shops, wrong domain). AI spend 29 Nov scans US$5.06.
- 1,000-row cap bug (found and fixed 30 Nov): domains_due, enabled_domains, discovery's tracked-store list and the quality
  gate read at most 1,000 rows. Effects: an --all run would have scanned only 1,000 of 2,151 stores (run.py --limit
  defaulted to 1000 too), full_scan_requested wasn't cleared for stores scanned through --domain-list, discovery re-found
  tracked stores. Fixed (paged reads, --limit 100000); flags cleared for stores with a stored full scan since 28 Nov
  (147 still flagged, the intended one-off). Page data: promotions/changes fetched 100 stores at a time and publish
  retried (both timed out at ~2,000 stores, 29 Nov).
- SEO/AEO release (29 Nov, live): see "Search + AI answers" above. Rahul still to: change sentientlogs.com/www redirects to
  permanent (308), confirm Vercel Firewall Bot Management doesn't challenge AI bots.
- Next store sources discussed 30 Nov: Chrome UX Report (CrUX, free, Australian origins with popularity rank) first;
  BuiltWith lists (US$295/month, check their licence: we're partly a competitor) only after; Cloudflare verified-bots
  application for SentientLogsBot (needs CRAWLER_CONTACT, Web Bot Auth signing) to read Cloudflare-protected stores;
  Firecrawl (resets 23 Dec) would add ~45 known stores plus an uncounted share of skipped JS/blocked homepages.
- Credit: Rahul topped up US$5 on 30 Nov (~US$8 before the Cyber Monday scan; scheduled runs cap at US$4).
- Batch budget (30 Nov): estimates now price output at 35% of max_tokens (batch.OUTPUT_SHARE; was 100%, ~2x real spend), and a
  round over budget sends the sites that fit, in order, instead of stopping the run (exit 3 still emails).
- Database size 30 Nov: 222 MB of the free 500 MB (observations 84 MB, scans 42 MB, products 34 MB). Watch growth after
  each weekly scan; options when near the cap: store only changed observations, trim old raw payloads, Supabase Pro.
- Weekly snapshots (db/013, Rahul approved 30 Nov): build-views.ts saves counts, medians, overview, industries and
  matrix:<kind> to web_view_snapshots under the week's Monday (UTC), overwritten within the week; service role only.
  Week 2026-11-23 = copy of the figures published before the 30 Nov Cyber Monday scan. Store counts grew a lot that
  week, so aggregate "since last week" moves partly reflect new stores: compare like-for-like or use change_events.
- Sharded scans (30 Nov): scan.yml's --all branch never passed $DRY, so scheduled runs ignored --batch (full price, one
  store at a time; a 2,151-store weekly job couldn't finish in 6 h). Now runs over every store are 4 matrix jobs
  (run.py --shard i/4, stable crc32 split), each with a quarter of the budget and --batch. Artifacts scan-output-<shard>.
  30 Nov: GitHub's Monday schedule didn't fire; the Cyber Monday weekly ran by hand (46343093454 cancelled after the
  bug was found, 121 stores stored; rerun 46353189406 sharded).
- Disk IO (30 Nov): Supabase warned the free compute's daily Disk IO budget was being used up (4 scan jobs writing at
  once + page-data rebuilds). Now 3 scan shards (2 would run past 6 h: round 2 took ~18 s a store, DB-bound),
  WARM_WORKERS 12, page data rebuilt after scans + once a day (19:41 UTC).
- Store only changes (db/014, Rahul approved 30 Nov; no trimming of old data): ingest_scan writes a new observation only
  when status/value differ from the latest row, else sets that row's last_seen_at; current_facts.observed_at =
  coalesce(last_seen_at, observed_at) ("last seen"); web_changes 'confirmed' uses it; scan_pages only stores changed
  "own:" fingerprints; raw_payload no longer repeats products and facts. Test 30 Nov (alemais.com full scan): 62 facts ->
  4 new rows + 58 refreshed, 0 page rows, raw copy 3.3 KB (was ~8.7 KB). DB 299 MB on 30 Nov; expect ~25-30 MB/week.
- What changed redesign (30 Nov, branch weekly-changes): only reportable changes (lib/format.ts changeGroup: Offers,
  Payments weekly; Shipping, Returns, Warranty, Loyalty, Technology monthly); counts/product lists/content stats are not
  shown. Offers = one row per store started/ended at its latest scan. Table with period tabs (this week/30/60 days),
  kind counts, industry + store filters. Payments now read on weekly scans too (scan.py, on main). Only confirmed
  changes show, so policy changes appear after the next monthly scan.
- What changed, final for now (30 Nov): summary in stores (ended offers; of those started new; other stores started;
  stores with policy changes; stores with payments/loyalty/tech changes), cards follow it, 'Worth knowing' call-outs,
  two charts, Kind + searchable Store filter, store-by-store table. 'How stores changed' grouped table removed (Rahul).
- Share icons (30 Nov, components/Share.tsx): copy link+text, LinkedIn, X, email, phone share sheet; on every Key fact,
  This week, homepage month snapshot, industry snapshot figures and About figures. Pushes a GA 'share' event to dataLayer.
- Safeguards (30 Nov): back-up crons Mon 04:13 and 1st 05:17 UTC run only if no scan.yml run (not cancelled) started that
  day; a coverage job after every all-stores run fails the workflow (GitHub emails Rahul) if <90% of switched-on stores
  got a scan_costs row (coverage_check.py).
- Next economy step: weekly promotion reads (homepage + promo pages) have no unchanged-page reuse yet.
- Later: country rules before going global (EU database right, privacy laws, currencies), refine the cost index
  labour estimates after a few weeks, update the spec doc with 27 Nov decisions (batch mode, unchanged pages,
  cost index, missing-facts check, schedule, Firecrawl mode, JS rendering, help centres), segments via an
  ANZSIC-based scheme (Rahul said no for now).
- Known gaps: JS-rendered prices (Goldmark, Prouds, Temple & Grace), Zanui, store finders, over-time charts
  (need more weeks of data), real domain + brand, placeholders (email, city, ABN, privacy, terms).
