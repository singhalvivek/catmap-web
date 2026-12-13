# P011 — Practice progress follows the account on a new device

## Goal
Signed-in users' practice answers are saved to Firestore (`users/{uid}/practiceProgress/{chapter}`), and a chapter that is reopened restores them. But three surfaces read only the browser's `localStorage`: the Continue practice strip, the practice index figures, and the PYQ solved count. On a device that has never opened a chapter (or after the browser's site data is cleared), they stay empty after sign-in, so the account looks like it has lost its progress even though Firestore has it.

Found by a user test on production on 13 December 2026: answer a question while signed in, press Check, sign out, clear site data, sign in again. The answer is in Firestore (one `practiceProgress` document, written the same day the missing security rule was added), and opening that chapter shows it, but the Continue strip and the index stayed empty.

## Decisions
1. **Pull once after sign-in, into `localStorage`.** One read of the user's `practiceProgress` collection, written into the same keys the app already reads, so the strip, the index and the PYQ summary need no change. The store already keeps a version and a subscriber list that every one of them watches, so they refresh on their own.
2. **Local wins.** Where this device already has an answer for a question, it is kept; Firestore only fills in what is missing. Nothing is ever deleted. This is the same rule `usePracticeProgress` documents for its writes (a stale snapshot must not overwrite a newer answer), and it means the pull can never lose work done on this device.
3. **One notification.** All documents are written first and subscribers are told once, so a user with many chapters gets one refresh, not one per chapter. Nothing is written, and nobody is notified, when Firestore has nothing new.
4. **Once per page load.** A module-level record of the accounts already pulled, so navigating between pages does not read the collection again. It is deliberately not kept in `sessionStorage`: if the user clears their site data and signs in again in the same tab, the pull must run again, which is exactly the case that failed. Sign-in is a popup, so the page is never reloaded between a sign-out and the next sign-in; `signOutOfGoogle` therefore clears the record (`forgetPracticePull`). A signed-out render of the header does not, because the header starts with no user on every page.
5. **Where it runs.** `Header` already receives the signed-in user and is on every page, so it calls a small hook, `usePracticeProgressHydration`, the same way it calls `useProfileSetupPrompt`.
6. **Failure stays quiet.** A failed read is ignored (localStorage is the primary store, as the file already says) and is retried the next time a page mounts the header. It does not mark the account as pulled.
7. **The PYQ solved count follows the store.** `usePyqSolvedSummary` computed once per auth change, so it would have read the empty store before the pull finished. It now fetches the mock-attempt counts once per sign-in and recomputes from localStorage whenever practice progress changes, like the other two consumers.
8. **No duplicated logic.** The merge and the "empty progress" constant move from `usePracticeProgress.ts` into `practiceProgressStore.ts` and are imported back; the document-to-progress conversion is shared by `loadFirestoreProgress` and the new function.

## Files affected
- `src/app/cat-prep/lib/practiceProgressStore.ts` — `mergeProgress`, `EMPTY_PROGRESS`, `hydrateLocalFromFirestore`.
- `src/app/cat-prep/lib/usePracticeProgress.ts` — imports the shared merge and constant.
- `src/app/cat-prep/lib/usePracticeProgressHydration.ts` — **new** hook, and `forgetPracticePull`.
- `src/app/cat-prep/lib/googleSignIn.ts` — `signOutOfGoogle` calls `forgetPracticePull`.
- `src/app/cat-prep/lib/usePyqSolvedSummary.ts` — recomputes when practice progress changes.
- `src/app/cat-prep/components/Header.tsx` — calls the hook.
- `src/__tests__/practiceProgressHydration.test.ts`, `usePracticeProgressHydration.test.ts`, `usePyqSolvedSummary.test.ts` — **new**.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] Signed in on a device with no practice data in `localStorage`, the Continue practice strip lists every chapter that has saved answers, and the practice index figures count them, without opening any chapter.
- [ ] An answer already on this device is never replaced by Firestore's value for the same question, and no answer is removed.
- [ ] Subscribers are notified once per pull, and not at all when nothing was missing.
- [ ] Signed out, nothing is read from Firestore. Signing out and signing back in as the same account in the same page load pulls again.
- [ ] The PYQ solved count and per-paper figures update when practice progress changes, without a reload.
- [ ] Navigating between pages does not read the collection again within one page load; clearing site data and signing in again does.
- [ ] A Firestore error does not throw, does not change `localStorage`, and the pull is retried the next time a page mounts the header.
- [ ] Lint, types, tests and build pass.

## Test plan
- **Unit:** `mergeProgress` (incoming wins, nothing dropped); `hydrateLocalFromFirestore` with Firestore and `localStorage` stubbed — fills an empty device, keeps local answers, writes nothing and notifies nobody when there is nothing new, notifies exactly once for many documents, returns "failed" on an error without touching storage; the hook reads once per account per page load and not when signed out.
- **Production, after deploy:** sign in, clear site data, sign in again, and open `/cat-prep/practice`: the strip and the figures show the saved chapter without opening it.

## Out of scope
- A live (snapshot) listener, so two open devices stay in step without a reload.
- Syncing Daily Dose and mock attempts (already server-side in MongoDB).
- Removing answers on one device when another device clears them.
- The `dailyChallenges` and `dailyChallengeDrafts` Firestore rules, which are no longer used by the client.
