# SEC002 — Back off after a failed Google key fetch; announce the sign-in check to screen readers

## Goal
Two follow-ups left open by SEC001 (#81) and U007 (#87).

1. **Failed key fetches are not remembered.** Every route that acts on a user waits on Google's signing keys. When that fetch fails and no key is cached, `fetchedAt` never advances, so each request with an unknown key id starts another fetch to Google, one at a time, however often they arrive. The fetch now has a 5-second timeout, but a Google outage or a flood of junk tokens still turns into a steady stream of calls. A short back-off after a failure stops that, and keeps the user routes answering 503 quickly instead of each waiting for its own failed fetch.
2. **The sign-in check is silent to a screen reader.** U007 made the header button read "Sign in" at all times (disabled and `aria-busy` while the sign-in state is checked) to stop the layout jumping. A disabled "Sign in" says that the control is unavailable, but not why.

## Decisions
1. **Back-off after failure: 30 seconds.** After a failed key fetch, no new fetch is started for 30 seconds (`FAILED_FETCH_BACKOFF_MS`). In that window:
   - a key already held is used, as the code already does when a refetch fails (a key Google has just rotated out still verifies the tokens it signed);
   - with no key held, the request fails at once with `KeysUnavailableError`, which `requireUser` already turns into a 503, not a 401, so a signed-in user is not told they are signed out.
2. **A success clears it.** The first successful fetch resets the back-off, and a failure never shortens or extends the existing one-minute limit on refetching for an unknown key id.
3. **Shared by all callers.** The back-off lives in `verifyIdToken.ts`, the only place that fetches the keys, so no route changes.
4. **Screen-reader status, not a changed label.** The header gets a visually hidden `role="status"` element that says "Checking sign-in…" while the check runs and is empty afterwards, using the existing `ed-sr-only` class. The button, its width and the layout stay as U007 left them.

## Files affected
- `src/lib/verifyIdToken.ts` — back-off constant, the failure timestamp, and the check in `signingKey`.
- `src/__tests__/verifyIdToken.test.ts` — three new cases.
- `src/app/cat-prep/components/Header.tsx` — the status element.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] After a failed key fetch with no key held, a second request inside 30 seconds does not call `fetch` and rejects with `KeysUnavailableError`.
- [ ] Once 30 seconds have passed the next request fetches again, and a successful fetch is cached as before.
- [ ] After a failed refetch with an expired key held, requests inside the window keep verifying with that key and do not fetch.
- [ ] A bad token is still `InvalidTokenError` (401), never `KeysUnavailableError`, and the one-minute unknown-kid limit still holds.
- [ ] While the sign-in state is being checked the header contains a `role="status"` element reading "Checking sign-in…", visually hidden; once settled it is empty. The button looks and measures the same as before.
- [ ] Lint, types, tests and build pass.

## Test plan
- Unit, with a stubbed `fetch` and fake timers: failure then immediate retry (no second fetch, 503 class); retry after the window; failure with an expired cached key; success resets the window.
- Header: the existing 320–412 px sweep still shows no overflow (the status element is absolutely positioned).

## Out of scope
- Token revocation (a token stays valid for up to an hour after sign-out). Checking it needs the Firebase Admin API or an extra call per request, and is a separate decision.
- Retrying a failed fetch in the background, and caching keys across server instances.
