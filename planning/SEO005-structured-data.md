# SEO005 — Structured data: Organization, Home crumb, LearningResource detail, PYQ and practice Quiz

## Goal
Finish the JSON-LD layer so search and answer engines can read the syllabus hierarchy, the past papers and the practice chapters. A status check against the live site found:

- No standalone `Organization` node. It only appears inline as `provider`.
- `BreadcrumbList` starts at "CAT Prep", with no Home crumb, and is missing from the 39 PYQ pages.
- `LearningResource` has no `educationalLevel` or `teaches`.
- Past-paper pages carry only a paper-level `FAQPage`; nothing marks the paper up as a quiz.
- Only Quant and the 3 verbal-ability chapters have a `Quiz`. RC and DILR pages have none. The existing `Quiz` says `educationalLevel: "graduate"`.

Practice solutions stay client-fetched from `/api/practice/.../solution`. This spec does not change that, so practice pages get chapter-level markup only, with no answers.

**What the markup is for.** Google phased out Practice Problem (Quiz) rich results in January 2026 (announced November 2025), retired its documentation, and the Rich Results Test no longer awards them. Google still documents Education Q&A (Quiz + Question + acceptedAnswer), but for flashcards, which past papers are not. So none of the `Quiz` markup here is aimed at a Google rich result. It is standard schema.org semantic markup that search engines and answer engines (LLMs) can parse, and it is judged on that: correct, matching the visible page, and cheap in bytes.

## Decisions
1. **One schema module.** The five inline `BreadcrumbList` blocks, the two inline `Quiz` blocks and `buildLearningResourceSchema` (in `nodeMetadata.ts`) all move to `src/lib/structuredData.ts`. Builders are pure and take `siteUrl` as an argument: `ENV` throws at import when env vars are missing, which would stop vitest importing them.
2. **Organization by `@id`.** The root layout emits one `@graph` holding `Organization` (`@id` = `<SITE_URL>/#organization`, `name`, `url` = `<SITE_URL>`, `sameAs` = the GitHub repo) and `WebSite` (`@id` = `<SITE_URL>/#website`, `publisher` → the organization). `sameAs` uses the repo URL the site already publishes as its "Source code" link (`GITHUB_URL` in `src/constants/contact.ts`); the project is open source and has no other public profiles. Pages refer to the organization as `{ "@type": "Organization", "@id": …, "name": "StudyNaksha", "url": <SITE_URL> }`. The name and url stay beside the `@id` because a reference to a node in another `<script>` block is not guaranteed to resolve, and a page read on its own should still name a complete provider. No `logo`: the repo has no logo asset in `public/`.
3. **Home crumb.** `buildBreadcrumbSchema` always puts `Home` (`<SITE_URL>`) at position 1 and renumbers the rest. Subject-level crumbs (e.g. "QA" between Home and a topic) are not added.

   **Every crumb URL must be a page that exists.** The live check found the existing practice crumbs pointing at `/cat-prep/practice/quant`, `/practice/quant/<topic>`, `/practice/varc` and `/practice/dilr` (all 404) and `/practice/varc/reading-comprehensions` (307). There are no such pages, so practice pages now crumb through the practice index only: Home > CAT Prep > Practice > the chapter or passage (named with its subject, e.g. "Quant: Averages", "DILR: Arrangements Set 2"). Trails come from three shared helpers (`catPrepCrumbs`, `practiceCrumbs`, `pyqCrumbs`) that read the paths from `src/constants/routes.ts`.
4. **Shared constants.** `educationalLevel` is `"Postgraduate Entrance Exam"`, defined once in `src/constants/structuredData.ts` and used by `LearningResource` and every `Quiz` (it replaces `"graduate"`). The organization name, the `@id` fragments, the language (`en-IN`) and the exam name `"CAT Exam"` live there too.
5. **`teaches`** is the page's own subject: the node title (topic/subtopic), the chapter name (Quant, verbal chapters, DILR), `"Reading Comprehension"` (RC), and, for a past paper, the full names of the sections the paper actually has questions in (not a fixed three).
6. **One `Quiz` builder, paper/chapter level everywhere.** `buildQuizSchema` emits `name`, `description`, `url`, `about` (the exam), `educationalLevel`, `teaches`, `inLanguage`, `isAccessibleForFree`, and `provider`. It is used by all 95 practice pages and all 39 PYQ pages. It never emits `hasPart`, `Question`, `acceptedAnswer`, `suggestedAnswer` or `answerExplanation`; a test asserts that.
7. **Why PYQ pages get no per-question markup.** Per-question `Quiz` markup was considered and dropped. The explanation text would be duplicated in the JSON-LD on pages that are already about 570 KB (the largest paper has 185 questions); RC and DILR questions would need their passage linked or repeated; and with Google's Quiz rich results retired there is nothing to gain for it. The solutions are in the page's `<details>` HTML, where crawlers already read them. The PYQ pages keep the paper-level `FAQPage` from SEO003 and gain a `BreadcrumbList` and the paper-level `Quiz`.
8. **PYQ description is shared.** The paper page's meta description is built in one place and used by both `generateMetadata` and the `Quiz`, so they cannot drift.

