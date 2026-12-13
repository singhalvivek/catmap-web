# U007 — The header no longer makes the page scroll sideways on phones

## Goal
On a phone the site header is wider than the screen, so the whole page can be dragged sideways. It is on every page that uses the shared header, which is nearly all of them, and it was first noticed on `/cat-prep/practice/pyq-by-topic` and `/cat-prep/syllabus-weightage`.

Measured against the dev server with Playwright, signed out, at 360 px:
- **While sign-in is being checked** the button reads "Checking…", which is wider than "Sign in". The page is 379 px wide at 360 px, 387 px at 320 px, and the label is cut off at the screen edge. Auth takes long enough on a slow connection that this is what a first-time visitor sees.
- **At 320 px, once settled,** the page is still 39 px too wide and "Sign in" is cut off: wordmark, Menu, theme toggle and the button need about 348 px of a 296 px bar.
- **Signed in** (not measurable without a Google sign-in, so checked by injecting the real markup): the account name (up to 92 px) and arrow replace the 62 px button, so the bar is wider still.

An earlier fix (the `max-width: 399px` and `379px` rules in `naksha.css`) shaved the gaps but left both of the first two causes, because it only tightened spacing.

## Decisions
1. **The button never changes width.** It always reads "Sign in" and stays `disabled` (and gets `aria-busy`) while auth is being checked. That removes the layout jump as well as the overflow. The word "Checking…" appears nowhere else.
2. **The account name may shrink.** The right-hand cluster, the account trigger and the name get `min-width: 0`, so the existing `text-overflow: ellipsis` on `.hdr-name` can work. The wordmark does not shrink. On a narrow phone a long name is cut, never the page.
3. **Below 360 px the bar compacts further:** the wordmark's name is 17 px instead of 21 px, its mark 24 px instead of 28 px, and the gaps and the button padding shrink. The wordmark name size becomes a CSS variable (`--wordmark-name-size`, defaulting to today's value) so the media query can change it without `!important`. The rules are scoped to the app header through a `site-header--app` class, so the footer and the home masthead, which use the same wordmark and `.site-header` classes but have no sign-in button and already fit, are untouched. The wordmark's own gap is an inline style and is deliberately left alone.
4. **One concern.** Only the header's width is changed. No colours, copy, menu behaviour or desktop layout.

## Files affected
- `src/app/cat-prep/components/Header.tsx` — constant label, `aria-busy`, the `site-header--app` and `site-header__tools` classes, `min-width: 0` on the account block.
- `src/app/components/Wordmark.tsx` — a `wordmark` class, and the name size read from `--wordmark-name-size`.
- `src/app/naksha.css` — the below-360 rules, next to the existing narrow-phone rules.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] At 320, 360, 375, 390 and 412 px, on the home page, `/cat-prep`, a topic, a subtopic, `/cat-prep/pyq`, `/cat-prep/practice`, `/cat-prep/practice/pyq-by-topic`, `/cat-prep/syllabus-weightage`, `/cat-prep/how-to-prepare`, `/cat-prep/daily-dose` and `/privacy`, the page is no wider than the screen: `scrollWidth` equals `clientWidth`. This holds immediately after load (auth still being checked) and after it settles.
- [ ] With a long account name injected into the header (signed-in markup), the same holds, and the name is truncated with an ellipsis.
- [ ] "Sign in" is fully visible at 320 px.
- [ ] The header looks the same as before at 400 px and wider, in light and dark.
- [ ] Lint, types, tests and build pass.

## Test plan
- Playwright sweep (the scratchpad script used to find this): widths × routes, early and settled, signed-out and with injected signed-in markup; every cell must show no overflow.
- Screenshots of the header at 320, 360 and 412 px, light and dark, before and after.
- Desktop and tablet widths: confirm the header is unchanged.

## Out of scope
- Redesigning the header or the Menu.
- Any other source of horizontal overflow on a page body (none was found by the sweep).
- A permanent automated viewport test. It would need Playwright in CI, which is not installed there.
