# DOC001 — Replace the create-next-app README

## Goal
`README.md` is still create-next-app boilerplate titled "CatMap". The GitHub repository is the site's "Source code" link and the `sameAs` of the `Organization` in the site-wide JSON-LD, so people and LLMs that follow it land on that page. Replace it with an accurate description of StudyNaksha: what it is, what is on it, how it is built, and how to run it locally.

## Files affected
- `README.md` (rewritten)
- `planning/DOC001-readme.md` (this spec)

## Acceptance criteria
- [ ] Title and prose use the name "StudyNaksha"; no "CatMap" or "learnmax".
- [ ] One paragraph says what the product is, with a link to https://studynaksha.com.
- [ ] Every figure (papers, years, questions, chapters, subtopics, resource links) matches `public/llms.txt`, which `src/__tests__/crawlers.test.ts` keeps in step with repo data. No invented numbers.
- [ ] Every linked route on studynaksha.com exists under `src/app` (or `public/` for `llms.txt`).
- [ ] Tech stack matches `package.json`.
- [ ] Architecture notes describe where content lives (static JSON in `src/app/cat-prep`, MongoDB for past papers, practice and Daily Dose), Firebase Google sign-in (token verified on the server only by `/api/me/profile`), where progress is stored (syllabus completion and practice answers in `localStorage` plus Firestore for signed-in users; Daily Dose and timed-mock attempts graded on the server and stored in MongoDB with a local copy), Vercel hosting with noindex on preview and non-apex hosts, and the SEO layer (sitemap, robots, llms.txt, JSON-LD).
- [ ] Local setup lists environment variable names only (from `src/config/env.ts`, `src/lib/mongodb.ts` and the `requiredServerEnv` call sites), never values, and the npm scripts that exist in `package.json`.
- [ ] Workflow points to `planning/`; a short contributing note points to GitHub issues.
- [ ] No emoji, no badges, no marketing language. No License section while the repo has no `LICENSE` file.

## Test plan
- Render `README.md` in a Markdown previewer (or on the GitHub branch view) and read it end to end.
- Cross-check each number against `public/llms.txt`.
- For each `https://studynaksha.com/...` link, confirm a matching `page.tsx` under `src/app` (or a file under `public/`).
- Grep the README for `CatMap`, `learnmax` and any value that looks like a key or URI with credentials: none.

## Out of scope
- Adding a `LICENSE` file (needs an owner decision on the licence).
- Adding a committed `.env.example` (`.gitignore` currently ignores `.env*`).
- Setting the GitHub repository "About" description and topics (done in GitHub settings, not in the repo).
- Renaming the repository from `catmap-web`.
