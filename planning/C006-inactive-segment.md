# C006 — "Inactive N+ days" Resend segment for re-engagement broadcasts

## Goal

Let StudyNaksha email opted-in students who have gone quiet, for example "we've added new mocks,
come back and try them". Resend can't tell who is active; only the site can. This item records
when each signed-in user was last on the site, and adds a script that fills a Resend segment,
"Inactive 14+ days" (or any N), just before a broadcast is sent to it.

## Decisions

- **Last active = the latest of:** `user_profiles.lastSeenAt` (new), the newest Daily Challenge
  attempt (`quiz_attempts`), past-paper mock (`pyq_attempts`) or PYQ practice session
  (`pyq_practice_sessions`), and the profile's own `completedAt`/`createdAt`. The attempt
  collections already exist, so the first run has real history instead of waiting weeks for
  `lastSeenAt` to fill in. Roadmap and topic progress live in Firestore and are not counted.
- **`lastSeenAt`** is set by `GET /api/me/profile`, which the Header calls once per browser
  session, in `after()` so the response isn't delayed. Only an existing profile is touched (no
  profile is created) and `updatedAt` is left alone, since the email-list sync matches on it.
- **Only opted-in people** (`consents.email.granted`) are ever considered. Everyone else has no
  consent to be emailed, and isn't in Resend anyway.
- **The script mirrors, it doesn't accumulate:** each run adds people who are newly inactive and
  removes anyone who came back or withdrew, so the segment is exactly right at send time.
- **Charlie can trigger it.** `POST /api/admin/email/inactive-segment` with `Authorization: Bearer
  ADMIN_SYNC_SECRET` and `{"days": N}` (1–365) runs the same sync and returns only counts and the
  segment id (no addresses). Charlie's Resend connector calls it before drafting a come-back email.
  The script and the route share `scripts/lib/inactiveSync.mjs`.
- **Manual, not scheduled.** Run it just before sending. A Vercel cron would be a deployment
  change; it can be added later if a weekly automatic run is wanted.
- **Dry run by default**, `--write` to change Resend, following `build-daily-pool.mjs`. Writes are
  paced under Resend's rate limit.

## Usage

```
npm run email:inactive                  dry run, 14 days: who would be added/removed
npm run email:inactive -- --days 30     dry run, 30 days
npm run email:inactive -- --write       creates/updates the "Inactive 14+ days" segment
```
Then in Resend: duplicate the template draft, set **To** = "Inactive 14+ days", send.

## Files Affected

- `scripts/lib/inactiveRules.mjs` — **new**. Pure: last-active time, who is inactive, segment diff.
- `scripts/lib/inactiveSync.mjs` — **new**. The sync itself, given an open Mongo db.
- `scripts/email-inactive-segment.mjs` — **new**. CLI around it.
- `src/app/api/admin/email/inactive-segment/route.ts` — **new**. Same sync, for Charlie.
- `src/__tests__/inactiveRules.test.ts` — **new**.
- `src/lib/userProfileQueries.ts` — `touchLastSeen`.
- `src/app/api/me/profile/route.ts` — GET records `lastSeenAt` in `after()`.
- `src/app/cat-prep/models/userProfile.ts` — `lastSeenAt` on the profile document.
- `package.json` — `email:inactive` script.

## Environment

| Var | Where |
|---|---|
| `ADMIN_SYNC_SECRET` | `.env.local`, Vercel (Secret), and Charlie's Resend connector settings |

## Acceptance Criteria

- [ ] Visiting the site signed in sets `lastSeenAt` on an existing profile; `updatedAt` unchanged.
- [ ] Dry run lists counts and masked emails to add and remove; changes nothing.
- [ ] `--write` creates the segment if missing, then adds and removes so membership equals the
      inactive, opted-in set.
- [ ] Someone who withdrew consent, or was active within N days, is never left in the segment.
- [ ] `npm test`, `npm run lint`, `npm run build` pass.

## Test Plan

- Unit: last-active picks the newest source; cutoff boundaries; non-consented excluded; diff
  adds/removes correctly and ignores email case.
- Live: dry run against production data; `--write` with `--days 0` puts every opted-in person in a
  test segment, then a normal run removes them again.
