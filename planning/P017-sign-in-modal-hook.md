# P017 — The sign-in modal uses useSignInAction

## Goal
`SignInModal` (the topic page's "Sign in to practice" prompt) was the last Sign in button with its own copy of the sign-in handler and busy state. P016 left it out because `useSignInAction` swallowed the outcome the modal needs to decide whether to close (P016 decision 4). Let the hook report the outcome and move the modal onto it, without changing behaviour except one visible change: the modal now says why a real failure failed.

## Decisions
1. `signIn()` now resolves to `{ ok: true } | { ok: false; error: unknown }` (`SignInOutcome`), where `error` is what `signInWithGoogle` threw. It still never rejects, and `error` and `signing` are set exactly as before. Existing callers ignore the return value and are unchanged.
2. `SignInModal` uses the hook's `signing` for its busy button ("Signing in…") and the outcome for closing: on success it closes and calls `onSuccess`; on an `InAppBrowserError` it closes (the open-in-browser prompt replaces it); on any other failure it stays open to retry. Sign-in location unchanged.
3. The one visible change: the modal shows the hook's `error` (ad blocker, network, other failure) between the message and the buttons, in the same `ed-notice` `data-state="wrong"` `role="alert"` style as `SignInPanel`. Before, it stayed open with nothing said. Closing Google's window, the open-in-browser prompt and a redirect still say nothing, as everywhere else. The message resets each time the modal opens, since it is mounted fresh.

## Files
- `src/app/cat-prep/lib/useSignInAction.ts` (`SignInOutcome`, `signIn` returns it).
- `src/app/cat-prep/components/SignInModal.tsx` (uses the hook, shows the error).
- `src/app/globals.css` (`.sign-in-modal__error` spacing).
- `src/__tests__/useSignInAction.test.ts` (returned outcome).

## Acceptance criteria
- No Sign in button calls `signInWithGoogle` directly; the header still uses `signInErrorMessage` for a refused redirect sign-in, which is not its button.
- The modal closes (and calls `onSuccess`) after a sign-in, closes when the open-in-browser prompt opens, and stays open after any other failure; its button reads "Signing in…" while busy.
- After a real failure the modal shows the same message the other Sign in buttons show; after closing Google's window it shows nothing.

## Test plan
- Unit: the hook resolves `{ ok: true }` on success, and `{ ok: false, error }` with the thrown value on a failure and on a dismissed window, alongside the existing busy and message checks.
- `npx tsc --noEmit -p .`, eslint on changed files, `npx vitest run`.
