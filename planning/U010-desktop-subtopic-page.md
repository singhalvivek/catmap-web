# U010: Subtopic as a page on desktop, with the syllabus outline on the left

Status: 🔄 in progress

## Goal

Today, on desktop, opening a subtopic slides a drawer over the roadmap and dims the tree. The owner asked
for a document-style layout instead (mockup approved 31 Dec 2026):

- The syllabus tree stays on the left, always open, like the outline beside a Google Doc.
- The subtopic's content is the page, centred.
- There is no drawer and no dimmed tree.

Phones and tablets below 1024px keep today's bottom sheet.

## Design

- **One DOM for both widths, laid out by CSS.**
  - The roadmap root carries `data-reading` while a node is open.
  - At ≥1024px that turns the area under the nav into a grid: the outline, then the page (the reader, the
    route's overview and its sibling links).
  - The hero and the map are hidden. The scrim is hidden, and the reader is static and centred.
  - No width is read before hydration, so the first paint is right at every width. The server HTML is
    unchanged for crawlers.
- **The reader is not a dialog on desktop.** `useMinWidth` (null until mount) turns off `role="dialog"`,
  `aria-modal`, the focus trap and Escape-to-close. The close button reads "Back to the map" and returns to
  the roadmap at that topic.
- **The outline (`SyllabusOutline`) has:**
  - the three sections as line badges, and their topics with done/total counts
  - one topic expanded at a time (the open subtopic's topic by default)
  - subtopics with status dots, the current one marked `aria-current`
  - a subtopic search, and a collapse toggle that narrows it to a rail
- **Additions to the reader, at every width:**
  - "subtopic N of M" beside the topic name
  - a line with how many CAT questions the subtopic had in the weightage window (`NODE_WEIGHTAGE`)
  - buttons to the short notes, the matching practice chapter and the past-paper topic page (via
    `PYQ_TOPIC_NODE` and `PYQ_TOPIC_PRACTICE_CHAPTER`, falling back to the parent topic)
  - previous/next subtopic links at the foot
- **Analytics:** `subtopic_clicked` gains `from` (`map` | `outline` | `pager`).

## Files

- `src/app/cat-prep/components/RoadmapContent.tsx`: the layout container, the outline, and placing the reader
  in the page.
- `src/app/cat-prep/components/SyllabusOutline.tsx` (new)
- `src/app/cat-prep/components/details/`: DetailsPanel, NodeHeader, ReaderStudyLinks (new), ReaderPager (new)
- `src/app/cat-prep/lib/useMinWidth.ts` (new), `src/app/cat-prep/lib/useDialog.ts` (an `enabled` flag)
- `src/lib/pyqTopicLinks.ts` (new; shared with the past-paper topic pages)
- `src/app/naksha-learn.css` (the outline and the reading layout)

## Acceptance

- At 1280px and above, opening a subtopic shows the outline on the left and the subtopic as the centred page.
  No scrim. The page scrolls with the window, and the outline stays pinned under the nav.
- Clicking another subtopic in the outline swaps the page and scrolls to its top. The URL and h1 follow.
- A subtopic URL loaded directly renders in that layout on first paint at desktop width.
- Below 1024px everything behaves as before (bottom sheet, swipe to close, focus trap).
- Keyboard: Tab moves from the outline into the page with no trap. "Back to the map" returns to the map.

## Test plan

- `tsc`, eslint and the unit tests (the helpers).
- On a local server, Playwright screenshots at 1440×900 and 390×844 of a subtopic URL.
- An independent fresh-eyes walkthrough on phone and desktop before hand-back.
