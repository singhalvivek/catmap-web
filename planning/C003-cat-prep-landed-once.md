# C003 — `cat_prep_landed` once per visit, with the right sign-in state

## Goal
`cat_prep_landed` is meant to count arrivals at the roadmap. GA4 showed it twice for one visit, and it reports signed-in visitors as signed out:

1. Every roadmap route (`/cat-prep`, `/practice`, `/pyq`, `/daily-dose`, topic and subtopic pages) mounts its own `RoadmapContent`. The "already sent" guard was a `useRef`, which starts fresh in each mount, so every client navigation between those routes sent the event again.
2. The event read `isLoggedIn` at mount. Firebase restores a saved sign-in asynchronously, so at that moment `auth.currentUser` is still null and `auth_state` was `signed_out` for nearly everyone.

Fix: the guard becomes a module-level flag, which lives for the page load, and the event waits for `auth.authStateReady()` before reading `auth.currentUser`.

## Files Affected
- `src/app/cat-prep/components/RoadmapContent.tsx`
- `planning/00-index.md`: new row C003.

## Acceptance Criteria
- [ ] Landing on any roadmap route sends one `cat_prep_landed`.
- [ ] Moving between roadmap routes in the app (`/cat-prep` → `/cat-prep/practice` → `/cat-prep/pyq`) sends no more.
- [ ] A full reload sends one again (a new page load is a new landing).
- [ ] A signed-in visitor's event has `auth_state: signed_in`; a signed-out visitor's has `signed_out`.

## Test Plan
- `npm run build && npx next start`. Open `/cat-prep`, then in DevTools run `dataLayer.filter(a => a[1] === "cat_prep_landed")`: one entry.
- Click to Practice, then PYQ: still one entry.
- Sign in, reload: one entry with `auth_state: "signed_in"`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
