# C004 — Sign-in, practice and error tracking

## Goal
GA4 should say which features people use and which ones fail. Since C002, page views cover visits to every page (analysis, review, profile, essays, practice sets). Three things still left gaps:

1. **Sign-in was miscounted.** `Header` sent `signin_completed` from its auth listener whenever a user appeared. Firebase restores a saved session on every page load, and `Header` mounts on every page, so a signed-in user "completed sign-in" on every page they opened. Eleven buttons call `signInWithPopup` directly; only four sent `signin_clicked`, and none reported a failed or abandoned sign-in. Nothing told GA who is signed in, so signed-in and signed-out visitors couldn't be compared, and one person on phone and laptop counted twice.
2. **Practice was invisible.** Quant, VARC, RC, DILR, PYQ-by-topic and the PYQ paper reader sent no events at all. A page view says a set was opened, not whether anyone answered a question.
3. **Errors were invisible.** A feature that throws (a render error, a failed promise) left no trace in GA, so "nobody uses it" and "it's broken" looked the same.

## Changes
- `src/constants/analyticsEvents.ts` (new): event names, sign-in locations and practice features as constants and union types.
- `src/app/cat-prep/lib/googleSignIn.ts` (new): `signInWithGoogle(location)` sends `signin_clicked`, then `signin_completed` (`method`, `is_new_user` from Firebase's `getAdditionalUserInfo`, `trigger_location`) or `signin_failed` (`trigger_location`, `reason`: the Firebase error code, e.g. `auth/popup-closed-by-user`), and rethrows so each caller keeps its own error handling. `signOutOfGoogle()` sends `signed_out`. All eleven sign-in buttons and the one sign-out use these.
- `Header.tsx`: the auth listener no longer sends `signin_completed`.
- `src/lib/firebase.ts`: one auth listener per page load sets GA's `user_id` to the Firebase uid (a random ID, not an email or name) and the user property `signed_in` (`yes` / `no`). Only pages that already load Firebase pay for it; the home page doesn't load Firebase and is unchanged.
- `usePracticeProgress(storageKey, feature)`: checking an answer sends `practice_answer_checked` with `feature` (`quant`, `varc`, `varc_rc`, `dilr`, `pyq_topic`, `pyq_paper`), `set_key` (the storage key), `question_number` and `result` (`correct`, `wrong` or `ungraded` when the question has no key). It lives in the hook every player already uses, so there's one call site. `NO_ANSWER_SENTINEL` moves to `practiceProgressStore.ts`, which the hook and both players import.
- Errors: `client_error` with `kind` (`render`, `error`, `rejection`), `message` (first 100 characters) and `page`. `ErrorBoundary` sends `render`. A window listener in `GoogleAnalytics` sends the other two, at most 5 per page load, so one looping error can't flood GA.

## GA4 setup (Admin, no code)
Register these as custom dimensions, so reports and the Data API can break events down by them: event-scoped `feature`, `result`, `trigger_location`, `reason`, `kind`, `auth_state`, `paper_slug`, `is_new_user`; user-scoped `signed_in`. Mark `practice_answer_checked` as a key event once it first arrives.

## Acceptance Criteria
- [ ] Reloading a page while signed in sends no `signin_completed`.
- [ ] Signing in from any button sends `signin_clicked` then `signin_completed` with that button's `trigger_location`; closing the popup sends `signin_failed` with `reason: auth/popup-closed-by-user`.
- [ ] Signing out sends `signed_out`.
- [ ] After sign-in, GA hits carry `uid` (user_id) and `signed_in=yes`.
- [ ] Checking an answer in each of the six practice features sends one `practice_answer_checked` with the right `feature` and `result`; re-checking the same question sends nothing.
- [ ] A thrown error sends one `client_error`; more than 5 on a page send no more.

## Test Plan
- `npm run build && npx next start`. In DevTools, `dataLayer.filter(a => a[0] === "event")` after each step.
- Signed in: reload `/cat-prep`, no `signin_completed`. Sign out: `signed_out`. Sign in from the header: `signin_clicked`, `signin_completed`. Open the sign-in popup and close it: `signin_failed`.
- Open one set per practice feature, answer and check a question: one `practice_answer_checked` each.
- In the console: `setTimeout(() => { throw new Error("c004 test") })`, then `client_error` with `kind: "error"`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` pass.
