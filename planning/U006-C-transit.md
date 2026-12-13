# U006-C — Transit-diagram redesign of `/` and `/cat-prep`

Follow-up to [U006](U006-unslop-landing-catprep.md). Plan B (naksha route map, commit 2530977)
still read as the U001 site with new fonts: cream paper, a serif headline, mono meta, hairline
boxes. This pass pushes both pages into a new direction with full creative freedom (copy,
order, sections, palette, fonts, layout). Branch: `feat/u006b-unslop-naksha` (PR #55, side
branch; staging and production untouched).

## Audit of Plan B (what this fixes)

1. Same skeleton as U001: cream, serif display, mono labels, hairline boxes.
2. Every home section is one template: serif h2, note, list.
3. Mono set as prose (hero facts, map hint, "New here", "Before you ask", wordmark strap).
4. Accent spread everywhere (five orange meta strings, QA line, links), so nothing leads.
5. Boxes in boxes: map frame plus terminus box, NextUp two-cell card, three tab boxes, three cards.
6. Header and footer unchanged.
7. Home route map is a grid of dots, not a map; lines do not connect; the black terminus box is
   the loudest thing on it.
8. Hero facts column floats beside the headline with dead space.
9. "What is inside": five identical timeline rows, meta 600px from its title.
10. "Why" pull quote competes with the headline.
11. "Where to start" is the three-equal-cards row.
12. Mobile map: three columns of ~9px text.
13. `/cat-prep` title "CAT Preparation Roadmap" is generic; tab bar looks like any tab bar.
14. NextUp card before the content; Daily Dose is not part of Learn.
15. Subject tabs are three bordered boxes with empty rings and "0% read".
16. The 48px zigzag route reads as a broken grey line; a chevron box on every row; the open row's
    black chevron is the heaviest thing on the page.
17. FAQ questions at weight 600 under a mono eyebrow.

## Direction

- **Product.** A free, ordered route through the whole CAT syllabus to the official past papers,
  for aspirants preparing on their own.
- **Character.** Bold, legible, dependable: a map you cannot get lost on.
- **World.** A metro system diagram: coloured lines at 0, 45 and 90 degrees, stations as ticks,
  interchanges as ink-ringed roundels, line bullets, platform signage. White signage surfaces,
  near-black ink; dark mode is night signage, near-black with brightened lines.
- **Moments.**
  1. Home: the syllabus as a full-width line diagram built from `data.json`. QA, DILR and VARC
     are three coloured lines with their real topics as stations, converging on one interchange,
     "Past papers", whose station name is the newest paper (`NEWEST_PYQ`). Stations link to topics.
  2. `/cat-prep`: the selected section as an in-train **strip map** (the one above the doors):
     one horizontal line in the line colour, every topic a station, subtopic count under each,
     the part you have read drawn solid, the next station marked. The route list below follows it.
- **Signature.** The line bullet (`<LineBullet subjectId>`): QA, DILR, VARC on a tile in their
  line colour, wherever a section is named. Nowhere else.

## Shared foundation (done before the page work; page agents do not edit these)

| File | What |
| --- | --- |
| `src/app/naksha.css` | Tokens and shared primitives only, scoped to `.nk`. Signage ramp, three line colours (`--nk-line-1..3`, `[data-line]` sets `--nk-line`), ink as the chrome accent, `.display` in Archivo 600, header/footer/buttons, `.nk-bullet`, `.nk-station` |
| `src/app/naksha-home.css` | Home styles (owned by the home work) |
| `src/app/naksha-learn.css` | Learn styles (owned by the Learn work) |
| `src/app/layout.tsx` | Archivo (400/500/600) as `--font-nk-sans`, IBM Plex Mono as `--font-nk-mono`; Newsreader and Instrument Sans removed |
| `src/app/components/LineBullet.tsx` | The signature component |
| `src/app/cat-prep/lib/subjectMeta.ts` | `SUBJECT_LINE` maps section id to line 1/2/3 |

Palette (contrast measured): light paper `#fafaf8`, sunk `#efefec`, ink `#111214`, soft `#474a50`,
faint `#5f636a`; lines QA `#c4362b`, DILR `#1c5bbf`, VARC `#11794a` (white text ≥ 5.4:1).
Dark paper `#0f1012`, ink `#f2f2ef`, soft `#b4b6ba`, faint `#8f9298`; lines `#ff6a55`, `#5c9bff`,
`#3fbf7a` with dark text.

## Rules for both pages

- Chrome is monochrome. Line colours only where they mean a section. No other hues, no gradients,
  glows or coloured shadows.
- Archivo for all text; headlines 600, everything else 400/500; IBM Plex Mono only for figures
  and counts. No serif, no italic, no uppercase tracked labels, no trailing periods on short strings.
- 4px grid. Radii: controls 8, cards 12, bullets 6. No boxes inside boxes.
- One entrance at most (the diagram's lines draw once, off under reduced motion). Named
  transitions only.
- Keep every link target, analytics event, `data-section` id, saved-progress key, gate and FAQ
  content. Copy may be rewritten; numbers only from `homeCounts`/data, nothing invented.
- Mobile 390px: diagrams turn upright or simplify; no text below 11px.

## Home `/` — new structure

1. **Hero** (`data-section="hero"`): the line diagram is the hero, full width. Headline and two
   actions (Open the syllabus / Sit a past paper) sit in a calm area. The old facts column becomes
   a small signage block (`data-section="figures"` moves there).
2. **Lines and services** (`surfaces`): the five surfaces as a station-information board, not a
   timeline.
3. **Where to start** (`start_here`): three entry points, not three equal cards.
4. **Why it is built this way** (`why_it_works`): a short passage; the pull line no longer
   outranks the headline.
5. **FAQ** (`faq`).

Removed: the top reading-progress bar (`.read-progress`), the floating facts column.

## `/cat-prep` (Learn mode only) — new structure

Compact signage header with a specific title, mode nav as a quiet row; the three sections as line
selectors using `LineBullet` with read progress (no empty rings or "0% read" before any progress);
the strip map; the route as one straight line in the line colour with topics as stations and
subtopics as stops (no zigzag, no chevron boxes); NextUp folded into the strip map's next-station
marker, Daily Dose a quiet link; feedback and FAQ as ruled strips. Practice, PYQ and Daily Dose
modes keep U002 (they do not carry `.nk`).

## Acceptance criteria

- Audit items 1–17 fixed.
- No behaviour change beyond the listed removals: same links, events, gates, progress keys, FAQ.
- AA contrast in light and dark (`npm run contrast -- / /cat-prep`).
- `npm run lint`, `npm test`, `npm run build` pass.
- unslop checklist passes, including the template check.

## Test plan

1. Screenshots at 1440 and 390, light and dark, before and after.
2. Click every station, CTA, tab and FAQ item; toggle the theme.
3. Signed in: tick a subtopic, confirm progress saves and the strip map advances.
4. code-reviewer sub-agent, user review on the PR #55 preview, then commit.
