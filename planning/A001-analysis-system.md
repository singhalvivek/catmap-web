# A001 — Mock & Practice Analysis System

## Goal

Today, after an attempt StudyNaksha shows a score and a per-question review (`ResultView`,
`ReviewTestView`) and little else: no percentile, no difficulty- or topic-wise accuracy, no
time-vs-accuracy, no cohort comparison, nothing longitudinal. Career Launcher's analysis
suite (Scorecard, Accuracy, "Qs Analysis", "Booster Analysis", Leaderboard) is the thing
students most value in a paid mock.

Build an analysis system **better than CL's**, on the current stack with **no deployment
change** (Vercel serverless + MongoDB Atlas + Firebase auth — no cron, no worker, no
analytics service), good on **phone and desktop**, that works for the **content and
attempts that already exist**.

The one differentiator over CL: CL *labels* each decision (Good Shot, Double Fault, Well
Left) but never recomputes the consequence. Every StudyNaksha insight ends in a
marks/percentile number, headlined by an **Ideal Net Score** what-if — *"skip these 4,
attempt these 3 → +14 marks ≈ +5 %ile."*

## Implementation status (branch `feat/a001-analysis`)

- **Done (Phase 0 + Phase 1 UI):** the pure engine `src/lib/analysis.ts` (+ `models/analysis.ts`,
  `constants/analysis.ts`, `constants/catPercentiles.ts`), `src/lib/questionStats.ts`,
  the `analysis` block computed + stored on submit in `gradeAndSavePyqMockAttempt`,
  `getStoredPyqMockAnalysis`, the responsive `AnalysisView` (Overview / Strategy / Topics /
  Compare with the live Ideal-Net what-if), a preview route at `/cat-prep/analysis-preview`,
  `scripts/rollup-question-stats.mjs`, and the engine unit tests.
- **Next:** wire `AnalysisView` into the per-user mock review flow (fetch `getStoredPyqMockAnalysis`
  behind the existing auth gate), `scripts/backfill-analysis.mjs` for existing attempts, Phase 2
  (topic heatmap, mistake taxonomy, longitudinal, error log), Phase 3 (mock-player event log).

## Decisions (with the user, 6 Dec 2026)

| Question | Decision |
|---|---|
| Deployment | No change. Vercel + Mongo + Firebase. No new infra, cron or service. |
| LLM / AI inference | **None.** Every metric is deterministic — arithmetic, Mongo aggregation, rule-based classification and static lookup tables. No model calls, so no new cost, latency or key. The mistake taxonomy is threshold rules; CL topic strings are normalised by a hand dictionary; UI "coaching" lines are string templates filled from the computed numbers. |
| Where do crowd stats (accuracy, topper time, difficulty) come from? | A `question_stats` layer. The scraped Career Launcher data **bootstraps** CL questions; our **own stored attempts** generate stats for everything else. Our data is the long-term source; CL is cold-start only. |
| Percentile without a live cohort | PYQ mocks use **published official CAT score→percentile tables** for that year/slot where held (more accurate than a model). Everything else uses a **modelled band**, shown as a range labelled "estimated", never a single number. |
| Existing attempts | **Backfilled**: the `analysis` block is recomputed from the per-question responses already stored in `pyq_attempts`. |
| When analysis is computed | **On submit, stored on the attempt doc.** View-time reads it, never recomputes. Longitudinal views are aggregation queries. |
| Mobile | One data model; **desktop-rich, mobile-curated**. Phone = KPI tiles + swipeable section tabs + progressive disclosure; desktop = full tables, scatter, heatmap, interactive what-if. |
| Scope now | Phase 0–1, all computable from already-stored data + `question_stats`. Phase 3 (event-log pacing) deferred — it needs the mock player to log events like P008's one-by-one. |

## Design

### 1. `question_stats` — the unified crowd layer

New collection, one doc per question that has any crowd signal, keyed by question id:

```
{ _id: <questionId>, source: "cl" | "ours" | "cracku",
  crowdAccuracy: number|null,   // 0..1, fraction of takers correct
  attemptRate:   number|null,   // 0..1
  avgTimeSec:    number|null,   // crowd average solve time
  difficulty: "Easy"|"Medium"|"Hard"|"Unknown",  // a tag, else derived from crowdAccuracy
  n: number }                   // sample size behind the numbers
```

- **CL questions** (`source:"cl"`) — filled when the Career Launcher bank is imported.
- **Everything else** (`source:"ours"`) — filled by `scripts/rollup-question-stats.mjs`, an
  aggregation over `pyq_attempts`: per question, % correct, attempt rate and average time.
