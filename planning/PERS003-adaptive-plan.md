# PERS003: Make the plan adapt to the student (all eight audit fixes)

## Goal

An independent audit scored PERS001/PERS002 at 3/10 for personalization. The scratchpad holds `personalization-audit.md`. Its finding: the plan measures the student honestly, but topic choice, order and question choice come from the target and a shared content table. Two students with different abilities got the same Focus list. This spec builds all eight fixes the audit ranks. Every number stays deterministic arithmetic over the student's log: no LLM, and no new dependency.

User decisions (2026-12-25):
- Reminders go by email only, to students who opted in to updates. There is a 10% holdout.
- The work goes on PR #99.
- e2e runs use the real database, with fake students deleted after each run (DX002).
- Re-tries happen in a small separate review player.

## 1. Ability ranks topics, and "done" is a posterior bound

- **Ranking key.** The old cost was `hours = baseHours × gapShare`. Gain also grows with the gap, so `gain/hours` cancelled ability out. The new cost is a fixed first pass plus a gap-scaled part: `hours = baseHours × (FIRST_PASS_SHARE + (1 − FIRST_PASS_SHARE) × gapShare)`, with `FIRST_PASS_SHARE = 0.4`. A topic's value per hour now rises with its gap, so a student's weak, high-weight topics move up, and topics they nearly have move down.
- **Done.** A topic is done when the lower 80% bound of its ability reaches reliable: `θ − 0.84·σ ≥ logit(0.8)`. This replaces the hard "≥ 5 answers". A student whose section evidence is strong, and who gets 4 of 4 right, leaves Focus. A student with little evidence needs more answers.
- **Acceptance.** In simulation, a weak-QA student, a strong-QA student and a no-data student get Focus lists that differ. Before, 15 of 15 topics overlapped. A Focus topic the student is acing leaves the list.

## 2. The model's prior, its uncertainty and honest progress

- **Bayesian Elo with uncertainty** (`learnerModel`). Each topic and each section carries θ and σ². An answer updates them with a Laplace step: `1/σ²' = 1/σ² + w·p(1−p)`, then `θ' = θ + σ²'·w·(y − p)`. `w` is the answer's weight: 1 normally, ½ for a spaced re-try. Between answers, σ² grows by `DRIFT_PER_DAY` (the student can learn or forget), capped at the prior. This replaces the fixed K=0.4/0.15 steps.
- **Prior.** A topic's first answer starts from the section's θ at that moment, with `σ² = TOPIC_SPREAD² + σ²_section`. Before, it started from 0 ± 0.4, so an untouched topic borrowed the section's θ and then reset at its first answer. That artefact goes: a correct answer can no longer lower a topic.
- **Levels.** "Few answers yet" now means σ is still above `LEVEL_SIGMA`, instead of fewer than 5 answers. Weak, Getting there and Strong are unchanged.
- **Practice since the latest test.** This becomes a residual, not a re-estimate. Take each answer after the test, and its predicted chance under the at-test model (topic θ, or section θ for an untouched topic). The section's ability shift is `Δθ = Σ w(y − p) / (Σ w·p(1−p) + PRIOR_PRECISION)`. Its marks are the change in expected section marks at the at-test θs, shifted by Δθ, still capped at 15%. A student whose ability is constant has E[y − p] = 0, so "now" no longer drifts upward as the estimator converges.
- **Reason text.** A foundation topic picked for a student already above reliable says "keeps a foundation solid", never "worth −0.4 more marks". Gain is floored at 0 in all text.
- **Mappings.** A practice chapter can also feed related topics (`PRACTICE_CHAPTER_ALSO`):
  - Linear & Quadratic Equations also feeds Linear Equations.
  - Geometry also feeds Mensuration.

  The related topic gets the chapter as its practice link, and the chapter's answers update it at half weight.

## 3. Up next reacts to results, and "5 questions" is real

- **Focus order.** Each Focus topic gets a priority: `rest(days) × (1 − p_recent) × value`.
  - `rest`: 0.35 the same day, 0.8 the next day, then 1 from 2 days on. This allows spacing without burying a topic.
  - `p_recent` blends the last-10 accuracy with θ.
  - A topic with 3 or more answers on its last day and under 50% right that day is a **re-queue**. Its rest is 1 from the next day, and its Up next "why" says so: "Back after a tough set: 2 of 6 right yesterday".
