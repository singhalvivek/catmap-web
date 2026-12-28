# P015 — Signing out removes this browser's saved tests

## Goal
Daily Challenge and PYQ mock results and drafts are kept in localStorage as `<prefix>_<uid>_result_<id>` and `<prefix>_<uid>_draft_<id>` (prefixes `dc` and `pyq_mock`). Older unscoped keys `<prefix>_(draft|result)_<id>` are only purged the next time a test page reads its store. All of these survive a sign-out today, so the next person on a shared computer can open devtools and read the previous user's answers and scores. The per-user caches (`sn_cache_*`) and the remembered user (`sn_signed_in_user`) are already cleared when Firebase reports nobody signed in (P013, `authSession`).

Make an explicit sign-out remove every saved test on this browser.

## Decisions
1. **Explicit sign-out only, in every tab.** The clear runs in `signOutOfGoogle()` (`googleSignIn.ts`), the only sign-out path (Header), which also leaves a marker, `sn_signed_out` (`SIGNED_OUT_KEY` in `src/constants/userCache.ts`). The marker is written before `signOut(auth)`, so a tab that hears of the sign-out first still finds it, and removed again if `signOut` throws. Another tab can still autosave or submit in the second before Firebase tells it, so when Firebase reports `null` and the marker is there, `authSession` clears saved tests again. The marker goes when Firebase next reports a user. So an explicit sign-out clears every tab's saved tests, including an unfinished draft open in another tab. An expired session leaves no marker and clears nothing.
2. **Everything, for every account.** Every saved result and draft is removed, for every uid, both prefixes and the legacy unscoped keys, because the device may be handed to someone else. Results are safe to drop: they are fetched again from the server per account. Drafts are not on the server, so signing out mid-attempt loses that unfinished attempt. That is the accepted trade-off.
3. **Only after Firebase has signed out.** If `signOut(auth)` throws, nothing is cleared and the marker is taken back. `forgetPracticePull` and the `signed_out` event stay as they were.
4. **One place for the prefixes.** `src/constants/sectionedTest.ts` holds `SECTIONED_TEST_PREFIX`. `dailyChallengeStore`, `pyqMockStore` and the clear all use it, and `sectionedTestStore` takes the prefix as that type instead of any string. The clear matches `^(dc|pyq_mock)_(.+_)?(draft|result)_` (a uid containing `_` is still matched), so no other key is touched.
5. **Practice answers stay.** `sn_practice__*` answers are deliberately device-level and are synced to the account at sign-in; they, `sn_practice_owner`, `sn_keep_answers_dismissed` and the theme key are left as they are.
6. **Caches stay where they are.** `sn_cache_*` and `sn_signed_in_user` are cleared by `authSession` on the `null` that `signOut` triggers, as in P013; `signOutOfGoogle()` does not repeat it.
7. **No draft after sign-out, in the same tab.** `saveDraft` saves only when Firebase's current user is the draft's uid (as `saveResultLocally` already does), so a debounced save that fires just after the clear writes nothing. This is defence in depth; the cross-tab case is decision 1's marker.
8. **Shared removal helper.** `removeLocalStorageKeys` (new `localStorageKeys.ts`) is the one loop over localStorage keys, used by `userDataCache`, the legacy purge and the new clear.

## Files
- New: `src/constants/sectionedTest.ts`, `src/app/cat-prep/lib/localStorageKeys.ts`, `src/__tests__/sectionedTestStore.test.ts`.
- Changed: `src/app/cat-prep/lib/sectionedTestStore.ts` (`clearSavedTests`, typed prefix, draft guard), `dailyChallengeStore.ts`, `pyqMockStore.ts`, `userDataCache.ts`, `googleSignIn.ts` (clear and marker), `authSession.ts` (clear on `null` with the marker, drop the marker on a user), `src/constants/userCache.ts` (`SIGNED_OUT_KEY`), `src/__tests__/googleSignIn.test.ts`, `src/__tests__/authSession.test.ts`.
- Untouched: the page clients and review page clients.

## Acceptance criteria
- After clicking Sign out, localStorage holds no `dc_*` or `pyq_mock_*` result or draft key, for any account, and no legacy unscoped one, even if another tab had a test open.
- `sn_practice__*`, `sn_practice_owner`, `sn_keep_answers_dismissed`, the theme key and any other key are untouched by the clear; `sn_cache_*` and `sn_signed_in_user` go as before.
- A failed sign-out leaves every key in place, leaves no marker behind, and the header shows its error as today.
- An expired session (Firebase reports `null` without a sign-out click) keeps saved drafts and results.
- Signing in again removes the `sn_signed_out` marker.
- Signing back in shows the account's results again (fetched from the server).

## Test plan
- Unit: `clearSavedTests` removes both prefixes for several uids, results and drafts, and the legacy keys, and leaves every other key; `saveDraft` writes only for Firebase's signed-in uid; `signOutOfGoogle` sets the marker before `signOut` and clears saved tests after it succeeds, and when `signOut` rejects it clears nothing and removes the marker; `authSession` clears saved tests on `null` with the marker, not without it, and drops the marker when a user signs in.
- `npx tsc --noEmit -p .`, eslint on the changed files, `npx vitest run`.
- Local dev: take part of a Daily Challenge in one tab, sign out in another, confirm in devtools that no `dc_` or `pyq_mock_` result or draft key is left and the practice keys are; sign in again and see the result come back from the server.
