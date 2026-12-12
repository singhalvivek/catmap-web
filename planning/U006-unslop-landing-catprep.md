# U006 — Unslop pass on the landing page and /cat-prep

## Goal

Run the [unslop](https://github.com/heydamir/unslop) skill (by Damir Sokolovsky, CC BY 4.0)
on two pages, whole: the landing page `/` and the roadmap page `/cat-prep`. This spec holds
the audit and two alternative plans. **Pick one before any code changes.**

- **Plan A — Polish (we have a design).** Keep the U001 editorial language. Fix only what
  the audit found.
- **Plan B — Full unslop (as if we had no design).** Derive a new direction from the product
  and run all nine passes.

Branch: `feat/u006-unslop-landing-catprep` (cut from `staging`).

## Files affected

| Page | Files |
| --- | --- |
| `/` | `src/app/page.tsx`, `src/app/components/home/*` (Hero, HomeHeader, RoadmapPlate, RoadmapPreview, SectionHeading, SurfaceList, Figures, WhyItWorks, StartHere, FaqAccordion) |
| `/cat-prep` | `src/app/cat-prep/page.tsx`, `src/app/cat-prep/components/` (Header, roadmap tree, tabs, callouts) |
| Shared | `src/app/globals.css` (tokens, `.ed-*` classes). Plan A barely touches it; Plan B rewrites tokens. |

## Audit

Screens captured at 1440, 768 and 390 with `npm run shot`. unslop rates this as **light slop**:
U001 already removed the heavy signs (gradients, emoji, card grids, invented stats). What is left:

### Both pages

1. **Uppercase tracked eyebrows everywhere.** `FREE · NO ACCOUNT NEEDED`, `5 PARTS`,
   `COUNTED, NOT ESTIMATED`, `THE POINT OF IT`, `THREE WAYS IN`, `IF YOU HAVE NOT STARTED YET`,
   `BEFORE YOU ASK`, `CAT PREPARATION`, `NEW HERE`, `DAILY DOSE`, and the wordmark's
   `FREE CAT PREPARATION`. 7 `uppercase` rules in `globals.css`, tracking 0.06–0.14em.
2. **One section template repeated.** Every section is eyebrow → hairline → serif heading →
   rule list. This is the same "one template four times" problem U001 called out, in a new style.
3. **Hard offset accent shadows.** `4px 4px 0` / `6px` / `7px` / `8px` teal on buttons and the
   roadmap plate (`globals.css:177,185,190`, `RoadmapPlate.tsx`). A trend (neo-brutalist), not
   a decision.
4. **Two teals in the light theme.** `--accent #0d8b7f` and `--accent-bright #2dd4bf` both
   appear: the active QA chip, the plate's side bar, the Telegram button, and the hero links'
   underline.
5. **Weights 600–700** in labels and figures (`Figures`, `SurfaceList`, `StartHere`, `Header`).
6. **Three button styles** on one screen: ink fill + offset shadow, outline, bright-teal fill
   with `→`.
7. Known U002 defect: `--ink-faint` fails AA for meta text.

### Landing `/`

8. **Italic, coloured word for emphasis** in the headline (`last paper`). U001 flagged
   "a single word in teal" as a tell; this is the same move.
9. **The figures slab repeats the surface list.** 39 / 870+ / 61 / 329 already sit in the
   surface list's right column. The navy band shows them a second time, as four equal teal
   numbers. U001's own principle said navy is ink, not a background slab.
10. **Two teal left-border bars** (hero subhead, pull quote). The same device is used twice.
11. **"Where to start" is a second rule list** with the same structure as "What is inside".
12. **Mobile:** the roadmap plate starts below the first screen, and the header shows only
    "Past papers".

### Roadmap `/cat-prep`

13. **Generic subtitle.** "Follow structured learning paths across all three sections" could
    belong to any product. The eyebrow `CAT PREPARATION` repeats the title.
14. **Two stacked callouts before the content** (New here, Daily Dose), each with a different
    border treatment. On mobile the roadmap starts after about 1.7 screens.
15. **Misaligned right column.** Lesson counts end around x=1055 while the chevrons sit at
    x=1163.
16. **Noise for new visitors.** Empty `0% read` rings and a `0/61` bar are the first data a
    new visitor sees.
17. **Mobile tab row cuts off** at "Ho…" with no sign that it scrolls.
18. **The Telegram band** is a second navy slab with the bright teal.

Copy is mostly good: specific, honest, and every number is derived. unslop's copy pass would
change little. It should **not** rewrite the copy fixes from `StudyNaksha_Website_Copy_Fixes.md`.

---

## Plan A — Polish (keep the U001 design)

**Direction:** the existing one. Paper and ink, Instrument Serif headlines, Plus Jakarta Sans
UI, deep teal `#0d8b7f` as the only accent. No new fonts or tokens.

| Pass | Landing `/` | `/cat-prep` |
| --- | --- | --- |
| Spacing | Same padding for every rule list; tighten the eyebrow-to-heading gap | Align lesson counts and chevrons to one right edge; one row height in the tree |
| Color | Drop `--accent-bright` from the light theme (plate bar, link underlines). Figures band stops being a navy slab | Active QA chip in deep teal; Telegram band becomes a hairline-ruled strip on paper |
| Icons | No change (no emoji, arrows are consistent) | No change |
| Copy | Headline loses the coloured italic word; check trailing periods on headings | Subtitle says what this page does, e.g. "61 subtopics in the order to study them, each with its lessons". Drop the duplicate eyebrow |
| Type | Eyebrows in sentence case at 0 tracking, weight 500; no 600–700 outside figures; wordmark tagline in sentence case | Same eyebrow fix; section names at 500 |
| Layout | Merge the figures into the surface list (they are already there) or shrink them to one quiet line under the hero; make "Where to start" visibly different from the list above (three columns or inline links) | Merge New here and Daily Dose into one slim "Next up" row so the tree starts higher; fade the tab row's edge on mobile |
| Details | Replace the offset shadows with a flat ink button plus a 1px hairline; one button system: primary ink, secondary outline, text link | Same button system; hide 0% rings and the 0/61 bar until progress exists (keep the elements, so no behaviour changes) |
| Visuals | Keep the live roadmap plate as the hero's one moment | The winding numbered route is the moment; give completed stations the accent |
| Motion | Check `ScrollReveal`: at most one entrance on load | No change |

**Risk:** low. Mostly class-level changes on two pages. Shared `.ed-*` classes that change
(eyebrow, button) also restyle other pages, which is the direction U002 wants anyway.

## Plan B — Full unslop (as if there were no design)

**Direction** (unslop's five lines):

- **Product.** A free, ordered route through the CAT syllabus to the official past papers,
  for aspirants studying on their own.
- **Character.** Patient, exact, quietly encouraging.
- **World.** *Naksha*, a map: survey sheets, route lines, station markers, contour paper.
  The neutrals stay warm paper; the accent comes from a route line.
- **Moments.**
  1. Landing hero: the syllabus drawn **as a route map**, built in code from `data.json`.
     Three section lines (QA, DILR, VARC) run through the chapter stations and end at a
     "CAT 2025 Slot 3" terminus. Honest data, nothing invented.
  2. `/cat-prep`: the existing winding tree becomes that map. Completed stations fill in, and
     the line you are on carries the accent.
- **Signature.** The station marker, a ring that fills when done. It is used for progress
  everywhere instead of `0% read` rings and bars.

| Pass | What changes |
| --- | --- |
| Spacing | Re-cut both pages on the 4px scale; landing sections 96–128 apart |
| Color | New ramp: warm paper (unslop "warm" ramp). One accent from the world, either a route vermilion (about `#b8431f`, AA to be verified) or the existing teal if you want to keep brand continuity. No navy slabs |
| Icons | lucide at 16/1.5 for the few UI icons; arrows stay |
| Copy | Headline names the product's promise in its own nouns (syllabus, papers, order); no italic emphasis; sentence-case labels |
| Type | UI in **Instrument Sans**, headlines in **Newsreader** (or keep Instrument Serif), a mono (**IBM Plex Mono**) for counts and years. New fonts need approval under CLAUDE.md |
| Layout | Landing: a scene hero, with the route map edge to edge and the headline on its calm side; surfaces become map "lines" rather than a numbered list; figures removed (the map shows them). `/cat-prep`: one-line page header, progress inside the tabs, the map first |
| Details | Radii by size (8 controls, 12 cards) instead of square plus offset shadow; tabular figures |
| Visuals | No generated images. The map is built in SVG/HTML from data |
| Motion | One entrance on load: the route line draws once (`stroke-dashoffset`), respecting `prefers-reduced-motion` |

**Risk:** high. New tokens and fonts reach every page and collide with U002 (pending), which
has its own settled decisions. If you choose B, build it as previews first (`/home-preview`,
`/cat-prep-preview`, as U001 Phase A did), compare, then swap in and fold the token changes
into U002.

---

## How to run it

Start a new Claude Code session in `catmap-web` (or run `/reload-plugins`) so `/unslop` loads.

**Plan A**

```
/unslop the landing page (src/app/page.tsx, src/app/components/home) and the /cat-prep page, whole.
Polish mode: keep the U001 editorial design, palette, fonts and every copy fact.
Follow Plan A in planning/U006-unslop-landing-catprep.md. Functionality is frozen.
```

**Plan B**

```
/unslop the landing page and the /cat-prep page, whole, treating them as having no design.
Use the direction in Plan B of planning/U006-unslop-landing-catprep.md.
Build as /home-preview and /cat-prep-preview; do not touch / or /cat-prep yet. Functionality is frozen.
```

## Acceptance criteria

- Every audit item above is fixed or marked as deliberately kept.
- No behaviour change: the same links, gates, saved progress keys, FAQ content and analytics events.
- Text contrast is AA in light and dark (`npm run contrast`).
- `npm run lint`, `npm test` and `npm run build` pass.
- unslop's checklist passes, including the template check.

## Test plan

1. `npm run shot` before and after at the three viewports; compare side by side.
2. `npm run contrast` for both themes.
3. Click every CTA and tab on both pages; expand the FAQ; toggle the theme.
4. While signed in, tick a subtopic and confirm the roadmap progress still saves and shows.
5. Run the code-reviewer sub-agent, then user review, then commit.
