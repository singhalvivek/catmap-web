# SEO013 — one indexable page per past-paper topic

## Why
SEO012 §4–5 item 1: /cat-prep/practice/pyq-by-topic held all 40 catalog topics behind `?topic=&year=` query strings, every one canonical to the hub. Google saw one page of about 1,000 words, so searches like "cat time speed distance previous year questions" had nothing of ours to rank.

## What
- `/cat-prep/practice/pyq-by-topic/{topicSlug}` for every `PYQ_TOPICS` entry, static (`generateStaticParams`, no revalidate, like the paper pages). Title and h1 "CAT {Topic} Previous Year Questions ({first}–{last}) with Solutions", the years being the topic's first and latest with a question inside `PYQ_TOPIC_YEARS`, so a new exam year needs only the paper constants.
- Page 1: an answer-first overview and 3–4 FAQs built from the counts (`buildPyqTopicAnchor`, FAQPage JSON-LD through `CitationAnchor`), a year × slot count table whose counts link to the page holding those questions, an umbrella's own topics with their counts, and links to the lesson, the practice chapter (`PYQ_TOPIC_PRACTICE_CHAPTER`), the umbrella, the hub and the papers.
- Every question of the topic, newest paper first, through the existing `PyqTopicSet` / `PyqQuestionList` (answer and explanation in a closed `<details>`). Each question is labelled with its paper ("CAT 2024 Slot 1 · Q37") and links to its anchor on the paper page.
- Pages of whole papers, at most 40 questions (`PYQ_TOPIC_PAGE_QUESTIONS`): page 1 has no number, later pages are `/page/{n}` segments so they stay static. Each page canonicalises to itself; the pager links every page by number, with `rel` prev/next.
- Umbrellas (Arithmetic, Algebra, Geometry, Modern Math, Verbal Ability) get full question pages too, plus a table of their topics. Their tag also covers questions filed under no subtopic, which a hub-only page would drop, and "cat arithmetic pyq" is a search of its own.
- BreadcrumbList (CAT Prep › Practice › Past-paper questions by topic › Topic [› Page n]) and a Quiz node per page.
- The hub's topic table and the weightage guide link to the topic pages; the picker is unchanged. Sitemap (page 1 of each topic with a question), the HTML sitemap and llms.txt list them.

## Acceptance
- Each topic page's HTML has its h1, the count table, the FAQ JSON-LD and every question text of the page with its answer inside `<details>`.
- `sitemap.xml` lists one URL per topic with questions; no numbered page and no `?topic=` URL.
- `npx tsc --noEmit` and eslint pass; CI runs the unit tests (`pyqTopics.test.ts`, `citationAnchor.test.ts`).
