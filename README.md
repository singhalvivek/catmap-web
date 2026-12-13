# StudyNaksha

StudyNaksha is a free, open-source preparation site for CAT, the entrance exam for India's IIMs and other MBA programmes. It lays out the CAT syllabus as an ordered tree and links each subtopic to free video and article lessons, then adds official past papers with worked solutions and chapter-wise practice questions. There are no paid tiers and no ads. Reading, browsing and practising need no account; Google sign-in is only needed to save syllabus completion, record timed mock scores and submit Daily Dose answers.

Live site: https://studynaksha.com

## What is on the site

- **Syllabus and lessons**: 61 subtopics across QA, DILR and VARC, linked to 329 free video and article lessons.
- **Past papers**: 39 official CAT papers from 1990 to 2025, with answer keys, worked solutions and a timed mock mode. 1992 to 1995 and 2009 to 2016 are not included; recent years include all three slots.
- **Practice**: 870 questions across 28 chapters, with worked explanations and progress tracking.
- **Daily Dose**: one 15-minute challenge a day, rotating through VARC, DILR and QA, with streak tracking.

## Key pages

| Page | URL |
|------|-----|
| Home | [studynaksha.com](https://studynaksha.com) |
| Syllabus and lessons | [/cat-prep](https://studynaksha.com/cat-prep) |
| A syllabus topic (example) | [/cat-prep/arithmetic](https://studynaksha.com/cat-prep/arithmetic) |
| Past papers | [/cat-prep/pyq](https://studynaksha.com/cat-prep/pyq) |
| Practice questions | [/cat-prep/practice](https://studynaksha.com/cat-prep/practice) |
| Past questions by topic | [/cat-prep/practice/pyq-by-topic](https://studynaksha.com/cat-prep/practice/pyq-by-topic) |
| How to prepare for CAT | [/cat-prep/how-to-prepare](https://studynaksha.com/cat-prep/how-to-prepare) |
| Daily Dose | [/cat-prep/daily-dose](https://studynaksha.com/cat-prep/daily-dose) |
| All pages | [/sitemap-page](https://studynaksha.com/sitemap-page) |
| Site summary for LLMs | [/llms.txt](https://studynaksha.com/llms.txt) |

## Tech stack

- Next.js 16 (App Router, React Compiler enabled), React 19, TypeScript 5
- Tailwind CSS v4
- Firebase 12: Authentication (Google sign-in only) and Firestore
- MongoDB (Node.js driver 7)
- Google Analytics 4 (gtag), with the Firebase uid as `user_id` after sign-in
- Vitest, ESLint, and GitHub Actions for pull request checks

## Architecture

- **Syllabus content is static JSON** in `src/app/cat-prep/`: `data.json` (the syllabus tree), `resources.json` and `videoSeries.json` (lesson links), `description.json` and `faq.json`. Topic and subtopic pages are generated from these files.
- **Question content is in MongoDB**: past papers, practice questions, DILR sets, reading comprehension passages and Daily Dose quizzes are read on the server through the query modules in `src/lib/` and served by route handlers under `src/app/api/` and by server-rendered pages. Solutions are fetched separately from questions.
- **Accounts**: Firebase Authentication with Google sign-in in the browser (`src/lib/firebase.ts`). The profile API (`/api/me/profile`) verifies the Firebase ID token on the server (`src/lib/verifyIdToken.ts`), without `firebase-admin`.
- **Progress**: Syllabus completion and practice answers are kept in `localStorage` and, for signed-in users, in Firestore. Daily Dose and timed-mock attempts are graded on the server and stored in MongoDB, with a local copy in `localStorage`.
- **SEO and discovery**: `src/app/sitemap.ts` builds `sitemap.xml` from the syllabus JSON and MongoDB. `src/app/robots.ts` names search and AI crawlers. `public/llms.txt` summarises the site for LLMs, and a test keeps its figures in step with the repo data. JSON-LD (`Organization`, `WebSite`, `BreadcrumbList`, `LearningResource`, `Quiz`) is built in `src/lib/structuredData.ts`; topic, subtopic and past-paper pages also carry `FAQPage` markup.
- **Hosting**: deployed on Vercel; preview deployments and non-apex hosts are served with `X-Robots-Tag: noindex` (`next.config.ts`).
- **Constants and config**: shared constants live in `src/constants/`; environment variables are read and validated in `src/config/`.

## Running locally

You need Node.js (CI uses Node 24), a MongoDB database with the question collections, and a Firebase project with Google sign-in enabled.

```bash
npm install
```

Create `.env.local` in the project root with the variables below. The app throws at startup if a required one is missing.

Required:

- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`
- `MONGODB_URI`
- `MONGODB_DATABASE`

Optional:

- `NEXT_PUBLIC_YOUTUBE_API_KEY`: lists playlist items inside the lesson viewer.
- `DAILY_CHALLENGE_QUESTION_TIME_SECONDS`, `PYQ_MOCK_SECTION_TIME_SECONDS`: override the default timers.

Needed only by the email routes, and checked when those routes run:

- `RESEND_API_KEY`, `RESEND_SEGMENT_ID`, `RESEND_WEBHOOK_SECRET`, `ADMIN_SYNC_SECRET`

Then:

```bash
npm run dev            # development server on http://localhost:3000
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest
npm run build          # production build (reads MongoDB)
npm run check:content  # checks hardcoded chapter names against MongoDB
```

## How changes are made

Every change starts as a spec in [`planning/`](planning/). [`planning/00-index.md`](planning/00-index.md) lists the items and their status, and [`planning/README.md`](planning/README.md) describes the workflow: spec, implement, review, test, commit. Each change gets its own branch cut from `staging`; feature branches merge into `staging`, and `staging` merges into `master`. Pull requests run lint, typecheck, tests and a production build.

## Contributing

Bug reports and content corrections (a wrong answer key, a broken lesson link, a missing past paper) are welcome as [GitHub issues](https://github.com/singhalvivek/catmap-web/issues). For code changes, open an issue first so the change can be planned in `planning/`. Pull requests from forks run lint, typecheck and tests; the build step needs repository secrets, so it runs only on branches in this repository.

## License

The source code in this repository is released under the [MIT License](LICENSE). That covers the code only: past-paper questions and any other third-party material the site reproduces or links to remain the property of their owners.
