# SEO010 — past papers found and quoted: missing-years section, normalisation and percentile explainers

## Why
Google's AI answer for "cat between 2008 and 17" cites Cracku, 2IIM and Bodhee Prep, not us, though we host the 2008 and 2017+ papers. On 29 Dec 2026 Google had indexed 138 of our pages and left 166 out (86 discovered and 66 crawled, not indexed); only 4 of 39 paper pages were in the index. We also had no page that answers the gap question, or the common "how does CAT normalisation work" and "how is CAT percentile calculated" questions.

## What
1. Paper pages: the description no longer says "CAT" twice, and the h1 carries the searched phrase ("CAT 2008 Question Paper with Solutions").
2. `/cat-prep/pyq`: a "Why there are no CAT papers for 2009–2016" section with a format timeline from 2008 to the latest year and FAQPage JSON-LD (`PyqFormatHistory`, data in `catFormatHistory.ts`).
3. `/cat-prep/cat-normalisation` and `/cat-prep/cat-percentile`: answer-first explainers built from the IIMs' CAT 2026 notes (Scoring and Equating Process, Scaled Score Calculation, Information Bulletin). No marks-to-percentile table (none is published; see SEO009).
4. Both explainers are in `sitemap.xml`, the HTML sitemap and `llms.txt`.

## Outside the code
Indexing requested in Search Console on 29 Dec 2026 for the CAT 2017 Slot 1 and 2, 2018 Slot 1, 2019 Slot 1 and 2, and 2024 Slot 1 papers; the new pages and `/cat-prep/pyq` after the deploy.

## Acceptance
- Each new page returns 200 with a self canonical, no noindex, and parseable JSON-LD (`npm run smoke:crawl`).
- Every number on the explainers and the timeline is traceable to an official note or is labelled as an illustration.
