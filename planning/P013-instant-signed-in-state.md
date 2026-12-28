# P013 — Signed-in pages show your state without waiting for Firebase

## Goal
Every page with something signed-in on it waits for Firebase before showing it. On each page load the Firebase SDK first asks Google whether the saved account still exists (`accounts:lookup`, hard-coded in `initializeCurrentUser` → `reloadAndSetCurrentUserOrClear`, no setting turns it off). Only then does `onAuthStateChanged` fire. Measured on production in a signed-in Chrome (28 Dec 2026, after P012):

| Step on the Daily Challenge page | Time |
|---|---|
| HTML arrives | 0.06–0.09 s |
| Google's account check | 0.4–0.6 s (longer for a daily visitor, whose ID token has expired and is refreshed first) |
| Our result check | 0.10–0.12 s |
| Right screen shows | about 1.0–1.6 s |

Signed-out visitors wait too: the header's Sign in button stays disabled and the Daily Dose card shows a skeleton until Firebase says nobody is signed in.

Make every signed-in surface show the right state as soon as the page has hydrated, then reconcile with Firebase when it answers.

## Decisions
1. **Remember who signed in last.** `authSession` keeps the last signed-in user (`uid`, `displayName`, `email`) in localStorage (`sn_signed_in_user`). Each Firebase answer rewrites it, and signing out (Firebase answers `null`) removes it. `useAuthSession()` returns `{ user, firebaseUser, confirmed }` through `useSyncExternalStore`:
   - `user`: Firebase's user once it has answered, the remembered one before that.
   - `firebaseUser`: only Firebase's, so code that needs a token (`authedFetch`, Firestore) waits for it.
   - The server snapshot is "nobody, unconfirmed", so prerendered HTML never contains a user and hydration never mismatches. The remembered user appears in the render straight after hydration.
2. **Nobody remembered means signed out.** It is shown at once rather than after Firebase answers, because most visitors are signed out. The only person who sees a change is someone signed in before this release and not yet remembered. They see the signed-out state once, flipping to signed-in after about a second. From then on they are remembered.
3. **Firebase wins.** If Firebase answers with a different user, or with nobody (a session expired, signed out in another tab, site data partly cleared), every surface switches to that answer.
4. **Remember the last figures each section loaded.** `userDataCache` stores each section's last loaded data under `sn_cache_<name>_<uid>[_<key>]`, in a versioned envelope. A return visit shows the cached figures immediately, then replaces them with fresh ones once Firebase has answered. `useSignedInData()` does this for any section. Signing out clears every cache. A loader throws on failure, so a failed load keeps the kept copy instead of saving empty figures over it. Two partial exceptions: on the PYQ analysis page a failed trend falls back to the kept trend, and on the profile, with nothing kept, the parts that loaded still show. Saving a new attempt updates or forgets the caches it makes stale, so a figure the user just changed is never shown stale:
   - **Streak:** moved on by the server's own rule.
   - **PYQ mock counts and analyses:** forgotten.
   - **Profile:** forgotten after any save (challenge, mock, topic or practice answer).
5. **Results and drafts are already local.** Daily Challenge and PYQ mock results and drafts are already kept in localStorage per uid. `useStoredResult()` reads the local result synchronously for the remembered user. It calls the API only once Firebase has answered and only when nothing local exists, which is the same rule `getStoredResult` follows today. The local read becomes synchronous, so no surface waits for Firebase on this device.
6. **A test starts without waiting.** With no local result and no draft, the challenge (or PYQ mock) opens straight into the test, as it does today once the check finishes. If the server then reports a result from another device, the page switches to that result. The timer would have run for under a second. This only happens to someone who finished on another device, and the attempt cannot be submitted twice: the API answers 409 and the page shows the stored result.
7. **Actions still wait for Firebase.** Marking progress, saving answers and submitting all use Firebase's user. A click in the first second awaits `auth.authStateReady()` instead of failing.
8. **Streak across days.** Saving today's result moves the kept streak on, by the server's own rule, instead of dropping it. The streak changes at IST midnight, so a cached streak is used only on its own day. One exception: if yesterday's cache says the set was done, today starts from that count with today's set still open, which is exactly what the server will say unless the set was done on another device. Anything else waits for the fresh figure, as today.
9. **No new dependencies, no secrets, no server change.** The prerendered pages stay prerendered.
10. **The first visit after this release.** Nobody is remembered yet, so a signed-in user sees the signed-out state once, flipping when Firebase answers. On practice pages that includes the "keep your answers" strip, shown once to a signed-in user who already has 5 or more checked answers. From the next page load they are remembered.

