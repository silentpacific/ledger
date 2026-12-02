# SentientLogs writing guide (agreed with Rahul, 2 Dec 2026)

Voice: **the plain-spoken expert.** Confident, short sentences, numbers first, a dry line now and then. Not a
consultant (no "heterogeneity", "leverage", "verticals"), not a teenager (no hype, emojis, "feral").

Reports are **neutral data reports**. Opinions only after Rahul has seen and approved them.

1. Lead with the finding, not the method. Each section's first sentence is the thing worth knowing.
2. One number per sentence. Two numbers -> two sentences.
3. Plain words: "cheaper", not "price-reduced"; "stores", not "retailers" or "merchants".
4. A human line now and then, never a joke. Dry, observational, Australian understatement.
5. Restraint: no exclamation marks, no "shocking", no emojis. A surprising number does the work.
6. Say what you don't know, plainly, in a "What we can and can't say" section.
7. Name stores when the data does (Rahul approved naming in reports, 2 Dec 2026).
8. Write for someone in retail: don't explain what free shipping is.
9. End sections on what it means, not a summary.

Never publish method details (models, two reads, quote checks): see CLAUDE.md, 29 Nov 2026.

## Building a report page
- Freeze the numbers: a SQL file in db/reports/, its output in web/data/reports/, never edited after publishing.
- Every chart's numbers also appear in the server HTML as sentences or a table (AI crawlers don't run scripts).
  Interactives (web/components/report/*) are layers over that text, never the only place a number lives.
- Each key figure gets a CiteCard (copy citation, share, embed for charts). Data download under CC BY 4.0.
- Structured data: Article + Dataset (+ FAQPage). Add the report to /reports, app/sitemap.ts and llms.txt.
