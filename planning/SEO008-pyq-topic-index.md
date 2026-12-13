# SEO008 — Server-rendered PYQ topic index

## Goal
`/cat-prep/practice/pyq-by-topic` with no query string shows only the picker: chips with live counts, driven by client state. Crawlers and LLMs reading that page cannot see in plain terms which topics the past papers cover, or how often each one has come up. The page already loads the per-topic, per-paper counts on the server (`fetchPyqTopicPaperCounts`). This item renders them, in the initial HTML, as a table: every catalog topic, grouped by section and group, with its total over the offered years, its count for each year, and a plain link to its questions.

## Decisions
1. **No new query.** The table reads the counts the picker already gets (`countsByYear(fetchPyqTopicPaperCounts())`, cached for an hour). The aggregate is computed once in `page.tsx` and passed to both.
2. **Pure, exported helpers in `src/lib/pyqTopicQuery.ts`**, so the SEO009 guide ("CAT syllabus & topic-wise weightage") can reuse them:
   - `topicCountForYears(counts, slug, years)`: a topic's total over some years. The picker had its own copy (`countFor`), which now uses this one.
   - `pyqTopicGroups(section)`: a section's topics under their groups, in catalog order. The picker had its own copy (`groupsOf`), which now uses this one.
   - `pyqTopicYearTable(counts, years = PYQ_TOPIC_YEARS)`: `{ years, sections }`, where sections → groups → rows of `{ topic, byYear: { year, count }[], total }`. The table reports the years it used, so headers and cells come from one source.
3. **Reusable server component** `src/app/cat-prep/components/PyqTopicIndex.tsx` takes only `counts`. It renders one table per section. Nothing in it is specific to SEO009 or to this page.
4. **Where it goes, and when.** Below the picker, and only while no question set is showing (no topic, or a topic with no years). The picker stays first because it is the page's job. The table explains the counts that the chips show and gives a no-JavaScript route to every topic. Once a set is showing, the page is about that set, and the table would only push about 40 rows of numbers under it. The canonical URL is the bare page, which always has the table, so nothing is lost for crawlers.
5. **Links.** Each topic name links to `pyqTopicHref(slug, PYQ_TOPIC_YEARS)`, the same URL the form submits for that topic over every offered year. It opens straight onto the questions, not onto a picker that is still waiting for years. It is a `next/link` with `prefetch={false}` (it renders as a plain `<a href>`) so that about 40 links in view do not fire 40 prefetches. The year cells are plain numbers, not links, to keep the HTML small.
6. **Umbrella rows are not summed.** "All Arithmetic" counts the same questions as Percentages, Profit & Loss, and so on, so the table has no section or group totals. The intro says that an "All" row covers every question under its heading, so it is not the sum of the rows below it.
7. **Markup.** A `<table>` for each section, with `thead` column headers (`Topic`, `Total`, then the years, newest first). Each group is a `<tbody>` headed by a `th scope="rowgroup"`, and each topic is a `th scope="row"`. Each table and its focusable `role="region"` scroll wrapper are both labelled by the section heading. The topic column is sticky. The page itself never scrolls sideways at 360px. Colours come only from theme tokens (`--ink`, `--ink-faint`, `--rule`, `--paper`), so the dark theme works.
8. **No `ItemList` JSON-LD.** Every topic URL is a query-string selection whose canonical is the page itself. An `ItemList` of URLs that all canonicalise back to the page holding the list says nothing a crawler can use, and it would just repeat the visible table. It can come back with per-topic indexable URLs (see Out of scope).

## Files affected
- `planning/SEO008-pyq-topic-index.md`: **new**, this spec.
- `src/lib/pyqTopicQuery.ts`: `topicCountForYears`, `pyqTopicGroups`, `pyqTopicYearTable` and their types; header updated.
- `src/app/cat-prep/components/PyqTopicIndex.tsx`: **new** server component.
- `src/app/cat-prep/practice/pyq-by-topic/page.tsx`: computes the counts once and renders the index section when no set is showing.
- `src/app/cat-prep/practice/pyq-by-topic/PyqTopicPicker.tsx`: uses the shared `topicCountForYears` and `pyqTopicGroups`, in place of its local copies. No change in behaviour.
- `src/app/naksha-practice.css`: index styles.
- `src/__tests__/pyqTopics.test.ts`: tests for the three helpers.

## Acceptance criteria
- [ ] `curl /cat-prep/practice/pyq-by-topic` (no JavaScript) returns HTML holding every topic in `PYQ_TOPICS`, each with its total, one count per offered year, and an `<a href="/cat-prep/practice/pyq-by-topic?topic=<slug>&year=…">`.
- [ ] The counts match the picker's chip counts for "all years".
- [ ] Following a topic link shows that topic's questions over every offered year.
- [ ] With a set showing (`?topic=arithmetic&year=2023`) the index is not rendered, and the set and picker behave as before.
- [ ] At 360px wide the page has no horizontal scroll. The table scrolls inside its box with the topic column fixed.
- [ ] Light and dark themes are both legible.
- [ ] Canonical unchanged. No new Mongo query.
- [ ] lint, typecheck, tests and build pass.

## Test plan
- **Unit:** `topicCountForYears` (sum, unknown topic, no years); `pyqTopicGroups` (group order, catalog order); `pyqTopicYearTable` (every topic once in section order, `byYear` in the order asked, `total`, zeros when there are no counts, defaults to every offered year).
- **Local:** `npm run build && npx next start`. Then `curl` the bare page and grep for topic names, `<table`, and `?topic=` links. `curl ?topic=arithmetic&year=2023` and check that questions render and the index does not.
- **Browser:** 360px and desktop, light and dark. Keyboard-scroll the table region. Click a topic and land on its set.

## Out of scope
- Per-topic indexable URLs (for example `/cat-prep/practice/pyq-by-topic/<slug>`). That needs a new route and is a separate item. `ItemList` JSON-LD can follow it.
- The SEO009 weightage guide. It reuses `pyqTopicYearTable` and `PyqTopicIndex` but is built separately.
- Per-year links in the table cells.
- The 109 untagged DILR questions (see P007).
