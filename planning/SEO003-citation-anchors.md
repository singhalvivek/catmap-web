# SEO003 — Citation anchors: answer-first overview and FAQ on topic, subtopic and past-paper pages

## Goal

Students ask answer engines things like "what comes before Quadratic Equations for CAT" or "what is in CAT 2024 Slot 2". Engines cite pages that open with a short, direct, structured answer. Give each of the 11 topic pages, 61 subtopic pages and 39 past-paper pages a visible answer-first block: a 40–60 word overview and a 4-question FAQ in plain `<details>`/`<summary>` server-rendered markup, with matching `FAQPage` JSON-LD.

## Current state (checked)

- Topic and subtopic pages render `RoadmapContent` (client component) with the hero, then the route/strip map. `NodeContent` sits below, in `beforeFooter`. Nothing answer-shaped appears first.
- Past-paper pages open with a header (`{n} questions…`) then `PyqPaperReader`. No overview, no FAQ.
- `how-to-prepare` already renders FAQs as `<details className="guide-faq">`; the styles exist in `globals.css` and are reused.
- Facts available in the repo: subtopic order and parent (`data.json`), one-line descriptions (`description.json`, 53 of 61 subtopics), lesson-link counts (`ALL_RESOURCES`), practice totals (`PRACTICE_SUBJECTS`), paper list and year span (`PYQ_PAPERS`), per-paper section and question counts (`fetchPyqPaperSolutions`).

## Decisions

1. **No invented numbers.** Overviews use only figures derived from repo data: position in the sequence, sibling titles, lesson-link count, paper and chapter totals. Weightage is measured, not estimated: a one-off count, run against the Mongo past-paper questions, of how many questions in the latest three exam years (2023–2025, 9 papers) carry each syllabus node's topic tags, kept as constants in `src/constants/topicWeightage.ts`; the counting script was not kept. A test fails when a newer exam year joins the archive, as the prompt to recount. It covers 30 nodes (topics and subtopics with a clean one-to-one tag); Modern Maths, Critical Reasoning, Functions, Probability and the chart subtopics have no matching tag and get no figure. This adds a 5th FAQ ("How often does X appear in CAT?") to those nodes, so FAQs are 4, or 5 where a count exists. The answer states the count, the section total and that tags are a guide, not a forecast.
2. **Sign-in claims are corrected.** The suggested copy says the timed exam view works without an account and that lesson completion is saved by optional sign-in. In the code, the mock is gated behind sign-in (G001 kept that on purpose) and `updateProgress` returns `false` when signed out. Copy says: reading lessons, practice questions and past papers needs no account; saving subtopic completion and taking the timed mock need Google sign-in.
3. **Prerequisite = the site's own order.** "Study it after X" is stated as "follows X in the StudyNaksha sequence" (from `order_index`), not as an academic prerequisite.
4. **One builder, one renderer.** Visible text and JSON-LD come from the same object, so they cannot drift.
5. **claude-blog is not added.** CLAUDE.md forbids new dependencies without discussion, and the copy is templated from repo data, which keeps all 111 pages consistent and checkable by test.

## Changes

1. **`src/lib/citationAnchor.ts`** (new): pure builders `buildTopicAnchor`, `buildSubtopicAnchor`, `buildPyqAnchor` returning `{ heading, overview, links, faqs }`; `wordCount` and the 40/60 bounds exported as constants. Year gaps in the archive are derived (`1992 to 1995 and 2009 to 2016`), not written down.
2. **`src/app/components/CitationAnchor.tsx`** (new, server component): `<section>` with the overview, a short related-links row, the FAQ as `<details class="guide-faq">` and the `FAQPage` JSON-LD via `JsonLd`.
3. **`RoadmapContent.tsx`**: new optional `aboveSurface` slot rendered straight after the hero, so the block sits above the roadmap without making the client component own the content.
4. **Topic, subtopic and PYQ `page.tsx`**: build the anchor and pass it in.
5. **`naksha-guide.css`**: `.nk-anchor` layout styles (reuses `guide-faq`).
6. **`src/__tests__/citationAnchor.test.ts`** (new): every one of the 61 subtopic overviews is 40–60 words; every topic and subtopic anchor has 4 FAQs; figures in the copy match `HOME_COUNTS`/`PYQ_PAPERS`; the year-gap string is correct; a synthetic paper builds a PYQ anchor in range.

## Files affected

- `src/lib/citationAnchor.ts` (new)
- `src/app/components/CitationAnchor.tsx` (new)
- `src/app/cat-prep/components/RoadmapContent.tsx`
- `src/app/cat-prep/[topic]/page.tsx`
- `src/app/cat-prep/[topic]/[subtopic]/page.tsx`
- `src/app/cat-prep/pyq/[paperSlug]/page.tsx`
- `src/app/naksha-guide.css`
- `src/__tests__/citationAnchor.test.ts` (new)
- `src/constants/topicWeightage.ts` (new)
- `planning/00-index.md`

## Acceptance criteria

- [ ] Each subtopic page's HTML (no JS) contains a 40–60 word overview and 4 `<details>` questions before the route map.
- [ ] Topic and past-paper pages carry the same block, with figures matching the repo and, for papers, the page's own question counts.
- [ ] `FAQPage` JSON-LD questions and answers equal the visible text.
- [ ] No sentence claims a CAT weightage or question count per topic.
- [ ] No page says the timed mock or completion tracking works without sign-in.
- [ ] CI passes: lint, typecheck, tests, build.

## Test plan

- Unit: `npm test` (new `citationAnchor.test.ts`), run by CI on the PR.
- Manual after build: `curl` one topic, one subtopic and one paper page and grep for `guide-faq` and `FAQPage`.