- **Drill count.** The trail bar counts answers on the drill's set since it was opened, from the practice store the players already write. It shows "3 of 5 done", and at 5 says "Done: next item →". The trail stores each item's `setKey` and the answered count at open time.
- **Done today.** The plan shows a line of today's work, derived from the log: topics answered today with counts, sets finished and reviews done. Up next recomputes, so a finished item simply leaves it.

## 4. Questions at the student's level

- **Difficulty inventory.** The practice inventory gains `difficultyBySet`: storage key → question number → b. The source is each question's band (Easy −1, Medium 0, Medium-Hard 0.5, Hard 1), plus a cohort calibration offset (below).
- **Choice.** `topicItem` picks the unanswered question whose b is closest to `θ_topic − logit(0.7)`, which targets p ≈ 0.7. Ties go to the lower question number. This replaces `firstUnanswered`. "Continue" keeps the next number, since it resumes a sitting.
- **Calibration.** A cached daily aggregate over `answer_log` estimates how the practice band scale sits against the past-paper crowd scale. For students with both kinds of answer, the pool's mean ability on the crowd scale is `logit(mean accuracy) + mean b` over PYQ answers. Each band's offset is that ability minus `logit(band accuracy)`, minus the band's step. It applies only with ≥ 200 answers per band and ≥ 200 PYQ answers; otherwise the offset is 0. The offset shifts practice difficulties at read time, for both the model and question choice.

## 5. Speed

- **Per-topic timing.** For each topic, take the median `timeSec` over the student's last 20 timed answers. Compare it with `SECTION_TARGET_SECONDS` (the mock analysis's fallback benchmark of 100 s).
  - **Accurate but slow:** last-10 accuracy ≥ 70% and median > 1.5 × benchmark (`OVERTIME_RATIO`).
  - **Fast but careless:** accuracy < 50% and median < 0.67 × benchmark (`FAST_RATIO`).
  - At least 5 timed answers are needed.
- **Plan.**
  - Topic rows show the flag in plain words.
  - A slow topic's Up next item is a **timed drill**: "5 questions, about 2 min each".
  - A careless topic's item says "slow down: read each option".
  - Speed enters expected marks: a slow topic's current marks are scaled by `max(0.6, benchmark / median)`, because in a timed paper fewer of its questions get attempted. Its gain grows to match.

## 6. Spaced re-tries of mistakes (review player)

- **Cards.** A card is a question whose first answer was wrong (practice or past paper, not daily sets), from the last 120 days.
  - Boxes are 1, 3, 7 and 21 days.
  - A correct re-try moves the card up a box. A wrong one sends it back to box 1.
  - A correct re-try in the 21-day box retires the card.
  - Due cards are capped at 20 a day, oldest due first.

  The scheduler is pure: `src/lib/reviews.ts`, built from the log.
- **Logging.** A re-try is an `answer_log` entry with source `review` and key `review:<qid>:<n>`, graded on the server. The model counts it at half weight, and only when it comes 3 or more days after the previous attempt on that question (the second-attempt signal).
- **Player.** `/cat-prep/plan/review`, built by a sub-agent: one due question at a time, with its passage or set where it has one. It shows the student's earlier answer only after the new one is checked, then the solution. `GET /api/me/reviews` returns due cards with their content; `POST` grades one.
- **Up next.** "N reviews due" leads Up next whenever cards are due, above Continue.

## 7. Email reminders

Built by a sub-agent.
- **Schedule.** A daily Vercel cron hits `/api/cron/plan-reminders`, with `CRON_SECRET` as a Bearer token.
- **Who is due.** A student is due when all of these hold:
  - their plan is running (strategy set);
  - they opted in to updates;
  - their last live answer was 2–14 days ago;
  - they had no reminder in the last 3 days.
