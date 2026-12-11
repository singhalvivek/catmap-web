# P010 — PYQ page: old papers point to the daily challenge

## Goal
The 1990–2008 papers follow the old exam pattern (75 to 185 questions a paper, five options in some years, question types CAT no longer asks). Sitting one as a timed mock makes little sense; since P009 their best questions come one passage, set or quant set a day as the Daily Challenge. The PYQ page should say so, without taking anything away: every paper stays listed, readable and attemptable, and the pages stay as they are for search.

CAT 2009–2016 were online exams whose papers the IIMs never released, and cracku has none, so there is nothing to list for them.

Depends on P009 (`DAILY_CHALLENGE_SECONDS`, and a daily challenge that sets itself), so it merges after P009.

## Changes
- `src/constants/pyqPapers.ts`: `OLD_PATTERN_LAST_YEAR = 2008`. `scripts/lib/dailyPoolRules.mjs` uses the same year for its preferred source papers and can't import this file; the comment points to it.
- `src/constants/routes.ts`: `DAILY_CHALLENGE_PATH`.
- `src/app/cat-prep/components/PyqPapersList.tsx`: the years after 2008 as before; then a section "Older papers, 1990–2008" with a note, and the old years under it (year headings h4 under the section's h3) behind a "Show the 15 older papers" button. The button is a native `<details>`, closed by default: no script to toggle, and the papers stay in the HTML for search engines. `OpenDetailsForHash.tsx` (new, client) opens it when the URL's fragment points to an old year, on load and on hash change, because Safari and older Firefox don't do that themselves. The note's year range and question-count range come from the papers' own data; the minutes come from `DAILY_CHALLENGE_SECONDS`. The jump bar lists the current years and one "Older (1990–2008)" link to the note, so a jump to the old papers reads it first; the old years' own anchors still work.
- `src/app/globals.css`: `.pyq-old`, `.pyq-old__title`, `.pyq-old__note`.

## Acceptance Criteria
- [ ] Every paper is still listed, with its timed mock; the 1990–2008 ones appear only after "Show the older papers" is clicked, and the button then reads "Hide the older papers".
- [ ] A note before the 1990–2008 papers names the old pattern with real numbers and links to the Daily Challenge.
- [ ] The jump bar's "Older" link lands on the note's heading, below the sticky header.
- [ ] `#year-1999` and the other year anchors still work.

## Test Plan
- `npm run build && npx next start`; open `/cat-prep/pyq`, use the jump bar's "Older" link, check the note, the link and that the 2008 to 1990 papers follow with their buttons.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
