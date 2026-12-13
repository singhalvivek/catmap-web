# U006-D — Carry the U006-C transit system to the rest of the site

Follow-up to [U006-C](U006-C-transit.md) (commit f00bd01). `/` and `/cat-prep` (Learn) are the
transit system. Every other page still runs the U001/U002 look. Goal: one site where every page
belongs to the same transit system. **No new direction.** Same branch,
`feat/u006b-unslop-naksha` (PR #55).

## Audit (screens at 1440 and 390, light, 2026-12-12)

Nearly all colour on these pages already goes through tokens: 11 raw hex values and 4 Tailwind
colour classes across about 10,800 lines. So one token switch moves most of the site. What a
token switch cannot fix is listed per page.

### Everywhere outside `.nk` (site-wide signs)
1. The U002 skeleton: cream paper, Instrument Serif headlines, teal accent, teal double rule
   under the masthead, and a navy footer slab (mock gate, challenge gate, every Header page).
2. The wordmark strapline "FREE CAT PREPARATION" and mono uppercase tracked eyebrows ("CAT
   PREPARATION", "BEFORE YOU START", "NEW HERE", "JUMP TO", "TOPIC", "LAST UPDATED …"):
   14 uppercase rules in globals.css.
3. Teal left-border callouts (`ed-notice`, start-here, PYQ-by-topic promo, Daily Dose notes).
4. Offset/hard shadows and dark-teal filled buttons ("Open it", the active palette cell).
5. Two families of fonts load on every page (Plus Jakarta Sans, Instrument Serif) on top of the
   transit pair.
6. Mobile masthead: only "Past papers" survives below 520px; Practice and Syllabus have no
   way in. The roadmap mode nav is cut off at "Ho…" with no sign it scrolls.

### Group 1: Learn and guide
7. `/cat-prep/[topic]`, `[topic]/[subtopic]`: the route is already transit. The topic notes under
   it (NodeContent) are bordered U002 chips, and the details panel (subtopic lessons) uses
   segmented black status buttons, small type for reading, and thumbnails at mixed sizes.
8. `/cat-prep/how-to-prepare`: a long serif guide. Uppercase step eyebrows, a boxed
   contents grid, percentile tables, a ladder, debate and mistakes blocks each in their own
   style, ScrollReveal on every section.

### Group 2: Practice
9. Practice tab: "0/95 sets practised" bar before any progress; two stacked callouts before
   the list (New here, Past papers by topic, with a teal bar); ring tabs with "0% practised"; the
   nested tree with boxed chevrons.
10. `pyq-by-topic`: everything sits in one sunk box; uppercase labels; chip soup.
11. Quant/VARC/DILR/RC players: uppercase difficulty tags ("EASY", "HARD"), a grey disabled
    "Check answer" slab, dark-teal current cell, option boxes inside a question box, passage and
    questions as heavy black/white segmented tabs. RC passage and DILR set text at about 13px
    in a narrow column: hard to read.

### Group 3: Past papers
12. Past papers tab: "0/20 PYQ solved" bar before progress; a stat strip; year chips; rows with
    an outlined "Timed mock" button each; "Why solve PYQs" as four equal teal-barred cards.
13. Paper reader: section chips, every question in a bordered box with the answer field
    inside: boxes in boxes; solutions in small type.
14. Mock gate: serif title plus uppercase eyebrow; the navy footer slab under it.
15. Analysis (seen via `/cat-prep/analysis-preview`): four equal stat cards, uppercase labels,
    green/red pill chips, boxed panels inside a box.
16. Mock review and analysis gates: a bare centred line and button on a blank page.

### Group 4: Daily Dose, account, info
17. Daily Dose tab: sign-in strip, a teal-barred note, a boxed "Daily challenge" card, then
    "Why a daily habit beats cramming" as equal cards with teal bars.
18. Challenge and review gates: same as 14 and 16.
19. Profile: bare gate signed out; signed in, a dashboard in the U002 style.
20. Privacy and terms: serif headings, uppercase "LAST UPDATED", body at about 14px.
21. `/sitemap-page`: no masthead at all, bold small headings, teal links and raw URLs; looks like
    a different site.

### `/` and `/cat-prep` fixes the user asked for
22. Mobile home: the "QA Quantitative Aptitude" line label sits against the hero buttons.
23. Mobile `/cat-prep`: the strip map and the mode nav are clipped on the right with no scroll cue.
24. Mobile masthead (home and every other page): Practice and Syllabus are unreachable.

## The shared step (one agent: me, before the page agents)

All shared primitives land once in `src/app/naksha.css` (or a shared component). Page agents may
use them but not fork them; if one is missing they ask.

1. **Switch the whole site.** Add `nk` to `<body>` in `layout.tsx`, so every route, error page
   and gate inherits the transit tokens, Archivo, the signage header and the quiet footer.
   Remove the now-redundant page-root `.nk` classes. Drop Plus Jakarta Sans and Instrument Serif
   from the font load once nothing reads them (`--font-jakarta` and `--font-instrument` point at
   the transit faces).
2. **Semantic scale in the signage ramp** (light and dark, AA-measured): `--correct-*`,
   `--wrong-*`, `--caution-*`, `--review-*`, `--inert-*`, `--scrim`. Two decisions:
   - *Marked for review* stays violet: the real CAT exam palette uses it and aspirants read it
     instantly.
   - *Correct/wrong* must not read as QA red / VARC green. They are always a mark (✓ ✗) plus
     text plus a wash fill, never a bare line colour, and the tones are pulled apart from the
     line hues.
3. **Neutralise the U002 primitives under `.nk`**, once, for every consumer:
   `ed-kicker` (done), `ed-notice` (no side bar: a sunk strip), `ed-chip`, `ed-pill`, `ed-badge`,
   `ed-meter`, `ed-field`, `ed-option` (option row: one hairline, a key tile, states by wash +
   mark), `ed-cell` (palette cell: answered = ink, review = violet, visited = hairline,
   current = focus ring, wrong = wrong wash), `gate`, `status-picker`, `solve-tabs`,
   `sign-in-modal`, `ed-invert`. No offset shadows, no uppercase, no teal.
4. **New shared primitives** (for every group):
   - `.nk-head`: the page header band (breadcrumbs, title, one meta line, optional `LineBullet`).
   - `.nk-crumbs`: breadcrumbs.
   - `.nk-read`: the reading measure: 66ch, 17px/1.7 body, 15px/1.6 on mobile. Lessons, RC
     passages, DILR sets, solutions, how-to-prepare, privacy, terms.
   - `.nk-board`: the station-board table from home, moved from `naksha-home.css` to shared, for
     paper lists, scorecards, the sitemap and the profile.
   - `.nk-tag`: a quiet mono meta tag in sentence case (difficulty "Easy", "Hard", counts).
   - `.nk-gate`: the sign-in gate (title, what you get, one button, a secondary link), so mock,
     analysis, review, challenge and profile gates are one component, `SignInPanel`.
   - `.nk-scroller`: a horizontal scroller with a visible fade and scroll cue, for the mode nav,
     the strip map on mobile, year chips and palette rows.
5. **Mobile navigation** (items 22–24): masthead links collapse into one "Menu" button below
   520px on both mastheads (HomeHeader, Header), listing Syllabus, Practice, Past papers, Daily
   Dose, How to prepare. The mode nav and strip map use `.nk-scroller`. The home line label gets
   proper space above it.

## The four page agents (parallel, after the shared step)

Each owns its group's files and its own `naksha-<group>.css`
(`naksha-guide.css`, `naksha-practice.css`, `naksha-papers.css`, `naksha-daily.css`).
None edits naksha.css, layout.tsx, shared components, or another group's files.

| Group | Pages | How U006-C applies |
| --- | --- | --- |
| 1 Learn and guide | `[topic]`, `[topic]/[subtopic]`, how-to-prepare | Topic notes as a quiet reading block under the route. Details panel = lesson reader: line bullet + topic as the header, status as three stops on a mini line (not → in progress → done), lessons as a numbered list with one thumbnail size, `.nk-read` for descriptions. How-to-prepare as a guide in `.nk-read`: one contents rail (sticky on desktop), steps as "stations" on one vertical line, tables as `.nk-board`, no ScrollReveal |
| 2 Practice | Practice tab, practice index, pyq-by-topic, Quant/VARC/DILR/RC players | Practice tab: LineSelector-style section tabs (reuse Learn's), no 0/95 before progress, one "next set" row instead of two callouts, chapters as stations with set counts. Players: `.nk-head` with LineBullet + chapter, question in `.nk-read`, options as `ed-option`, palette as `ed-cell` in `.nk-scroller` on mobile, "Check answer" a real primary button, solution in a reading block. RC/DILR: passage left in `.nk-read`, questions right, sticky on desktop; tabs on mobile. pyq-by-topic: two steps (topic, years) as plain grouped lists, no sunk box |
| 3 Past papers | Past papers tab, paper reader, analysis, mock, mock review, analysis-preview | Tab: papers as an `.nk-board` timetable by year (year, slot, sections as LineBullets with question counts, "Read" / "Sit timed" actions), year jump in `.nk-scroller`, no 0/20 bar before progress, "Why solve" as one short passage. Reader: section switcher with LineBullets, questions on one ruled column (no box per question), solutions in `.nk-read`. Mock (exam screen): restyle only through the shared primitives; timer, palette, mark-for-review, submit, section order untouched. Analysis: one headline score line, section scorecard as `.nk-board` with LineBullets, strengths/fixes as two plain lists, no equal stat-card row |
| 4 Daily Dose, account, info | Daily Dose tab, challenge, challenge review, profile, privacy, terms, sitemap-page | Daily Dose: today's set as the one moment (date, sections as LineBullets, time, start), streak as a quiet run of days, "why" as one passage. Challenge: same exam rules as the mock. Profile: identity, then progress per line (LineBullet + bar) and the form in one column. Privacy, terms: `.nk-head` + `.nk-read`, sentence-case "Last updated". Sitemap: real masthead and footer, sections as a station index (LineBullet per section, plain link lists, no raw URLs) |

## Rules (from U006-C, unchanged)

Monochrome chrome; line colours only where they mean QA/DILR/VARC; LineBullet is the signature;
Archivo for everything, Plex Mono for figures only; headlines 600, other text 400/500; 4px grid;
radii 8 controls, 12 cards; no boxes inside boxes; no uppercase tracked labels, italic, trailing
periods on short strings or exclamation marks; at most one entrance per page; named transitions;
mobile text no smaller than 11px. File headers on every touched file, no `any`, no
eslint-disable, no dead code, no new dependencies.

## Behaviour freeze

Keep every link target, `trackEvent` name and props, localStorage and saved-progress key,
Firestore read and write, sign-in gate, timer, scoring, answer saving, FAQ content, JSON-LD and
page metadata. Exam screens (PYQ mock, daily challenge) are restyled, not reworked: timer,
palette, mark-for-review, section order and submit behave exactly as now.

**Limitation:** the mock, the challenge, the analysis and the signed-in profile sit behind Google
sign-in, so the screenshots cover their gates and `analysis-preview` only. The exam screens are
checked through code and need a signed-in pass on the preview.

## Acceptance criteria

- Audit items 1–24 fixed or listed as kept.
- No page outside `.nk`; Plus Jakarta Sans and Instrument Serif no longer load.
- `npm run lint`, `npm test`, `npm run build` pass; `npm run contrast` clean on every changed
  route in light and dark.
- Screenshots at 1440 and 390, light and dark, one per dynamic route.
- unslop checklist and template check pass.

## Test plan

1. Screenshots before and after (same route list as the audit).
2. Click through every tab, CTA, chip, palette cell and FAQ; toggle the theme; mobile menu.
3. Signed in on the preview: tick a subtopic, answer a practice question, start and submit a
   mock, take the daily challenge, open the analysis, edit the profile.
4. code-reviewer sub-agent, user review on PR #55, then commit.
