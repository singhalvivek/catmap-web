# P012 — Daily Challenge loads fast, signed in or not

## Goal
The Daily Challenge page (`/cat-prep/daily-dose/challenge`) took 4.8 s on a cold request and about 1 s warm, and signed-in users then waited again on "Loading…" while the page checked for today's result. Make both fast without changing what the page shows.

## What was slow (measured 28 Dec 2026)
- **Distance.** Vercel ran the site's functions in Washington (`x-vercel-id: bom1::iad1`), while the Atlas cluster is in Mumbai (`AP_SOUTH_1`, about 50 ms from India). Every Mongo round trip crossed the world (about 200 ms or more), and a cold connection takes several. Even a 401 from `/api/daily-challenge-result`, which never touches the database, took 0.45–1.2 s.
- **Four sequential round trips per render.** An existence check on `daily_quizzes`, the same document read again by `fetchDailyTest`, the questions, then the passage. The page is `force-dynamic` (so it never serves yesterday's challenge), so every visitor paid all four.
- **Signed-in check.** After Firebase sign-in, `getDailyChallengeResult` calls `/api/daily-challenge-result` (one indexed query) unless the result is already in localStorage. Fast in Mongo, slow only because of the Washington hop.
- Indexes are fine: `quiz_attempts {date, userId}` and `daily_quizzes {date}` exist, and the collections are tiny.

## Decisions
1. **Functions run in Mumbai.** `vercel.json` sets `"regions": ["bom1"]`, next to the database. This speeds up every dynamic page and API route on the site, not just this one. Free on the Hobby plan (one region allowed).
2. **Today's quiz is cached per date.** `getTodaysDailyTest(date)` wraps the pick-or-fetch in `unstable_cache`, keyed by date, for 15 minutes. The page reads the database at most once per window instead of on every visit. The page stays `force-dynamic`, so the date is still computed per request and midnight IST still switches days. "No challenge today" is not cached (the wrapper throws, and `unstable_cache` never stores a throw), so a later visit retries. The window is short on purpose: a hand-fixed quiz, or a re-scrape that gives questions new ids, reaches the page within 15 minutes. A day-long window would never expire on its own day (the first request is after IST midnight), so the test page would keep the old question ids while grading and the review page read the new ones, and answers would be graded as unanswered. (Found in code review.)
3. **No repeated read, passage in parallel.** `fetchOrPickDailyTest` reads the quiz once and builds the test from that document. Questions and passage are fetched together.
4. `/api/daily-quiz` uses the same cached function for today. Other dates and the review page (which needs explanations) read Mongo as before.

## Files
- `vercel.json` (new): function region.
- `src/lib/dailyQuizQueries.ts`: `buildDailyTest`, a single quiz read, parallel fetch, and the `getTodaysDailyTest` cache. `fetchOrPickDailyTest` is now private.
- `src/app/cat-prep/daily-dose/challenge/page.tsx`, `src/app/api/daily-quiz/route.ts`: call `getTodaysDailyTest`.

## Acceptance criteria
- Production responses show a `::bom1::` function region in `x-vercel-id`.
- A warm `/cat-prep/daily-dose/challenge` responds in well under the old 1 s, and a cold one well under 4.8 s.
- Signed-in users see the test (or their result) noticeably sooner after sign-in.
- Same questions, passage, images and source label as before. The day still changes at IST midnight.

## Test plan
- `npm run typecheck`, eslint, `npm test`.
- Local dev against the real database: the page and `/api/daily-quiz` return today's test (`testId` = today), and repeat renders come from the cache.
- After deploy: time the page and the result API from India, and check `x-vercel-id`.
