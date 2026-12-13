# SEO004 — Site-wide roadmap FAQ as native `<details>`, with correct heading levels

## Goal
Review feedback on the SEO003 pages found two outline problems in the older FAQ at the foot of `RoadmapContent`:
1. Its heading was an `h3` that followed the new `h2` "… at a glance", so the outline filed a site-wide FAQ under a topic block.
2. Its toggle was a `<button>` inside an `h4` whose text carried a typed `+`/`−`. The glyph had `aria-hidden`, but extractors that ignore it read it as heading text.

## Change
`RoadmapContent.tsx`: the FAQ becomes a `<section aria-labelledby>` with an `h2` and `<details class="guide-faq">` items (same markup as the SEO003 FAQ and How to prepare). The mark is drawn in CSS, so no glyph is in any text. The `openFaq` state and the inline button styles go. Answers were already in the HTML; they still are.

Not changed: section order. The topic details come in through `beforeFooter` below the footer-side blocks; moving them is a larger change with no accessibility gain.

## Files affected
- `src/app/cat-prep/components/RoadmapContent.tsx`
- `planning/00-index.md`

## Acceptance criteria
- [ ] The FAQ heading is an `h2`; the questions are `<summary>` elements with no heading wrapper or typed glyph.
- [ ] Clicking a question opens and closes it with no JavaScript state.
- [ ] CI passes.

## Test plan
CI (lint, types, tests, build); after deploy, check `/cat-prep/algebra` for `roadmap-faq-title` and that no `+` follows a question in the FAQ.
