# P014 — One shared core for the timed-test pages

## Goal
The Daily Challenge and PYQ mock pages were near-copies after P013 (148 lines each), and so were their review pages. Each copy held the same rules: a resume pick tied to the account it was made for, a draft cleared only for Firebase's own user, the landed event sent once with the final state, the test allowed to track its start and to save only once Firebase has answered. A fix to one copy could miss the other. Move the shared logic into one hook per page kind, with no change in behaviour. Each page keeps only its own copy, links and components.

## Decisions
1. **`useAttemptPage(config, id, testId)`** holds the test page's state and actions. `config` holds each feature's result store, draft get/clear, sign-in location, and event names (in `ANALYTICS_EVENT`) plus the parameter that carries the id (`challenge_date`, `paper_slug`). The hook depends on the draft functions and event strings, not on the objects around them, so a config written inline would not re-read the draft on every render. `testId` is null when there is no test (no Daily Challenge today). It returns the uid, screen, prior result, the sign-in action, `resume`, `startFresh`, and `testView` (`initialState`, `trackStart`, `canSave`). The page still writes `key={uid}`, because a key cannot be spread into JSX.
2. **`useReviewPage(store, id, location)`** returns the review page's screen (`loading`, `sign_in`, `no_result`, `review`) and the sign-in action. It is a discriminated union: only the `review` screen carries the result, so the pages need no extra null check.
3. **`useSignInAction(location)`** is the Sign in button's action plus the message shown when it fails. The four pages use it. Header, Daily Dose card, profile, PYQ analysis and the practice strip keep their own handlers for now.
4. **The pure rules live in `attemptScreen.ts`**: `choiceFor`, `draftForTest`, `answeredCount`, `reviewState`. They are unit-tested without React.
5. **`PageLoading`** is the one "Loading…" screen for all four pages. The review pages' text grows from 14 px to 15 px, the size the test pages already used. They also lose `text-sm`'s 20 px line height and take the inherited one. It is the same colour (`ed-muted` and `text-ink-faint` are both `--ink-faint`). All of this is cosmetic.
6. Event names and parameters stay the same: `daily_challenge_landed {challenge_date, auth_state, resuming_draft}`, `daily_challenge_resumed {challenge_date, questions_answered}`, `pyq_mock_landed {paper_slug, …}`, `pyq_mock_resumed {paper_slug, questions_answered}`.
7. No change to `authSession`, `googleSignIn`, or the stores.

## Files
- New: `src/app/cat-prep/lib/useAttemptPage.ts`, `lib/useReviewPage.ts`, `lib/useSignInAction.ts`, `components/PageLoading.tsx`, `src/__tests__/useAttemptPage.test.ts`.
- Changed: `lib/attemptScreen.ts` (pure helpers), `src/constants/analyticsEvents.ts` (the four event names), `daily-dose/challenge/components/DailyChallengePageClient.tsx`, `daily-dose/challenge/review/DailyChallengeReviewPageClient.tsx`, `pyq/[paperSlug]/mock/PyqMockPageClient.tsx`, `pyq/[paperSlug]/mock/review/PyqMockReviewPageClient.tsx`, `src/__tests__/attemptScreen.test.ts`.

## Acceptance criteria
- Each rule listed in the goal is written once, in the shared hooks or `attemptScreen.ts`.
- On both test pages, the same inputs give the same screens, events (names and parameters), draft clearing and TestView props as before.
- On both review pages, the same inputs give the same screens as before (loading, sign-in, no attempt, review).
- No new dependencies. Each new file starts with its header comment. tsc and eslint pass.

## Test plan
- Unit: `choiceFor`, `draftForTest`, `answeredCount`, `reviewState`. For `useAttemptPage`, with React mocked: the landed event waits for Firebase and the result, then fires once with the feature's event and id parameter. A draft of another test is ignored. Resume reports the answered count. A pick counts only for its own account. A fresh start clears the draft only for Firebase's user, and not when Firebase answers with another account, which also may not save. `trackStart` and `canSave` gate as before.
- `npx tsc --noEmit -p .`, eslint on the changed files, `npx vitest run`.
- Local dev, both features, by the user: signed out (gate), a remembered user with a result, with a draft (resume, then start again), and with neither (test opens). Then each review page signed out, with a result, and without one.
- Independent code review before merging.