## Rollout: one PR per area, each reviewed before it merges
- **A. Foundation, header, Daily Challenge.** `authSession`, `userDataCache`, `useSignedInData`, `useStoredResult`, plus the header, `/cat-prep/daily-dose/challenge` and its review page.
- **B. Daily Dose.** `DailyChallengeCard` fetches today's set without waiting for Firebase, and shows done or take from the local result. `DailyDoseStreakBanner` shows the cached streak.
- **C. PYQ.** Solved counts (`usePyqSolvedSummary`, with the mock counts cached), the mock page, mock review and mock analysis (analysis and trend cached per paper).
- **D. Learning, profile, practice.** `ProgressContext` (learning progress cached), `ProfileDashboard` (its whole payload cached), and the practice "keep your answers" strip (`useKeepAnswersPrompt`).

`RoadmapContent`'s landing event (`authStateReady`) and `usePracticeProgress` (local answers already show instantly, and the Firestore merge needs a token) stay as they are.

## Files
- New: `src/app/cat-prep/lib/authSession.ts`, `src/app/cat-prep/lib/userDataCache.ts`, `src/app/cat-prep/lib/useSignedInData.ts`, `src/app/cat-prep/lib/useStoredResult.ts`, `src/constants/userCache.ts`.
- A: `components/Header.tsx`, `daily-dose/challenge/components/DailyChallengePageClient.tsx`, `daily-dose/challenge/review/DailyChallengeReviewPageClient.tsx`, `lib/sectionedTestStore.ts` (synchronous local read), `lib/dailyChallengeStore.ts`.
- B: `components/DailyChallengeCard.tsx`, `components/DailyDoseStreakBanner.tsx`.
- C: `lib/usePyqSolvedSummary.ts`, `pyq/[paperSlug]/mock/PyqMockPageClient.tsx`, `mock/review/PyqMockReviewPageClient.tsx`, `analysis/PyqMockAnalysisPageClient.tsx`, `lib/pyqMockStore.ts`.
- D: `lib/ProgressContext.tsx`, `profile/ProfileDashboard.tsx`, `lib/keepAnswersPrompt.ts`.
- Tests in `src/__tests__/` for the session store, the cache, the streak roll-over, and the decision functions.

## Acceptance criteria
- A remembered signed-in user sees their name in the header and the right Daily Challenge screen (result, resume prompt or test) within the first render after hydration, with no "Loading…" step on this device.
- A signed-out visitor sees an enabled Sign in button and the sign-in gate immediately.
- The Daily Dose card, streak, PYQ solved counts, learning progress and profile figures show the last known values immediately, then update when fresh data arrives.
- Signing out clears the remembered user and every cache. After a sign-out, the next person on that browser sees nothing of the previous user's.
- Prerendered pages contain no user data, and no hydration warnings appear.
- Nothing can be saved under the wrong account: saving still uses Firebase's confirmed user.

## Test plan
- Unit: session store (hint read and write, a Firebase answer overrides the hint, sign-out clears hint and caches), cache envelope and version, streak roll-over, decision functions.
- `npm run typecheck`, eslint, `npm test`, production build.
- Local dev: signed-out flows (gate, header, card) and a planted hint.
- Production, in the signed-in Chrome: timings for the challenge page, Daily Dose, PYQ index and profile. Compare first-paint state against the final state.
- Independent code review on each PR before merging.
