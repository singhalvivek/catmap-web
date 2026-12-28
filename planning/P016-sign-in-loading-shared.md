# P016 — Every sign-in button and page loader uses the shared pieces

## Goal
P014 added `useSignInAction` (a Sign in button's action and its error message) and `PageLoading` (the full-page "Loading…"), and moved the four timed-test and review pages onto them. Five other places still had their own copy of the same sign-in handler, and the PYQ analysis page its own loading screen. Move them over, without changing behaviour.

## Decisions
1. `useSignInAction` also returns `signing` (true from the click until Google's window closes), which the practice "keep your answers" strip needs for its busy button. The other callers ignore it.
2. Moved: Daily Dose card, header Sign in button, practice keep-your-answers strip, profile sign-in panel, PYQ analysis sign-in panel. Sign-in locations, error text and where it shows are unchanged.
3. The header keeps its own error state for the two failures that are not its button's: a redirect sign-in Google refused, and a failed sign-out. It shows whichever error is present, the button's first, but only while signed out (once someone is signed in the button is gone, so its old error can never hide a sign-out failure); clicking Sign in clears both, as before.
4. `SignInModal` stays as it is: it closes itself when sign-in succeeds or the open-in-browser prompt takes over, shows no error message, and so needs the raw outcome the hook deliberately swallows.
5. The PYQ analysis page's loading screen becomes `PageLoading`. Its "Loading…" text goes from 14px to 15px, matching the review pages since P014. The profile keeps its own loading view, which keeps the header on screen.

## Files
- `src/app/cat-prep/lib/useSignInAction.ts` (`signing`), `components/PageLoading.tsx` (header comment).
- `components/DailyChallengeCard.tsx`, `components/Header.tsx`, `components/practice/KeepAnswersStrip.tsx`, `profile/ProfileDashboard.tsx`, `pyq/[paperSlug]/analysis/PyqMockAnalysisPageClient.tsx`.
- `src/__tests__/useSignInAction.test.ts` (new).

## Acceptance criteria
- No Sign in button calls `signInWithGoogle` or `signInErrorMessage` directly except `SignInModal`; the header still uses `signInErrorMessage` for a refused redirect sign-in, which is not its button.
- Each Sign in button signs in from the same location and shows the same message on failure as before; the strip's button still reads "Signing in…" while busy.

## Test plan
- Unit: the hook's idle state, a successful sign-in (location, busy on then off) and a failed one (message, busy off).
- `npx tsc --noEmit -p .`, eslint on changed files, `npx vitest run`.