- **difficulty** is the tag when present, else banded from `crowdAccuracy` (>0.70 Easy, <0.40 Hard).
- A question with no doc **degrades gracefully** — benchmark falls back to the section target,
  crowd cards show "building — N takers" instead of a fabricated number.

### 2. The `analysis` block — computed on submit, stored on the attempt

`gradeAndSavePyqMockAttempt` computes a derived `analysis` object after grading and stores it on
the attempt doc. One pure function (`src/lib/analysis.ts`) runs it, so the server (store) and the
browser (the Ideal-Net what-if) derive the same way. Per question it joins the stored response
(`given`, `correct`, `marks`, `timeSpentSeconds`) with `question_stats` and the question's topic
and derives quadrant, selection label, wasted-time and mistake class; per section and whole attempt
it rolls these into counts, marks and minutes plus the Ideal Net Score, accuracy by difficulty and
topic, time-leak and percentile band. Stored with an `ANALYSIS_VERSION` so a formula change can
re-derive (the raw responses are the record; `analysis` is a cache).

### 3. Metrics (tiered by impact)

**Tier 1 — strategy:** Ideal-Net what-if ⭐ · time-vs-accuracy quadrant · time-leak · sectional
marks-per-minute. **Tier 2 — diagnostic:** accuracy-by-difficulty · topic mastery · mistake
taxonomy. **Tier 3 — calibration:** percentile band + sensitivity · comparison vs crowd ·
longitudinal · error log/redo · scorecard.

### 4. Existing content & attempts

- **Existing attempts** — `scripts/backfill-analysis.mjs` replays stored responses into
  `attempt.analysis`; crowd-dependent fields stay null until `question_stats` fills.
- **cracku PYQ** (topics, no difficulty/crowd) — topic analysis works now; difficulty + crowd come
  from the "ours" rollup as attempts accumulate; percentile from the published tables.
- **Cold-start** — nothing errors on missing stats (benchmark → section target; difficulty →
  Unknown; crowd comparison → sample-size note).

### 5. UI

New `AnalysisView` with tabs Overview / Strategy / Topics / Compare, styled with the app's own CSS
tokens and responsive (phone card-stack + 2×2 quadrant tiles, desktop tables + live what-if). Reuses
`ReviewTestView`'s responsive palette pattern.

## Files

- `src/app/cat-prep/models/analysis.ts`, `src/constants/analysis.ts`,
  `src/constants/catPercentiles.ts`, `src/constants/analysisSample.ts` — **new**.
- `src/lib/analysis.ts`, `src/lib/questionStats.ts` — **new**.
- `src/lib/pyqQueries.ts` — compute + store `analysis`; `getStoredPyqMockAnalysis`.
- `src/app/cat-prep/daily-dose/challenge/components/AnalysisView.tsx` — **new**.
- `src/app/cat-prep/analysis-preview/page.tsx` — **new** preview route.
- `scripts/rollup-question-stats.mjs` — **new**; `scripts/backfill-analysis.mjs` — next.
- `src/__tests__/analysis.test.ts` — **new**.

## Acceptance Criteria

- [x] Submitting a PYQ mock stores an `analysis` block on the attempt (defensively — a stats failure
      does not break grading).
- [x] `AnalysisView` shows net, percentile band, accuracy, time-waste, section scorecard, the
      time-vs-accuracy quadrant, time-leak, accuracy-by-difficulty, topic mastery and the
      per-question compare table.
- [x] The Ideal-Net what-if recomputes marks and percentile live.
- [x] Phone (≤640px): KPI tiles + 2×2 quadrant + card list; desktop: full tables + what-if.
- [x] Crowd columns show a sample-size note when stats are absent, never a fabricated number.
- [x] No new deployment dependency; engine covered by unit tests.
- [x] `tsc`, `eslint`, `vitest`, `next build` clean.
- [ ] Per-user analysis wired into the mock review flow (next).
- [ ] `backfill-analysis.mjs` populates existing attempts (next).

## Test Plan

- **Unit** (`analysis.test.ts`): quadrant/selection/mistake classification, wasted-time, Ideal-Net
  recompute, difficulty banding, percentile source, cold-start fallback.
- **Browser**: `/cat-prep/analysis-preview` on desktop and at 390px; later, a real attempt end to end.

## Out of Scope (this branch)

- The mock-player event log and the pacing curve (Phase 3).
- End-of-set analysis for `percentyl` practice (Phase 3).
- A real live leaderboard (no synchronous cohort; the "vs crowd" comparison stands in).
- The Career Launcher import itself (its own spec); this consumes the `question_stats` it writes.