## Files affected
- `src/constants/structuredData.ts` — **new**: `EDUCATIONAL_LEVEL`, organization name, `@id` fragments, crumb names, language, exam name.
- `src/lib/structuredData.ts` — **new**: `buildSiteSchema` (Organization + WebSite graph), `buildOrganizationRef`, `buildBreadcrumbSchema`, `buildLearningResourceSchema` (moved; gains `educationalLevel`, `teaches`, `provider` by `@id`), `buildQuizSchema`.
- `src/app/cat-prep/lib/nodeMetadata.ts` — `buildLearningResourceSchema` removed; header comment updated.
- `src/app/layout.tsx` — `websiteSchema` replaced by `buildSiteSchema`.
- `src/app/cat-prep/[topic]/page.tsx`, `src/app/cat-prep/[topic]/[subtopic]/page.tsx` — shared breadcrumb and learning-resource builders; `teaches` = node title.
- `src/app/cat-prep/practice/quant/[topic]/[chapter]/page.tsx` (22 pages), `…/varc/[chapter]/page.tsx` (3), `…/varc/reading-comprehensions/[rcNumber]/page.tsx` (50), `…/dilr/[chapter]/[setNumber]/page.tsx` (20) — shared builders; RC and DILR gain `Quiz`; 95 pages in all.
- `src/app/cat-prep/pyq/[paperSlug]/page.tsx` (39 pages) — `BreadcrumbList` (Home > CAT Prep > Past papers > paper) and the paper-level `Quiz`, next to the existing `CitationAnchor` `FAQPage`.
- `src/__tests__/structuredData.test.ts` — **new**.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] Every page's HTML has one `Organization` node with `@id` `<SITE_URL>/#organization`, `url` and `sameAs` (the GitHub repo), in the same block as `WebSite` (which names it as `publisher`). No page has a second standalone `Organization`.
- [ ] Every `BreadcrumbList` on topic, subtopic, practice and PYQ pages starts with `Home` at position 1, with positions consecutive.
- [ ] Every `LearningResource` has `educationalLevel: "Postgraduate Entrance Exam"`, a non-empty `teaches`, `isAccessibleForFree: true`, and `provider` carrying the organization `@id`.
- [ ] All 39 PYQ pages carry the existing `FAQPage`, a `BreadcrumbList`, and a paper-level `Quiz` that the Schema.org validator accepts with no errors.
- [ ] All 95 practice pages carry `BreadcrumbList`, `LearningResource` and a chapter-level `Quiz`.
- [ ] No `Quiz` anywhere contains `hasPart`, `acceptedAnswer`, `suggestedAnswer` or `answerExplanation`.
- [ ] No `"graduate"` `educationalLevel` and no inline `{ "@type": "Organization", name: "StudyNaksha", url }` object remains in `src`.
- [ ] The visible UI is unchanged, and CI (lint, types, tests, build) passes.

## Test plan
- **Unit (`structuredData.test.ts`):** `buildSiteSchema` has one Organization with `url` and `sameAs`, whose `@id` the WebSite `publisher` references; `buildBreadcrumbSchema` puts Home first and renumbers; `buildLearningResourceSchema` has `educationalLevel`, `teaches`, `isAccessibleForFree` and a `provider` `@id`; `buildQuizSchema` has every listed property and none of the answer keys above.
- **Local:** `npm run build`, `npm run start`, then for one page of each kind (home, topic, subtopic, Quant, verbal chapter, RC, DILR, PYQ) `curl -s <url>` and extract the `application/ld+json` blocks. Check types and counts against the criteria above, and that `grep -c acceptedAnswer` is `0` on every page.
- **Validators (after deploy to staging, pasting the page source):** Schema.org validator on one page per type, checking that the JSON-LD parses and every property exists on its type. The Rich Results Test is not part of this plan for `Quiz` (see Goal); it is still useful for `BreadcrumbList` and `FAQPage`, so run it on one subtopic page.
- **Edge cases:** a topic with no description in `description.json`; the home page, which gets the site graph but no breadcrumb.

## Correction after release
The first release put `numberOfQuestions` on every `Quiz`. The Schema.org validator rejected it ("not recognized … for an object of type Quiz"), so it was removed from all 134 pages; past-paper, Quant and verbal-chapter descriptions still state the count in text.

## Out of scope
- Per-question `Quiz` markup on PYQ pages, and linking RC/DILR passages to their questions (see decision 7).
- Server-rendering practice solutions. They stay client-fetched from `/api/practice/.../solution`, and practice pages carry no answer markup.
- `logo` on the Organization.
- A subject-level breadcrumb ("QA") between Home and the topic.
- `FAQPage` changes (SEO003) and the `/cat-prep/practice/pyq-by-topic` picker, whose questions load on the client.
- Mock, analysis, review and Daily Dose pages.
