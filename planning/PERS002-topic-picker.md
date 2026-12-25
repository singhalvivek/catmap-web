# PERS002 — Pick your own chapters, with a coverage meter

Status: 🔄 built on `feat/pers001-p0-answer-log` (2026-12-25), on top of PERS001.

## Goal

The owner asked for students to choose their own chapters alongside the plan's suggestion. Each chapter shows how
much of the paper it covers, and the plan says how much a target percentile needs. The owner's example: for 98, about
150 marks' worth of chapters, to score around 90. It must work for any target (92, 99.5, …), not only 98.

## How it was designed

1. A designer agent proposed a model.
2. A critic agent reviewed it and found two values for one prepared question, a meter that didn't add up, stacked
   safety margins, and a ceiling below targets the product offers.
3. The designer revised it and the critic accepted v2, with four small changes, all built.
4. The working documents (v1, critique, v2, final review, model scripts) were kept outside the repo.

**Owner decisions (2026-12-25):**
- "Score from my best chapters" follows the meter, so card, picker and plan always agree.
- The five foundation chapters (Percentages, Ratio & Proportion, Averages, Linear Equations, Plane Geometry) are in the
  suggestion by default and can be unticked.

## The coverage model (`src/lib/coverage.ts`, shared by server and browser)

- **Value of a prepared question:** the engine's own `expectedMarksPerQuestion` at "reliable" (4 in 5 medium questions
  right), averaged over the paper. That is about 1.75 marks. There is one value function, so "You now", "worth N more
  marks" and the meter cannot disagree.
- **Need:** `ceil(goal marks × 1.1 ÷ value)` questions a paper. The ×1.1 is the plan's existing buffer and the only margin.
- **Section minimums** are in questions:
  - VARC and QA: the existing floor ÷ the section's value per question.
  - DILR: the same, plus one set (22 ÷ 5 = 4.4), so a paper that leaves out one of your set types still covers DILR.
- **Enough** means the count reaches the need and every section reaches its minimum.
- **Additive:** a chapter adds exactly the questions a paper shown on its row (rounded to 0.1).
- **Ceiling:** when even every chapter falls short (above about 99.85 today), the meter says "every chapter counts;
  what's left is accuracy and speed" instead of "not enough".

| Goal (percentile) | 85 | 90 | 92 | 95 | 97 | 98 | 99 | 99.5 | 99.9 |
|---|---|---|---|---|---|---|---|---|---|
| Questions a paper needed | 29 | 34 | 37 | 41 | 44 | 48 | 55 | 61 | ceiling |
| Marks' worth (of 204) | 87 | 102 | 111 | 123 | 132 | 144 | 165 | 183 | — |

The owner's example holds. At 98 the need is 48 questions a paper, which is 144 marks' worth. His 150 ticked evenly is
enough and supports about 87 marks on an ordinary paper.

## What the student sees

- **Step 3** gets a third card, "My own chapters", which opens the picker. On the running plan, the picker opens from
  "Pick your own chapters" / "Change your chapters" by the Focus topics, and from the approach panel.
- **The picker** is a full screen at `/cat-prep/plan?edit=chapters`, so a phone's Back button closes it.
  - It opens pre-ticked: the student's own chapters, the approach they are on, or the suggestion.
  - Section tabs show each section's count, with "!" below its minimum.
  - Rows are grouped, sorted by questions a paper, with "Rarely asked" folded.
  - Each row shows "N a paper", DILR set frequency, level and hours.
  - Reading Comprehension (daily), Strong chapters and needed prerequisites are locked.
  - Presets: "Back to suggested" and "Tick everything".
- **The meter** is sticky at the bottom:
  - "X of 68 questions a paper · 98 needs 48".
  - One message: a section below its minimum, how many more for the goal and the goal the chapters cover, or enough.
  - A one-tap chip adds the best next chapter.
- **Saving below the need** opens a sheet that offers to add the fewest chapters (up to 3) that make it enough, or to
  save as it is.
- **Saved as:** a selection equal to the suggestion or to everything is saved as that approach, so it keeps adapting;
  anything else is "My own chapters".
- **On the plan:** own chapters that are short show one line, "Your chapters cover X of the N questions a paper…",
  with Change chapters / OK. OK is remembered until the goal or the picks change. "Your numbers" also shows the
  coverage line.

## Data

- `study_plans.pickedTopics`: exactly what was ticked, with no prerequisites, strong or daily topics. Strategy
  `"custom"` is set by sending `pickedTopics`. Unknown keys are dropped; custom with nothing left falls back to the
  suggestion.
- No new route: `PUT /api/me/plan` takes `{ pickedTopics }`.
- The plan returns `goal.coverage` (`basis`, `need`, `count`, `suggested`).

## Deferred

- **Recalibrating the value function engine-wide.** It assumes every prepared question is attempted with no time
  limit, so it is a little optimistic: 48 against about 51 questions at 98. It should be its own spec, from
  `pyq_attempts` timings.
- **Unsaved-draft restore in the picker.** Leaving discards unsaved ticks.
- **Explaining changes when a new exam year reweights the topics.**

## Tests

- `coverage.test.ts`: the need for 85–99.5, including 92 and 99.5; the ceiling at 99.9; additivity; prerequisites; the
  short section; a supported goal that never contradicts a section warning.
- `pickerModel.test.ts`: what the picker opens with, preset detection on save, the top-up.
- `goalEngine.test.ts`: best chapters cover the need at 92/95/98/99.5; foundations are in; own chapters are used
  exactly; section aims never exceed the target.
- `planSettingsInput.test.ts`: `pickedTopics` validation.
