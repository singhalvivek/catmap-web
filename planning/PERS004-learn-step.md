# PERS004 — Learning in the plan, not only practice

## Goal

Up next only ever sent the student to questions. The site already has lessons:
- 35 Quant video series plus notes on the syllabus subtopic pages;
- DILR and VARC videos and notes.

The plan ignored them, and it never knew whether a student had studied a topic. This spec adds a **learn → practice → re-try** loop per topic.

User decisions (2026-12-26):
- A new topic asks "Learn it first" or "I know this".
- A lesson counts as done when the student taps **Done, start practising**, saved on the server.
- In DILR and VARC, learning is the videos plus a **worked example**: one past-paper item with its solution open from the start.
- After a bad set, the plan offers **Revise the concept**, then an easier set. The review player links to the topic's lesson.

## Design

- **Lessons.** `src/constants/learnerLessons.ts` maps each learner topic to its syllabus subtopic ids (the pages with the lesson player). `src/lib/topicLessons.ts` turns a topic into its learn steps:
  1. its lesson page, with the video count from `videoSeries.json` where there is one;
  2. the worked example for DILR and VARC topics, or for any topic with no lesson page (`/cat-prep/plan/example/[topic]`).

  A topic with neither has no learn step.
- **Record.** `topic_learning` holds `{ uid, topicKey, learnedAt?, knownAt?, revisedAt? }` (per student; on the e2e reset list). It is written by `POST /api/me/learning` `{ topicKey, mode: "learned" | "known" | "revised" }` and read with the plan.
- **Up next:**
  - A Focus topic with learn steps, no answers of its own and no record gets a **learn** item: "Percentages · new to you?". It has two buttons:
    - **Learn it** starts a trail: the learn steps, then the topic's drill, then the rest of Up next.
    - **I know this** saves `known`, and the plan reloads with the drill.
  - A topic whose last practice day went badly (the comeback), with no revision since that day, gets a **revise** item instead of the drill: "Revise Time & Work · the concept, then an easier set". Its trail is the learn steps, then a drill pitched easier (p ≈ 0.8 instead of 0.7).
- **Trail bar.** On a trail's last learning step, the bar's main button is **Done, start practising →**. It saves `learned` or `revised` (signed in), then opens the next item.
- **Review player.** After a wrong re-try, a "Revise this topic" link opens the topic's lesson.
- **Worked example page.** It shows one past-paper item on the topic, from a paper older than the plan's test years, with the answer and solution visible. It needs no sign-in.

## Files

- New:
  - `src/constants/learnerLessons.ts`
  - `src/lib/topicLessons.ts`
  - `src/lib/learningQueries.ts`
  - `src/app/api/me/learning/route.ts`
  - `src/app/cat-prep/plan/example/[topic]/*` (sub-agent)
  - tests
- Changed:
  - `upNext.ts`, `planQueries.ts`, `models/learner.ts`
  - `UpNextList.tsx`, `MyPlan.tsx`
  - `planTrail.ts`, `PlanTrailBar.tsx`
  - the review player's question view
  - `collections.ts`, `routes.ts`, `meApi.ts`

## Acceptance

1. A new student's first Focus topics show "new to you?" with Learn it and I know this. "I know this" turns the item into a drill.
2. Learn it walks lesson → (worked example) → Done, start practising → drill at level, and the topic is then recorded as learned.
3. A bad practice day brings the topic back as Revise. After revising, its drill is easier.
4. The worked example page shows the solution up front, on phone and desktop.
5. Typecheck, lint and tests pass, and the e2e flow passes.

## As built (2026-12-26)

- At most 2 learn or revise items show at once, so Up next keeps some practice. A brand-new student sees the reading passage and two "new to you?" topics; the next topic appears as each is learned or claimed.
- The lesson page opens its lessons in a drawer over the page, so on learn steps the plan bar floats at the foot of the screen, above the drawer.
- The worked example (`src/lib/workedExample.ts`) takes the first explained past-paper item on the topic from papers older than the plan's test years (2023–2025): a whole DILR set or RC passage, otherwise 3 single questions. It is the same for every student, and the 38 topic pages are built ahead and refreshed daily.
- Checked end to end on :3100 with a fake student:
  - "Learn it" → lesson page → worked example → "Done, start practising" → the drill, recorded as learned.
  - Up next then shows the practice item.
  - "I know this" turns a learn item into practice at once.

## Content and test-page round (2026-12-26)

- `npm run content:audit` (`scripts/content-audit.mjs`) reads practice, RC, DILR and past-paper content through the site's public APIs and writes `.e2e/content-audit.md`. It finds:
  - questions that don't match their options;
  - missing or impossible keys;
  - OCR garble and doubled words;
  - odd `$$`;
  - sets whose facts come before their intro.
- `npm run content:fix` (`scripts/content-fixes.mjs`) fixes the past-paper findings in the database. It is a dry run unless given `--apply`.
- Odd One Out practice (percentyl import) has only 4 of each question's 5 sentences, and 10 questions have no key. It is left out of plans (`INCOMPLETE_PRACTICE_CHAPTERS`), and the topic falls back to past-paper questions until it is re-imported.
- MathJax loads after the page, and typeset calls overlapped, so maths could stay raw. All typesetting now goes through one queue (`lib/mathTypeset.ts`) that waits for MathJax and runs one call at a time.
- Test pages:
  - In a test started from the plan, "← Back" goes to the plan.
  - The result total is the sum of the sections' times.
  - The home page uses the site header, so phones see Sign in.
