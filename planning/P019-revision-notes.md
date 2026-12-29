# P019 — Revision notes on every learning page, and "Concept behind" on every past-paper explanation

## Goal
A last-night revision sheet, like the "CAT 2026 – Last-Night Revision Notes" doc the user shared, but built into StudyNaksha and grounded in our own data:
- Every learning-page subtopic gets short revision notes: the rules, formulas and approaches that decide CAT questions.
- Every past-paper question's explanation shows the "Concept behind" it, linking to those notes.
- Each rule shows where it was asked, with links to those exact questions.
- The notes print cleanly as a revision sheet.

## Data (2019–2025, all 20 papers)
- 1,430 questions with explanations: 476 QA, 448 DILR (about 90 sets) and 506 VARC (348 in reading passages, 158 verbal ability).
- They were exported read-only from `cracku_pyq_questions` and `cracku_pyq_comprehensions`.

## Decisions (agreed 29 Dec 2026)
1. **Where.** The notes live on the existing subtopic learning pages (`/cat-prep/[topic]/[subtopic]`); no new routes. "Concept behind" appears inside the opened explanation of a past-paper question, wherever the question carries its past-paper id. Print is a button on the learning page plus a print stylesheet.
2. **All three sections, from the last 7 years.**
   - Each rule is derived from the questions that actually appeared.
   - Every one of the 1,430 questions is linked to 1–3 rules (`QuestionConcept`).
   - The "Asked in" chips are computed from those links, so they stay exact as content changes.
3. **Static JSON, no backend** (per CLAUDE.md), with notes and links in one file per group under `src/app/cat-prep/revision/`:
   - notes: `notes/<group>.json`, arrays of `SubtopicRevision`;
   - links: `concepts/<group>.json`, arrays of `QuestionConcept`;
   - contract: `models/revision.ts`.
   The pages stay statically generated, with the notes rendered on the server for search engines.
4. **Six content groups, written in parallel:**
   - QA arithmetic;
   - QA algebra, with progressions;
   - QA number system, geometry and modern maths;
   - DILR;
   - VARC reading comprehension;
   - VARC verbal ability and critical reasoning.
   One more agent builds the site code against the contract. A shared brief and a validator enforce the format: rule ids `<subtopicId>-<slug>`, plain-text bodies, TeX only in formulas, 1–3 rules per question, and every question linked.
5. **Accuracy and originality.**
   - Every formula is re-derived and every example recalculated.
   - Examples use the writer's own numbers; RC and VA examples use mini passages written for the purpose. Nothing is copied from cracku's explanations or the shared doc.
   - An independent review checks the maths and content before merging.
6. **Print.** "Print notes" prints the subtopic's notes as a clean sheet: no navigation or progress UI, and no rule broken across a page.

## Acceptance criteria
- All 61 subtopics have notes with a summary and 3–14 rules each; rule ids are unique.
- All 1,430 questions are linked to existing rules; "Asked in" chips open the right question on the paper page.
- "Concept behind" shows on paper pages and PYQ-by-topic explanations, and in the PYQ mock review where ids match.
- The learning pages stay statically generated, with no hydration warnings, and MathJax renders formulas in light and dark theme. The layout works at 360px.
- Printing a learning page gives a clean revision sheet.
- Integrity tests pass: unique ids, every linked rule exists, every paper is known.

## Test plan
- The validator on each group's files, and integrity tests in `src/__tests__/revision.test.ts`.
- `npx tsc --noEmit -p .`, eslint, `npx vitest run`.
- Local dev: a learning page from each section, a paper page's explanations, print preview, phone width, dark theme.
- An independent maths and content review of the notes, and a code review.
