# DX002 — Sign-in without Google for local end-to-end runs

## Goal

Let Claude (and anyone else) drive real signed-in flows locally: sign in, profile, plan, tests, picker. No Google account and no password. A second dev server on :3100 uses the Firebase Auth emulator, and fake students are deleted after every run. Production, Vercel and the everyday `npm run dev` on :3000 behave exactly as before.

## How it works

| Piece | What it does |
|---|---|
| `firebase.json` | Auth emulator on 127.0.0.1:9099, no UI. |
| `scripts/e2e/dev.mjs` (`npm run dev:e2e`) | Starts the emulator through `npx firebase-tools@16` (not a dependency; the first run downloads it, about 2 min). Then starts `next dev -p 3100` with `FIREBASE_AUTH_EMULATOR_HOST` and `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`. Ctrl+C stops both, process tree included. |
| `src/config/authEmulator.ts` | `clientAuthEmulatorHost()` and `serverAuthEmulatorHost()`. Both return null in a production build; the server one also returns null on Vercel. |
| `src/lib/firebase.ts` | `connectAuthEmulator` when the client host is set. |
| `googleSignIn.ts` | In emulator mode, always uses Firebase's popup (the emulator answers it). GIS and the redirect go to the real Google. |
| `verifyIdToken.ts` | Accepts an unsigned (`alg: none`) token only when `serverAuthEmulatorHost()` is set. Every claim check (audience, issuer, expiry, verified email) still applies. |
| `resendContacts.syncContact` | Does nothing in emulator mode, so no fake address reaches the mailing list. |
| `POST /api/dev/e2e-reset` | 404 unless in emulator mode. Deletes from every `USER_DATA_COLLECTIONS` collection the rows of every emulator account and of every profile with a `.test` address, then clears the emulator's accounts. |
| `next.config` | The e2e server builds into `.next-e2e/` (git-ignored, excluded from lint and tsc), so it can run beside :3000. |
| `scripts/e2e/session.mjs` | Playwright helpers: `launchBrowser` (the installed Chrome, no download), `openPage(browser, "desktop" \| "phone")` with analytics blocked, `fakeStudent`, `signInThroughEmulator`, `resetStudents`, `screenshot` (to `.e2e/`). |
| `scripts/e2e/plan-flow.mjs` (`npm run e2e:plan`) | Smoke test: a new student signs in, fills both profile pages and lands on the plan, on desktop and phone. Resets before and after. |

## Data

At the user's choice (2026-12-25), fake students go to the real database named in `.env.local`, not a copy, and are deleted before and after each run. Their addresses end in `@students.studynaksha.test`. `.test` is reserved, so no real Google account has one. The reset deletes by that domain as well as by emulator uid, so a crashed run is cleaned up by the next one. `question_stats` is built offline from attempts. A rebuild during a run could count fake answers, so don't rebuild it while an e2e run is in progress.

## Safety

- The e2e server and the emulator listen on 127.0.0.1 only (`next dev -H 127.0.0.1`), and the server trusts an emulator only at a loopback address. It accepts unsigned tokens and talks to the real database, so nothing else on the network may reach it. A code review found the first version bound to every interface.
- The reset route needs an `x-e2e-reset` header, so no web page can trigger it cross-site. It deletes only emulator accounts with a `.test` address, paging through all of them. Without the address check, anyone who could reach the emulator could plant an account under a real uid.
- firebase-tools is pinned to 16.0.1. `@next/env` comes with Next itself.

- Unsigned tokens are refused when `NODE_ENV === "production"` (every `next build`, so every deployment) and whenever `VERCEL` is set, even if the emulator variable leaks there. Tests cover both cases.
- The reset route returns 404 on the same conditions. On :3000 it returns 404 (checked).
- Nothing in the emulator path reaches Google, Resend or GA. GA is blocked in the Playwright context.

## Files affected

New: `firebase.json`, `src/config/authEmulator.ts`, `src/app/api/dev/e2e-reset/route.ts`, `scripts/e2e/{config,dev,session,plan-flow}.mjs`.
Changed: `src/lib/firebase.ts`, `src/lib/verifyIdToken.ts`, `src/lib/email/resendContacts.ts`, `src/app/cat-prep/lib/googleSignIn.ts`, `src/constants/collections.ts` (user collections in one place, plus `USER_DATA_COLLECTIONS`), `answerLog.ts`, `planQueries.ts`, `profileActivity.ts` (use those constants), `next.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `.gitignore`, `package.json` (two scripts).

## Acceptance criteria

1. `npm run dev:e2e`, then `npm run e2e:plan`: both devices reach the plan, and the closing reset reports the students deleted.
2. `POST /api/dev/e2e-reset` on :3000 returns 404.
3. `verifyIdToken` tests: an unsigned token passes in emulator mode, its claims are still checked, and it is rejected under `NODE_ENV=production` and under `VERCEL`.
4. Typecheck, lint and the full test suite pass.

## Test plan

Run the acceptance steps. Real Google sign-in on :3000 is unchanged: its code path is untouched outside emulator mode.
