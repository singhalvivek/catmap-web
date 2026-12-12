# U005 — Remove the Daily Essay (Aeon) and community responses

## Goal

The user decided (2026-12-12) to remove the Daily Essay: the daily Aeon essay, the responses
people post to it, and reading and voting on other people's responses. Daily Dose becomes the
Daily Challenge alone. The site then has no user-posted public content, so the privacy policy
and terms no longer need to cover it.

## Decisions

- **The Mongo collections are dropped after deploy** (user's decision): `daily_essays` (143),
  `used_essays` (143), `essay_submissions` (6), `essay_votes` (1). Dropped only once the new code
  is live, since the old code would recreate them. A JSON (EJSON) backup is kept outside the repo
  in `E:\cat-prep/backups\essays-2026-12-12`.
- **Old URLs redirect, permanently, to `/cat-prep/daily-dose`**: `/cat-prep/daily-dose/essay`,
  its archive and dated pages, and the older `/cat-prep/daily-essay` paths. The essay page was
  in the sitemap, so search engines and old links land somewhere useful instead of a 404.
- **The streak counts Daily Challenge days only.** Past essay days no longer count, so a streak
  that was kept alive by essays alone may shorten. Profile activity drops the essays count.
- **Aeon as general reading advice stays** (FAQ, prep guide, the "How to read an Aeon essay"
  resource): that is study advice, not the feature.

## Files Affected

- **Deleted:** `src/app/api/daily-essay/**`, `src/app/cat-prep/daily-dose/essay/**`,
  `src/app/cat-prep/components/DailyEssayCard.tsx`, `src/app/cat-prep/models/essay.ts`,
  `src/constants/essayQuestions.ts`, `src/lib/essayQueries.ts`, `scripts/setup-essay-db.js`.
- `next.config.ts` — essay redirects point at `/cat-prep/daily-dose`.
- `src/app/cat-prep/components/DailyDoseSection.tsx`, `DailyDoseCard.tsx`,
  `DailyChallengeCard.tsx`, `DailyDoseStreakBanner.tsx`, `RoadmapHero.tsx` — challenge only.
- `src/app/cat-prep/daily-dose/page.tsx` — title and description.
- `src/lib/dailyDoseQueries.ts`, `src/lib/profileActivity.ts`, `src/app/cat-prep/models/profile.ts`,
  `src/app/cat-prep/profile/ProfileDashboard.tsx` — no essays in streak or activity.
- `src/lib/dailyQuizQueries.ts` — comment that pointed at essayQueries.
- `src/constants/homeSurfaces.ts`, `src/constants/homeFaqs.ts`, `src/constants/analyticsEvents.ts`.
- `src/app/sitemap.ts`, `src/app/sitemap-page/page.tsx`, `scripts/contrast.mjs`.
- `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/app/components/LegalPage.tsx`.

## Acceptance Criteria

- [ ] No page, card, link or API for the essay remains; `/cat-prep/daily-dose` shows the
      Daily Challenge only.
- [ ] Old essay URLs answer 308 to `/cat-prep/daily-dose`.
- [ ] Streak banner shows "Challenge today" only; streak counts challenge days.
- [ ] Profile activity no longer mentions essays.
- [ ] Privacy and terms no longer describe posting or voting on responses.
- [ ] `npm test`, `npm run lint`, `npm run build` pass; no dangling imports.

## Test Plan

- Visit `/cat-prep/daily-dose`, the home page and the Profile page; no essay anywhere.
- `curl -I /cat-prep/daily-dose/essay`, `/cat-prep/daily-dose/essay/archive`,
  `/cat-prep/daily-dose/essay/2026-11-01`, `/cat-prep/daily-essay` → 308 to `/cat-prep/daily-dose`.
- Signed in: streak banner shows one item.

