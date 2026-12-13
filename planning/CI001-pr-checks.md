# CI001 — GitHub Actions PR checks

## Goal
Every push to a PR (and to `staging` / `master`) runs lint, type-check, unit tests and a production build on GitHub, so a broken change is caught before Vercel deploys it and nobody has to run these by hand.

## Files affected
- `.github/workflows/pr-checks.yml` — two jobs: `verify` (lint, typecheck, tests) and `build` (`next build`)
- `package.json` — new `typecheck` script (`tsc --noEmit`)
- `planning/00-index.md` — index row

## Design
- `verify` needs no secrets and runs for every PR, including forks.
- `build` is the pre-deploy check. Pages read MongoDB at build time and `src/config/env.ts` refuses to start without the Firebase and site vars, so it needs repository secrets. It is skipped for fork PRs, which get none.
- Newer pushes to the same ref cancel the older run.
- Node 24 (matches local), `npm ci`, npm cache and `.next/cache`.
- `npm run lint` fails on errors only; the 12 existing warnings are untouched.

## One-time setup (repo owner)
Settings → Secrets and variables → Actions → add: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`, `MONGODB_URI`, `MONGODB_DATABASE`.
Use a read-only Mongo user if possible, and make sure Atlas network access allows GitHub runners (Vercel already needs the same).
Then Settings → Branches → rule for `staging` and `master` → require status checks `Lint, types, tests` and `Pre-deploy build`.

## Acceptance criteria
- Opening a PR to `staging` shows both checks.
- A lint error, type error, failing test or failing build turns the PR red.
- A fork PR runs `verify` only.

## Test plan
- Locally: `npm run lint`, `npm run typecheck`, `npm test` all pass (done).
- On GitHub: push the branch, open a PR, confirm both jobs run green once secrets are added; push a deliberate type error and confirm red, then revert.
