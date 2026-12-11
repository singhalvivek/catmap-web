# P009 — Daily Challenge picks itself from past papers

## Goal
The daily challenge is set by hand, one `daily_quizzes` document per date. The last one was for 13 July 2026, so for five months everyone who opened it found no challenge. It should set itself, every day, for about a year (370 days), without anyone scheduling it.

Each day is **one subject, rotating VARC → DILR → QA, 15 minutes**:
- **VARC:** two days in three, one whole RC passage (3–6 questions); the third, 4 verbal-ability questions (para-jumble, odd one out, para summary, critical reasoning). An RC question is never used without its passage, and a passage is never cut.
- **DILR:** one set (3–6 questions).
- **QA:** 4–5 standalone questions.

370 days is about 124 days per subject.

## Decisions (11 Dec 2026)
- **Rotation, not all three daily.** A passage, a set and 5 questions take about 30 minutes at CAT pace, and every paper from 1990 to 2019 together has only about 150 DILR sets, not the 370 a three-subject day would need.
- **Source: the 1990–2008 papers plus 2017–2019 first, then 2020+ only where a kind falls short.** The 1990–2008 papers alone come up short on DILR and standalone QA; 2017–2019 close both gaps. RC is the one kind that still falls short (68 whole passages of 3–6 questions against 83 RC days), so 15 passages come from 2020+. All these papers stay on the PYQ page too, so a student may meet a set they already did there.
- **15 minutes is a constant in code** (`DAILY_CHALLENGE_SECONDS`), not the old `DAILY_CHALLENGE_SECTION_TIME_SECONDS` env value, so a stale value on Vercel can't override it. That env variable is no longer read.
- **No new deployment pieces.** No cron, no worker. The day's challenge is chosen when the first visitor of the day loads it, and saved so it stays the same for everyone.
- **Scoring is unchanged.** The daily challenge already marks +3/−1 for multiple choice and +3/0 for TITA, whatever the source paper's own scheme was. The result page says so.

## The pool
A one-off script, `scripts/build-daily-pool.mjs`, reads `cracku_pyq_questions` and `cracku_pyq_comprehensions` and writes `daily_pool`: one document per unit, `{ subject, kind, questionIds, comprehensionId?, sourceSlugs, order }`. It's run by hand. Running it again rebuilds the pool with the same results.

**Kept (built 11 Dec 2026):**
| Subject | Unit | Units | From 2020+ |
|---|---|---|---|
| VARC | a whole RC passage with 3–6 questions (passage ≥ 1,000 characters; no obsolete question type in the passage or its questions) | 83 | 15 |
| VARC | 4 standalone verbal-ability questions (≥ 200 characters) tagged Odd One Out, Para Summary, Verbal Ability or Critical Reasoning, from different papers; capped at half the RC passages so 2 : 1 holds on every pass | 41 | 0 |
| DILR | a whole set with 3–6 questions | 145 | 0 |
| QA | 5 standalone questions, from different papers | 135 | 0 |

VARC's order repeats RC, RC, verbal ability. Days before a subject repeats: VARC 372, DILR 435, QA 405 (404 units).

**Left out:**
- VARC question types CAT no longer asks: fill in the blanks, grammar and sentence correction, word usage, analogies, antonyms and synonyms, and untagged old verbal questions (mostly these types).
- VARC passages longer than 6 questions, shorter than 1,000 characters (shared instruction blocks), or with any obsolete-type question; DILR sets longer than 6 or shorter than 3 questions. Never cut down.
- RC questions with no passage link (short, and refer to "the passage" or "the author"), and DILR Venn-diagram questions misfiled under VARC.
- QA questions that share a setup with others ("Directions for Q5–6"): `daily_quizzes` holds one shared passage per day, so they can't be mixed with standalone questions.
- DILR standalone puzzles and sets of 1–2 questions.
- Broken records: no question text and no image (1996), text only as an image (1999, 2000), and the 3 TITA questions in pre-2009 papers, which had none (a scraping error).
- DILR or QA questions that mention a figure, graph, chart, table or diagram while neither the question, its options nor its passage has an image. The dry run lists them; `scripts/daily-pool-review.json` allows the ones checked by hand. Six were flagged; five describe the figure in words and are allowed; the 1999 DILR line-graph set needs its graph and stays out.

