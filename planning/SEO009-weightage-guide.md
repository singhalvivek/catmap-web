# SEO009 — CAT syllabus and topic-wise weightage guide

## Goal
"CAT syllabus", "CAT topic-wise weightage" and "most important topics for CAT" are high-volume queries that answer engines handle by quoting one clear table. StudyNaksha already holds the data behind that table: every past-paper question from 1990 to 2025 is tagged by topic, and SEO008 adds a topic × year count to `/cat-prep/practice/pyq-by-topic`. This item publishes one guide page that answers the question directly from that data. Each row links into the syllabus tree and the PYQ-by-topic practice.

The other guides proposed with this one are dropped or deferred:
- **CAT score vs percentile trends (2020–2025):** deferred. The repo has no sourced score-to-percentile data. `src/constants/catPercentiles.ts` is a modelled curve labelled "estimated", and IIMs do not publish official tables. Publishing trends would mean inventing figures, which SEO003 rules out. Revisit if a sourced table is added to `PUBLISHED`.
- **How to prepare for VARC / DILR / QA in 6 months:** not needed. `/cat-prep/how-to-prepare` already covers phases, section requirements and score targets. Extending that page is better than a near-duplicate.

## Depends on
SEO008 must merge first. This page reuses its topic × year aggregation helper in `src/lib/pyqTopicQuery.ts` and its table component. It must not get a second counting path.

## Decisions
1. **Route:** `/cat-prep/syllabus-weightage` (constant in `src/constants/routes.ts`). It is a server component, rendered with the same revalidation as the PYQ-by-topic page.
2. **Answer first:** a 40–60 word summary under the `h1` gives the three sections, the question count per section over the `WEIGHTAGE_YEARS` window (`SECTION_QUESTIONS`; the repo holds no per-year section totals, and the window matches the SEO003 FAQs), and the most-tagged heading in each section. All of these figures are computed, never typed. The summary and FAQs reuse `CitationAnchor` with a new `buildWeightageAnchor` in `src/lib/citationAnchor.ts`, so they sit directly under the header, above the tables.
3. **Tables:** one per section (QA, DILR, VARC). Each row shows the topic, its tagged questions in the `WEIGHTAGE_YEARS` window, its share of `SECTION_QUESTIONS`, and its count in each year offered. Topics are ordered by recent count (`pyqSectionWeightage`, built on `pyqTopicYearTable`). The topic name links to its syllabus node where `PYQ_TOPIC_NODE` (in `topicWeightage.ts`) maps one and is plain text otherwise; every row has a "Practise <topic> questions" link to its `?topic=` selection. "All" rows overlap their subtopics, so shares are never summed.
4. **Two windows, labelled:** "last 3 years" uses `WEIGHTAGE_YEARS` (the same window as the SEO003 FAQs, so the two pages cannot disagree), and the per-year columns use `PYQ_TOPIC_YEARS`. The page states which papers were counted and that the tags come from the archive's topic tagging.
5. **What it does not claim:** no predictions ("will come this year") and no difficulty ratings. It only presents counts that the repo can reproduce.
6. **FAQ:** 3–4 `<details>` questions built from the same figures. Examples: "Which QA topic has the most questions?" and "How many RC questions appear per paper?". Matching `FAQPage` JSON-LD comes from the existing builders, alongside `BreadcrumbList` and `LearningResource` from `src/lib/structuredData.ts`.
7. **Linking in:** add the page to `sitemap.ts`, `public/llms.txt` (`crawlers.test.ts` asserts it is listed and that its year range matches `WEIGHTAGE_YEARS`), the HTML sitemap and the how-to-prepare guide's "sections" station (markup in `how-to-prepare/page.tsx`). The smoke-crawl sampler treats the path as an app section, not a syllabus topic, and samples it as its own kind.

## Files affected
- `src/app/cat-prep/syllabus-weightage/page.tsx` — **new** route.
- `src/constants/routes.ts`, `src/app/sitemap.ts`, `src/app/sitemap-page/page.tsx`, `public/llms.txt`, `src/app/cat-prep/how-to-prepare/page.tsx` (one link), `src/constants/topicWeightage.ts` (`PYQ_TOPIC_NODE`), `scripts/lib/crawlChecks.mjs` (sampler).
- `src/app/cat-prep/components/WeightageTable.tsx` — **new** ranked table, styled with the `np-topic-index` classes.
- `src/lib/pyqTopicQuery.ts` — reuse only; new pure helpers (share of section, ranking) live here with tests.
- `src/__tests__/` — helper tests; llms.txt test if needed.

## Acceptance criteria
- [ ] The raw HTML of `/cat-prep/syllabus-weightage` contains the summary, three section tables, the FAQ and the JSON-LD, without client JS.
- [ ] Every figure on the page traces to a helper over the PYQ data or `topicWeightage.ts`. A test checks that the summary's section totals equal `SECTION_QUESTIONS`.
- [ ] Every topic row links to an existing syllabus node or `pyq-by-topic` selection, with no 404s (checked with `npm run smoke:crawl` and a link check).
- [ ] The page is in the sitemap and in `llms.txt`, has a self canonical, and passes the Schema.org validator with 0 errors.
- [ ] Works at 360 px with no horizontal page scroll, and in dark theme.
- [ ] Lint, types, tests and build pass.

## Test plan
- Unit: ranking and share helpers, the summary figures against `SECTION_QUESTIONS`.
- Local: `npm run build && npm run start`, then `curl` the page and grep the summary, a table row and `application/ld+json`.
- After deploy: `npm run smoke:crawl https://studynaksha.com`, the Schema.org validator, then submit the URL in Search Console (URL inspection, request indexing) and ping IndexNow (SEO007).

## Consistency with SEO003 (checked 2026-12-13)
The page counts come from MongoDB (`fetchPyqTopicPaperCounts`); the SEO003 FAQs read the hand-kept `NODE_WEIGHTAGE`. A one-off check of the built page against live data compared the `WEIGHTAGE_YEARS` count of every `PYQ_TOPIC_NODE` topic (26) with `NODE_WEIGHTAGE[node].questions`: 0 mismatches, including node 35 vs progressions, node 54 vs All Verbal Ability and node 44 vs routes-and-networks. The largest recent count in each section (QA 79, DILR 35, VARC 144) is below `SECTION_QUESTIONS`. A unit test also asserts that shares computed from `NODE_WEIGHTAGE` never exceed 100%. Nothing ties the two sources at build time, so recount and rerun this check when `WEIGHTAGE_YEARS` moves or the topic tags change.

## Out of scope
- The score-vs-percentile guide (see Goal) and any predicted weightage.
- Per-topic indexable PYQ pages (`/pyq-by-topic/<slug>`), a separate item.
- Changing the SEO003 FAQs or `topicWeightage.ts` counts.
