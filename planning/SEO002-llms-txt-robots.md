# SEO002 — llms.txt and explicit AI-crawler rules in robots.ts

## Goal

Answer engines (ChatGPT Search, Perplexity, Claude, Gemini) read `robots.txt` for permission and `/llms.txt` for a map of what a site holds. Give them both: name the search and citation bots in `robots.ts` so the permission is explicit, and publish a static `llms.txt` that summarises the syllabus, the past-paper archive and the practice sets with direct URLs.

## Current state (checked)

- `src/app/robots.ts` has one `*` group: allow `/`, disallow `/api/` and `/cat-prep/pyq/*/mock`. No bot is named.
- No `public/llms.txt`.
- Not crawlable on purpose (already `noindex`): `/cat-prep/profile`, `/cat-prep/analysis-preview`, `/cat-prep/pyq/<slug>/analysis`, `/cat-prep/pyq/<slug>/mock`. `/cat-prep/daily-dose/challenge/review` is a per-user result view.

## Changes

1. **`src/constants/crawlers.ts`** (new): `CRAWLER_DISALLOW` (the private paths) and `CITATION_CRAWLERS` (bot user-agents), plus `buildRobotsRules()` returning one group naming every bot, then a final `*` group.
   - A robots group replaces `*` for the bot it names, so each named group repeats the full disallow list — otherwise naming a bot would *open* the private paths to it.
   - Bots named: `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Perplexity-User`, `ClaudeBot`, `Claude-SearchBot`, `Claude-User`. Training-only crawlers (`GPTBot`, `Google-Extended`, `CCBot`) are not named and fall under `*`, i.e. unchanged from today.
   - Disallowed: `/api/`, `/__/auth` (Firebase auth proxy), `/cat-prep/profile`, `/cat-prep/analysis-preview`, `/cat-prep/pyq/*/mock` (covers `/mock/review`), `/cat-prep/pyq/*/analysis`, `/cat-prep/daily-dose/challenge/review`.
2. **`src/app/robots.ts`**: returns `buildRobotsRules()` and the existing sitemap URL.
3. **`public/llms.txt`** (new, static): H1, blockquote summary, then link lists — core routes, the three syllabus sections with their topic pages and subtopic counts, and policies. All counts come from the repo (below).
4. **`src/__tests__/crawlers.test.ts`** (new): every named bot's group carries the full disallow list; `*` group is last; and `public/llms.txt` figures (papers, years, subtopics, lesson links, practice chapters/questions) match `PYQ_PAPERS`, `data.json`, `resources.json`, `videoSeries.json`, `PRACTICE_SUBJECTS` so the file cannot drift silently.

## Figures in llms.txt (verified against the repo)

| Claim | Source | Value |
|---|---|---|
| Past papers | `PYQ_PAPERS` | 39 papers, 24 exam years (1990–2025; no 1992–95, 2009–16) |
| Subtopics | `data.json` | 61 under 11 topics |
| Lesson links | `resources.json` + `videoSeries.json` | 110 + 219 = 329 |
| Practice | `PRACTICE_SUBJECTS` | 28 chapters, 870 questions |

## Files affected

- `src/constants/crawlers.ts` (new)
- `src/app/robots.ts`
- `public/llms.txt` (new)
- `src/__tests__/crawlers.test.ts` (new)
- `planning/00-index.md`

## Not in code

- `llms.txt` hardcodes `https://studynaksha.com` (a static file cannot read env). It is correct for production only; previews serve it but the S001 `noindex` header covers them.
- `ChatGPT-User`, `Perplexity-User` and `Claude-User` fetch on a person's request and vendors may not apply robots.txt to them; their disallows are advisory.
- `/cat-prep/profile`, `/analysis`, `/analysis-preview` and `/challenge/review` are also `noindex`; disallowing them means a crawler never reads that tag, so a bare linked URL could still be listed. Kept disallowed as requested (private, user-specific routes).
- No guarantee any engine honours `llms.txt` yet; it is a low-cost convention.

## Acceptance criteria

- [ ] `/robots.txt` lists a group for each named bot, each with the full disallow list, then `User-Agent: *`, then `Sitemap:`.
- [ ] `/llms.txt` serves as `text/plain` and every URL in it resolves (200) on the local build.
- [ ] `npm run lint`, `tsc --noEmit`, `npm test` pass.

## Test plan

- Unit: `npm test` (new `crawlers.test.ts`).
- Manual: `npm run dev`, open `/robots.txt` and `/llms.txt`; curl each URL in llms.txt for a 200.