**Open:** CAT 2003 was leaked and re-held; its answer keys are cracku's, not IIM's. Included by default. A flag in the script leaves it out.

**Order:** each subject's units are shuffled once with a fixed seed (a seeded Fisher–Yates over the unit ids), so the order is stable and nothing repeats until the subject's pool is used up. After that the order starts again.

## Choosing the day's challenge
`fetchDailyTest(date)` in `src/lib/dailyQuizQueries.ts`:
1. If `daily_quizzes` has a document for the date, use it. A hand-set challenge still wins.
2. Otherwise compute the day number from a fixed start date (`DAILY_CHALLENGE_START`, the launch day, in IST). Subject = `["VARC", "DILR", "QA"][day % 3]`. Unit = that subject's `daily_pool` entry with `order = floor(day / 3) % poolSize`.
3. Write it to `daily_quizzes` with an upsert on `date` (a unique index on `date` makes two first-visitors at once safe), then load it as today.

The pool is counted on every pick, never cached, so a rebuild or a first visit while the pool was empty can't leave a server stuck. A unit is saved only if all its questions and its passage still exist; otherwise the next unit (up to 5) is tried, so a re-scrape can't save a broken day.

Everything after that is the existing flow: the test page, grading, attempts, the review page and the streak.

The API route that the home page's challenge card calls picks only when the date asked for is today (IST); any other date is read as it is.

## Files Affected
- `scripts/lib/dailyPoolRules.mjs` (new): what qualifies and how units are grouped and ordered, as pure functions.
- `scripts/build-daily-pool.mjs` (new): dry run prints counts, reasons and the figure review list; `--write` replaces `daily_pool`; `--skip-2003`.
- `scripts/daily-pool-review.json` (new): figure references checked by hand.
- `src/constants/dailyChallenge.ts` (new): rotation, start date (2026-12-11), 15 minutes.
- `src/lib/dailyPool.ts` (new): day number and pick, pure.
- `src/lib/dailyQuizQueries.ts`: `fetchOrPickDailyTest` (race-safe upsert, unique index on `daily_quizzes.date`, today only), the 15-minute constant, `source` on the test.
- `src/app/cat-prep/models/dailyChallenge.ts`: `DailyTest.source`.
- `src/app/cat-prep/daily-dose/challenge/page.tsx`, `src/app/api/daily-quiz/route.ts`: pick for today.
- `TestView.tsx`: header shows "VARC · CAT 2004". `ResultView.tsx`: "From CAT 2004, scored the current CAT way: +3 / −1, TITA +3 / 0".
- `src/__tests__/dailyPool.test.ts`, `src/__tests__/dailyPoolRules.test.ts` (new).
- `planning/00-index.md`: row P009.

## Not in this item
The PYQ page keeps every paper; pointing old papers at the daily challenge is P010. Those pages are indexed, and Google search is now the main traffic source. The landing-page data that GA has recorded since C002 will show how much search traffic they bring before deciding between an "Archive" section, removing only the full-mock option, or redirecting.

## Acceptance Criteria
- [ ] With no `daily_quizzes` document for today, opening the daily challenge creates one from the pool and shows it; reloading, or another user opening it, gets the same questions.
- [ ] Three consecutive dates give VARC, DILR and QA in that order.
- [ ] A hand-set `daily_quizzes` document for a date is used as-is.
- [ ] No unit repeats within 370 days; each subject's pool has at least 124 units.
- [ ] No left-out question (old VARC types, broken records, unreviewed figure references, shared-setup QA) appears in the pool.
- [ ] Five-option questions (2005–2008) show A–E and grade correctly.
- [ ] The timer is 15 minutes.
- [ ] Two simultaneous first visits create one `daily_quizzes` document, not two.

## Test Plan
- Run `node scripts/build-daily-pool.mjs --dry-run` and check the printed counts against the table above; read the figure-reference list.
- Unit tests for `dailyPool.ts`: rotation, wrap-around and no repeats across 370 days.
- Local: delete today's `daily_quizzes` document in a dev database copy, open `/cat-prep/daily-dose/challenge`, confirm one document is created and reused. Set the date forward three days (`DAILY_CHALLENGE_START` back by three) to see the rotation.
- Open a 2006 DILR set day: five options render and grade.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