- **Holdout.** 10% of students are held out by a stable hash of uid. They are logged but not emailed.
- **The email.** One short email from the updates address. It names the first Up next item and links to it (it opens the plan's trail), and it carries an unsubscribe link. The reminder log is `plan_reminders`: uid, at, kind, holdout, item.
- **Limits.** Batch cap per run. Fake `.test` and emulator students are never emailed.

## 8. Learn the hand tables from the logs

- **Learned hours.** A cached daily aggregate takes, per topic, students who reached "done". It measures answers to reach it × their median solve time, giving hours. These blend with `baseHours` by sample size: `(n·learned + 20·base)/(n + 20)`.
- **Personal learning rate.** Θ gain per hour of practice, compared with the cohort median, shrunk towards 1 (k = 10 hours of evidence) and clamped to 0.6–1.6. It scales the student's hours.
- **Thresholds.** Re-fitting the reliable and weak thresholds against mock outcomes needs about 200 students with mocks. The aggregate reports its sample size and stays on the fixed thresholds until then (a constant, `REFIT_MIN_STUDENTS`).

## Files affected

**Engine (main thread):**
- `learnerModel.ts`, `goalEngine.ts`, `upNext.ts`, `planQueries.ts`
- `learnerTopicMap.ts`, `learnerTopics.ts`, `plan.ts` constants
- `models/learner.ts`
- new `reviews.ts`, `cohortStats.ts`
- plan UI: `TopicGroups`, `UpNextList`, `MyPlan`
- `planTrail.ts`, `PlanTrailBar.tsx`
- tests

**Review player (agent):**
- `src/app/api/me/reviews/route.ts`
- `src/lib/reviewQueries.ts`
- `src/app/cat-prep/plan/review/*`
- `answerLog.ts` (`recordReviewAnswer`)
- tests

**Reminders (agent):**
- `src/app/api/cron/plan-reminders/route.ts`
- `src/lib/planReminders.ts`
- `vercel.json`
- tests

## Acceptance criteria

1. Simulation: three students with different abilities at the same target get different Focus lists. A constant-ability student's "now" does not drift up over two weeks of practice (within ±2 marks).
2. A correct answer never lowers a topic's θ, and the first answer causes no jump from the borrowed section θ.
3. Up next brings a topic back the day after a bad set. Drills open at a level-matched question. The trail bar counts to 5.
4. Reviews: a wrong answer becomes due the next day, and is retried and scheduled 1/3/7/21. The review player works for single questions and for passage/set questions.
5. Reminders: the dry-run lists who would get an email, the holdout is about 10%, no `.test` address is included, and the cron rejects calls without the secret.
6. Typecheck, lint and tests pass. The e2e plan flow passes. An independent user-test agent walks real flows at phone and desktop sizes. An independent personalization audit re-scores the plan.

## Test plan

Unit tests per module. The audit's simulations are re-run against the new code. Then e2e on :3100 with fake students: the sign-in to plan flow, with sectionals and practice seeded through the real APIs. Two independent agents report: UX and personalization.

## As built (2026-12-26)

- **Reminders.** 60 a run, not 200, so Resend's pace of about 2 a second fits the 60 s function. Anyone left over is due the next day. The stop link is the profile page, which needs a sign-in, sent with a `List-Unsubscribe` header. A one-click signed-token unsubscribe would be a separate route.
- **Two new Vercel env vars:** `CRON_SECRET` and `RESEND_REMINDER_FROM`. There are two daily crons: `/api/cron/cohort-stats` at 02:30 UTC and `/api/cron/plan-reminders` at 03:30 UTC.
- **Review player.** The student's earlier answer isn't shown, because `answer_log` never stored the answer given, only whether it was right. The player says "You got this wrong on <date>". Storing `given` from now on is a small follow-up.
- **Speed benchmark.** The mock analysis's fallback of 100 s a question is used for every topic. Per-question peer times are not stored on log entries.
- **Learned hours.** They take cohort answers to reliable × median solve time × 2. The 2 is answering plus reading solutions, an assumption until measured.

## After the re-audit, the user test and the code review (2026-12-26)

**Re-audit (4.5/10), fixed:**
- Re-tries no longer move ability: only a question's first answer counts.
- The "tough set" comeback comes from practice only, never a sectional, and lasts 3 days.
- "Now" stays anchored to the latest test once tests are 60 days old, instead of jumping.
- Practice since a test is judged against the student's own first 12 practice answers after it, which removes the band-scale bias. "Now" is shown as a likely range.
- Up next rotates: a topic left untouched rises up to 3×. A section with no test for 30 days gets a fresh sectional.
- "Continue" resumes after the last question answered and steps aside once 5 are done that sitting.
- A drill starts on the run of 5 questions nearest the student's level. Duplicate links are dropped.
- Shared-chapter answers no longer feed the last-ten record, speed or the comeback.
- Strong overrides "Few answers yet".
- Learned hours come from every student's growth rate per hour, kept within 0.5–2× the hand table.
- In the mock weeks there is no topic quota, and a smaller goal is offered at most 10 points below the student's.
- Speed is judged against a pace per section (VARC 100 s, DILR 150 s, QA 110 s).
- Weak students' hours can reach 2× the from-scratch figure.
- The progress chart draws at most 10 points.

**User test, fixed:**
- Signing in from the home page's card now goes to the plan page with the profile window open. Before, it left the student on home.
- A low sectional score keeps at least 75% instead of being counted as 0.
- Section aims add up to the plan's target.
- "Just started" replaces "On track" in a plan's first week.
- The "latest tests" wording is fixed.
- Coverage numbers are rounded, the picker reads "cover about N of the 22 QA questions", and own chapters say "In your chapters".
- "Done today" counts timed tests as tests, says "5 done, 1 right", and the day's reading passage leaves Up next once read.
- Long Focus lists fold after 8.
- The mistakes list links to the review player and names each question's topic.
- The sectional submit dialog names the section.
- The trail bar's count works under the React Compiler. Both the trail and the count are read through store hooks, applied after the player's render, so the mid-render update error is gone.

**Code review, fixed:**
- e2e loopback binding, and the reset route hardening (see DX002).
- A new topic's prior is taken from the section before the answer moves it, so the first answer is no longer counted twice.
- Past-paper practice keeps its crowd-scale difficulty.
- Up next's re-try count matches what the player can show, and the daily cap covers the whole day.
- Section marks are clamped to between 0 and the section maximum.
- Each request builds a model once per moment: about 15 builds a request instead of up to 45.
- Set-key parsing is cached.
- Reminders write the log row before sending, log skipped students, and run at most 40 a run.
- The band table, `logit`, `median`, the scratch level and the gain threshold are defined once.

**Known and left:**
- The profile page's activity shows nothing for emulator students, because Firestore rejects emulator tokens. For real students it works as before. Sectionals are not counted on the profile page; that is an older gap.
- The review player still can't show the earlier answer: the log doesn't store it.
- The reminder's stop link is not one-click.
- The cohort-stats cron scans the whole log in one run. That is fine at today's size; it needs batching later.

## Second review round (2026-12-26): consistency audit and code review

A consistency audit built 4,550 plans: 13 kinds of student, 10 targets, every strategy, 5 exam dates. Fixed:
- **Tests anchor the model.** A tested section's topic abilities shift together until the model's marks equal the counted test marks, so gains and hours follow the test. Same 15 chapters at 95: 205 h after blank sectionals, 111 h at 20 marks a section, 71 h at 40.
- **Reach is reported honestly.** `GoalPlan.reach` holds what the Focus topics can reach, the sections left below their cutoff, and what every topic would reach. An unreachable plan says so ("This plan can't get you to X yet…") with Prepare everything / Aim for X. Its section aims show what the topics really reach instead of being filled up to the target. "Best chapters" keeps adding topics until each section reaches its minimum marks and the total reaches the target. The smaller-goal offer must be reachable, not just fit the time.
- **Time** is budgeted over the days before the mock weeks, where the path promises the target. Weekly hours come from the same figure.
- **The progress path** starts once every section has a timed result, not when the goal was saved; that start read as "60 behind" for a blank-test student. At or above the target the status reads "At or above your target". The chart draws the same path as the table.
- **Topics strong on average but not yet confirmed** count as covered, are included under "everything", and say "Looks strong already: a few more answers will confirm it", never "Later" with a false reason.
- **Above-target offer:** needs every section above its minimum, and offers only goals above the student's level, up to 99.9. Percentiles shown cap at 99.9.
- **Wording:**
  - the "you now" sentence follows the actual comparison (lower, same or higher);
  - old tests are named as old;
  - the mock weeks get their own progress line;
  - the "floor" reason appears only below the cutoff;
  - no "worth about 0 marks".
- **Focus empty while the tests are short:** the plan says so and Up next offers a sectional for the weakest section.
- **Catch-all topics** (Plane Geometry, Other Arithmetic) link to their group's past-paper page.
- **Smaller fixes:** no learn items in the mock weeks, and Continue counts only questions with an answer key.
- **Picker:**
  - it opens with the plan's real Focus list ticked;
  - saving it unchanged keeps "best chapters";
  - the total reads 68.

A code review of the picker, learn-step and result-link commits, fixed:
- a CSS edit that made every drill counter green;
- the lesson drawer's URL change hiding the plan bar (a lesson step now also matches its topic page and sibling subtopics);
- the plan nudge opening learn items without their steps;
- a stale sectional trail matching the paper's full mock (sections compared);
- worked examples drawn from the plan's test years (now never: topics without an older example get no example step);
- the learn-item cap dropping topics instead of falling back to their drill;
- "revised since" compared by date instead of time;
- "I know this" stuck on Saving…;
- "OK, keep them" offered for chapters that miss a cutoff;
- top-up using the old rule;
- lesson titles counting other pages' videos;
- "Revise this topic" opening a worked example.
