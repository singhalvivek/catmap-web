# P015 — Signing out removes this browser's saved tests

## Goal
Daily Challenge and PYQ mock results and drafts are kept in localStorage as `<prefix>_<uid>_result_<id>` and `<prefix>_<uid>_draft_<id>` (prefixes `dc` and `pyq_mock`). Older unscoped keys `<prefix>_(draft|result)_<id>` are only purged the next time a test page reads its store. All of these survive a sign-out today, so the next person on a shared computer can open devtools and read the previous user's answers and scores. The per-user caches (`sn_cache_*`) and the remembered user (`sn_signed_in_user`) are already cleared when Firebase reports nobody signed in (P013, `authSession`).

Make an explicit sign-out remove every saved test on this browser.

## Decisions
1. **Explicit sign-out only.** The clear runs in `signOutOfGoogle()` (`googleSignIn.ts`), the only sign-out path (Header). It does not run when Firebase merely reports `null`: an expired session or a sign-out in another tab must not throw away an unfinished draft.
2. **Everything, for every account.** Every saved result and draft is removed, for every uid, both prefixes and the legacy unscoped keys, because the device may be handed to someone else. Results are safe to drop: they are fetched again from the server per account. Drafts are not on the server, so signing out mid-attempt loses that unfinished attempt. That is the accepted trade-off.
3. **Only after Firebase has signed out.** If `signOut(auth)` throws, nothing is cleared. `forgetPracticePull` and the `signed_out` event stay as they were.
4. **One place for the prefixes.** `src/constants/sectionedTest.ts` holds `SECTIONED_TEST_PREFIX`. `dailyChallengeStore`, `pyqMockStore` and the clear all use it, and `sectionedTestStore` takes the prefix as that type instead of any string. The clear matches `^(dc|pyq_mock)_([^_]+_)?(draft|result)_` (Firebase uids never contain `_`), so no other key is touched.
5. **Practice answers stay.** `sn_practice__*` answers are deliberately device-level and are synced to the account at sign-in; they, `sn_practice_owner`, `sn_keep_answers_dismissed` and the theme key are left as they are.
6. **Caches too, at once.** `signOutOfGoogle()` also calls `clearUserCaches()`, so sign-out is complete even before the Firebase listener runs. This duplicates what `authSession` does, harmlessly.
7. **No draft after sign-out.** `saveDraft` saves only when Firebase's current user is the draft's uid (as `saveResultLocally` already does), so a debounced draft save that fires just after the clear writes nothing.
8. **Shared removal helper.** `removeLocalStorageKeys` (new `localStorageKeys.ts`) is the one loop over localStorage keys, used by `userDataCache`, the legacy purge and the new clear.

## Files
- New: `src/constants/sectionedTest.ts`, `src/app/cat-prep/lib/localStorageKeys.ts`, `src/__tests__/sectionedTestStore.test.ts`.
- Changed: `src/app/cat-prep/lib/sectionedTestStore.ts` (`clearSavedTests`, typed prefix, draft guard), `dailyChallengeStore.ts`, `pyqMockStore.ts`, `userDataCache.ts`, `googleSignIn.ts`, `src/__tests__/googleSignIn.test.ts`.
- Untouched: the page clients and review page clients.

## Acceptance criteria
- After clicking Sign out, localStorage holds no `dc_*` or `pyq_mock_*` result or draft key, for any account, and no legacy unscoped one.
- `sn_practice__*`, `sn_practice_owner`, `sn_keep_answers_dismissed`, the theme key and any other key are untouched by the clear; `sn_cache_*` and `sn_signed_in_user` go as before.
- A failed sign-out leaves every key in place, and the header shows its error as today.
- An expired session (Firebase reports `null` without a sign-out click) keeps saved drafts and results.
- Signing back in shows the account's results again (fetched from the server).

## Test plan
- Unit: `clearSavedTests` removes both prefixes for several uids, results and drafts, and the legacy keys, and leaves every other key; `saveDraft` writes only for Firebase's signed-in uid; `signOutOfGoogle` clears after a successful `signOut` and clears nothing when it rejects.
- `npx tsc --noEmit -p .`, eslint on the changed files, `npx vitest run`.
- Local dev: take part of a Daily Challenge, sign out, confirm in devtools that no `dc_` or `pyq_mock_` result or draft key is left and the practice keys are; sign in again and see the result come back from the server.
