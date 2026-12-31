# Planning Index — StudyNaksha

All planned work is tracked here. Pick an item, write a spec in `planning/`, implement, review, and mark ✅.

See [README.md](./README.md) for the workflow and [instructions.md](./instructions.md) for how to add a new feature.

---

## Status Legend
- ⬜ Pending
- 🔄 In Progress
- ✅ Done
- ❌ Deferred

---

## Code Quality Sprint
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| L3–L6, M10 | ✅ | [L3-L4-L5-L6-M10-implementation.md](./L3-L4-L5-L6-M10-implementation.md) | Completed in refactor branch |

---

## SEO Phase
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| L1 | ✅ | [SEO-phase.md](./SEO-phase.md) | Per-page `generateMetadata` |
| L2 | ✅ | [SEO-phase.md](./SEO-phase.md) | `robots.ts` + `sitemap.ts` |
| L9 | ✅ | [SEO-phase.md](./SEO-phase.md) | `opengraph-image.tsx` per route |
| SEO002 | ✅ | [SEO002-llms-txt-robots.md](./SEO002-llms-txt-robots.md) | `robots.ts` names search and AI-citation bots (each group repeats the private-path disallows); static `public/llms.txt` maps the syllabus, 39 past papers and practice sets; test keeps its figures in step with the repo |
| SEO003 | ✅ | [SEO003-citation-anchors.md](./SEO003-citation-anchors.md) | Answer-first 40–60 word overview plus a 4-question `<details>` FAQ and matching `FAQPage` JSON-LD on all 11 topic, 61 subtopic and 39 past-paper pages, built from repo data only (no invented weightage); sign-in wording corrected (mock and completion tracking need sign-in); 30 nodes also get a measured "How often does X appear" FAQ from CAT 2023–2025 tag counts (`src/constants/topicWeightage.ts`) |
| SEO004 | ✅ | [SEO004-generic-faq-details.md](./SEO004-generic-faq-details.md) | Site-wide roadmap FAQ becomes `<details>` under an `h2`: fixes the outline (it sat as an `h3` under the topic's "at a glance" block) and removes the typed `+` from question text |
| SEO005 | ✅ | [SEO005-structured-data.md](./SEO005-structured-data.md) | Finish the JSON-LD: standalone `Organization` by `@id` (site-wide graph with `WebSite`, `url`, `sameAs` the repo), Home crumb in every `BreadcrumbList`, `educationalLevel` + `teaches` on `LearningResource`, `BreadcrumbList` + paper-level `Quiz` on the 39 PYQ pages, chapter-level `Quiz` + `LearningResource` + `BreadcrumbList` on all 95 practice pages. No `Quiz` lists questions or answers (Google retired Quiz rich results; practice solutions stay client-fetched). Schema factories consolidated into `src/lib/structuredData.ts` |
| SEO006 | ✅ | [SEO006-crawl-smoke-test.md](./SEO006-crawl-smoke-test.md) | `npm run smoke:crawl <url>` after each deploy: robots, llms.txt and sitemap return 200 on the host; one page of each kind returns 200 with no noindex, a self canonical, parseable JSON-LD and no banned Quiz keys |
| SEO007 | ✅ | [SEO007-indexnow.md](./SEO007-indexnow.md) | IndexNow key file in `public/` (its only copy) and `npm run indexnow <url> [--dry-run]`, which posts every sitemap URL after checking the live key file. Run once after each production deploy |
| SEO008 | ✅ | [SEO008-pyq-topic-index.md](./SEO008-pyq-topic-index.md) | `/cat-prep/practice/pyq-by-topic` server-renders a topic × year question-count table when no set is picked, so crawlers see topic-level PYQ coverage; shared helpers in `pyqTopicQuery.ts` |
| SEO009 | ✅ | [SEO009-weightage-guide.md](./SEO009-weightage-guide.md) | CAT syllabus and topic-wise weightage guide built from the PYQ counts; after SEO008. The score-vs-percentile guide is deferred (no sourced data) |
| SEO010 | ✅ | [SEO010-papers-explainers.md](./SEO010-papers-explainers.md) | Paper pages found and quoted: h1 and description fixes, a "why no 2009–2016 papers" section with a format timeline on /cat-prep/pyq, and CAT normalisation and percentile explainers from the IIMs' CAT 2026 notes; indexing requested in Search Console |
| SEO011 | ✅ | [SEO011-crawlable-practice.md](./SEO011-crawlable-practice.md) | Practice pages send every question of the set as server HTML (folded below the player), not just question 1; the client-only daily challenge leaves the sitemap |
| SEO012 | 🔄 | audit kept outside the repo | Search growth build: CAT 2026 papers, a page per past-paper topic, section-by-slot paper pages, a print-to-PDF view, short-slug redirects, unique headings and descriptions, real content dates, an about page with author markup |
| SEO013 | 📝 | [SEO013-topic-pyq-pages.md](./SEO013-topic-pyq-pages.md) | One static page per past-paper topic at `/cat-prep/practice/pyq-by-topic/{slug}` (later pages `/page/{n}`, 40 questions each): answer-first counts, year × slot table, FAQ, every question labelled with its paper and solutions folded; hub, sitemaps and llms.txt link them |
| SEO014 | 🔄 | — | Fill in the Blanks: the 9 CAT 2026 fill-in-the-blank passages tagged Verbal Ability + Fill in the Blanks in MongoDB, a topic page of their own, kept out of Para Jumbles; Verbal Ability weightage 2024–2026 recounted to 72 |

---

## Security
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| SEC001 | ✅ | [SEC001-authenticated-user-routes.md](./SEC001-authenticated-user-routes.md) | The nine user-scoped API routes (PYQ progress, mock trend, result, analysis and submit; daily-challenge result and submit; Daily Dose streak; profile activity) took the uid from the query string or body, so anyone who knew a uid could read or write that user's data. They now use the ID token through `requireUser`, the browser sends it through `authedFetch`, and `userRoutesAuth.test.ts` fails for any route that is neither authenticated nor on a public allowlist. Open follow-ups: Firestore security rules (in the Firebase console), a negative cache for failed Google key fetches, no token revocation check |
| SEC002 | ✅ | [SEC002-jwks-backoff-and-signin-status.md](./SEC002-jwks-backoff-and-signin-status.md) | SEC001 follow-ups: a failed fetch of Google's signing keys is remembered for 30 s (a held key keeps verifying; with none, requests fail fast as 503 instead of each starting another fetch), and the header announces "Checking sign-in…" to screen readers through a visually hidden `role="status"` while the button keeps its constant label. Token revocation remains open (a token stays valid up to an hour after sign-out) |

---

## Content
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| M10 | ⬜ | — | Expand FAQ with platform-specific questions |
| DOC001 | ✅ | [DOC001-readme.md](./DOC001-readme.md) | README rewritten for StudyNaksha: what it is, real figures, routes, stack, architecture, setup. No LICENSE yet |
| DOC002 | ✅ | [DOC002-license.md](./DOC002-license.md) | MIT `LICENSE` for the source code, with a README line saying it does not cover exam questions or other third-party material |

---

## Features
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| H101 | ✅ | [H101-resource-viewer.md](./H101-resource-viewer.md) | In-panel resource viewer with thumbnails |
| H102 | ⬜ | — | Roadmap page quiz cards; real quiz on separate page |
| L101 | ❌ | — | Waitlist: text-box instead of dropdown — closed as moot, U001 removes the waitlist entirely |
| P001 | 🔄 | [P001-practice-questions.md](./P001-practice-questions.md) | Practice questions — Quant MCQ, DILR sets, VARC RC; Learn/Practice toggle on roadmap |
| P002 | 🔄 | [P002-practice-player-fixes.md](./P002-practice-player-fixes.md) | Bug fixes + code reuse: RC solution cache bug, inline component remounts, mobile layout, shared PracticeOptionButton + PracticePalette |
| P003 | 🔄 | [P003-continue-practice-strip.md](./P003-continue-practice-strip.md) | Continue Practice strip — chips for in-progress practice sessions |
| P004 | 🔄 | [P004-pyq-section.md](./P004-pyq-section.md) | PYQ section — browse past papers + timed mock test; new entry point next to Learn/Practice. All 4 phases built; pending a real click-test of the mock submit flow before marking ✅ |
| P005 | 🔄 | [P005-progress-bars.md](./P005-progress-bars.md) | Mode-aware progress bars — Learn/Practice/PYQ each show their own metric + info tooltip |
| P006 | 🔄 | [P006-daily-dose-date-rollover.md](./P006-daily-dose-date-rollover.md) | Daily Dose date rollover — ISR was freezing "today" into the cache, serving yesterday's challenge/essay for up to an hour past IST midnight. Pages made dynamic; `getTodayIST` extracted to `src/lib/dateIST.ts` |
| P007 | 🔄 | [P007-pyq-by-topic.md](./P007-pyq-by-topic.md) | PYQ practice by topic — pick a topic (Arithmetic, Para Summary, Para Jumbles …) and any of the last ten exam years, get every past-paper question on it, answerable inline. Progress shares the paper reader's keys |
| P009 | ✅ | [P009-auto-daily-challenge.md](./P009-auto-daily-challenge.md) | The daily challenge sets itself: one subject a day (VARC → DILR → QA), 15 minutes, picked on the first visit of the day from `daily_pool` (404 units: 83 whole RC passages + 41 verbal-ability days in a 2:1 VARC ratio, 145 DILR sets, 135 QA days) built from 1990–2008 and 2017–2019 papers (15 RC from 2020+). No repeat for 372+ days. Last hand-set challenge was 13 Jul 2026 |
| P010 | ✅ | [P010-pyq-old-papers-daily.md](./P010-pyq-old-papers-daily.md) | PYQ page keeps every paper; the 1990–2008 ones sit under an "Older papers" note that explains the old pattern and points to the Daily Challenge, behind a "Show the older papers" button; jump bar gets one "Older" link. Merges after P009 |
| P011 | ✅ | [P011-practice-progress-hydration.md](./P011-practice-progress-hydration.md) | Practice answers follow the account: after sign-in, once per page load, the account's `practiceProgress` documents are pulled into localStorage (local answers win, nothing deleted, one notification), so the Continue practice strip, the practice index and the PYQ solved count are no longer empty on a new device or after site data is cleared. Found by a production sign-out/clear/sign-in test the same day the missing `practiceProgress` Firestore rule was published |
| P012 | ✅ | [P012-daily-challenge-speed.md](./P012-daily-challenge-speed.md) | Daily Challenge loads fast: Vercel functions move from Washington (iad1) to Mumbai (bom1) next to the Atlas cluster, today's quiz is cached per date for 15 minutes (at most one database read per window), and the render's four sequential Mongo round trips become one read plus one parallel fetch. Cold load was 4.8 s, warm 1 s, and the signed-in result check waited on the same Washington hop. Live 28 Dec 2026 (PR #102, release #103): functions answer from bom1; challenge page cold 1.4 s, warm 0.22–0.25 s; result API 0.22 s; today's quiz served and PYQ images still load |
| P013 | ✅ | [P013-instant-signed-in-state.md](./P013-instant-signed-in-state.md) | Signed-in pages show your state without waiting for Firebase: the last signed-in user and each section's last figures are remembered in localStorage, shown right after hydration, and reconciled when Firebase answers. Firebase's account check took 0.4–0.6 s (more for daily visitors) before any signed-in surface rendered. Four PRs: foundation + header + Daily Challenge, Daily Dose, PYQ, learning/profile/practice. Live 28 Dec 2026 (PRs #106, #108, #109, #111; releases #107, #110, #112), measured in a signed-in Chrome on production: the Daily Challenge resume prompt at hydration (1.2 s) instead of after Firebase plus the result check (about 1.9–2.2 s); the Daily Dose streak at 0.31–0.38 s and PYQ solved counts at 0.43 s, against Firebase answering at 0.7–0.9 s; the profile at 0.32–0.39 s from its kept copy |
| P014 | ✅ | [P014-attempt-page-shared.md](./P014-attempt-page-shared.md) | Daily Challenge and PYQ mock pages share one attempt-page hook (useAttemptPage), one review-page hook (useReviewPage), one sign-in action and one loading screen; behaviour and analytics unchanged, page clients 148/148/79/78 → 94/99/62/61 lines |
| P015 | ✅ | [P015-clear-tests-on-sign-out.md](./P015-clear-tests-on-sign-out.md) | Signing out clears this browser's saved Daily Challenge and PYQ mock results and drafts (every account, legacy keys too) in every tab, via a sign-out marker; an expired session clears nothing; practice answers stay on the device by design |
| P016 | ✅ | [P016-sign-in-loading-shared.md](./P016-sign-in-loading-shared.md) | Every other Sign in button (Daily Dose card, header, practice strip, profile, PYQ analysis) uses useSignInAction, and the PYQ analysis page uses PageLoading; behaviour unchanged, SignInModal deliberately left as is |
| P017 | ✅ | [P017-sign-in-modal-hook.md](./P017-sign-in-modal-hook.md) | SignInModal uses useSignInAction, whose signIn() now reports the outcome so the modal still closes on success or the open-in-browser prompt; the one visible change: the modal now shows why a real sign-in failure failed |
| P018 | ✅ | [P018-split-sign-in.md](./P018-split-sign-in.md) | Canva-style split sign-in everywhere: sign in on the left, a slideshow of live mini-demos (streak, mock analysis, syllabus, devices, activity) on the right, opening on the slide for where the reader was; a strip above the button on phones; signin_screen_shown measures the extra click. Live 28 Dec 2026 (PR #122, release #123); the slides no longer pause on mouse hover, only for keyboard focus, the pause button or a hidden tab |
| P019 | ✅ | [P019-revision-notes.md](./P019-revision-notes.md) | Revision notes on all 61 learning-page subtopics, derived from the 1,430 CAT questions of 2019–2025; every question linked to the rules behind it ("Concept behind" in explanations, "Asked in" chips on rules); print-friendly; a "short notes" first lesson with a preview; dead and unframeable lesson links removed (`npm run check:resources`); the topic overview moved below the map and follows it. Live 29 Dec 2026 (PR #128, release #129) |

---

## Growth Phase — August 2026
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| G001 | 🔄 | [G001-pyq-open-access.md](./G001-pyq-open-access.md) | Remove the PYQ sign-in walls; paper links become crawlable `<a href>` |
| G002 | 🔄 | [G002-pyq-ssr-full-paper.md](./G002-pyq-ssr-full-paper.md) | Server-render every question, option and explanation below the player |
| G003 | ❌ | [G003-waitlist-capture.md](./G003-waitlist-capture.md) | Superseded by U001 — the waitlist only ever collected interest in *other* exams, which the CAT-only repositioning removes. Route, libs, model and tests deleted |
| G004 | 🔄 | [G004-pricing-copy-cleanup.md](./G004-pricing-copy-cleanup.md) | Remove "later ₹200/mo" from the comparison table and the FAQ |
| G005 | 🔄 | [G005-practice-chip-link.md](./G005-practice-chip-link.md) | Practice chapter chips become real links, same defect as G001 |
| G006 | 🔄 | [G006-pyq-single-reader.md](./G006-pyq-single-reader.md) | One reader per paper — answer inline, no login, no duplicated questions; supersedes G002's two-copy layout |
| G007 | ✅ | [G007-short-links.md](./G007-short-links.md) | Tagged short links `/ig /tg /wa /li /q` (+ `/<channel>/<key>`), 307 with UTM tags, so social and Quora visits are counted in GA4 |
| G008 | ✅ | [G008-in-app-browser-prompt.md](./G008-in-app-browser-prompt.md) | Sign in tapped inside Instagram, Telegram, LinkedIn or Facebook's own browser (which Google blocks) opens an "Open in Chrome / Safari" prompt; all sign-in buttons share one error message, silent when the user closed Google's window |
| G009 | ✅ | [G009-signin-phones-and-blockers.md](./G009-signin-phones-and-blockers.md) | Phones sign in by full-page redirect; blocked popups fall back to it; desktop uses Google Identity Services (past ad blockers) when `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID` is set; clear blocker/network messages; `flow` + `message` on sign-in events. GIS live in production since 23 Dec; a real-phone redirect round trip is still the owner's check |
| G010 | ✅ | [G010-keep-answers-strip.md](./G010-keep-answers-strip.md) | Signed out, after 5 checked practice answers (all surfaces), an inline "Your N answers are saved on this device only" strip with Keep my answers / Not now (back once at 20); the sign-in sync now also uploads answers given while signed out |
| G011 | ✅ | [G011-social-short-links.md](./G011-social-short-links.md) | Short links `/yt /x /fb` (bio links to the past papers, like `/ig`); a "Follow" footer column linking Instagram, YouTube, X, Facebook and Telegram from one constants file, also used by the roadmap's Telegram button and the Organization `sameAs`. Live 28 Dec 2026; bios use /yt (YouTube links + description), /x (X website), /fb (Facebook Page website) |

---

## UI Phase — October 2026
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| U001 | ✅ | [U001-home-page-redesign.md](./U001-home-page-redesign.md) | Home page rebuilt CAT-only and surface-first in an editorial visual language; comparison table, waitlist and other-exam framing removed; `LandingPageClient` split into server components. Phase A previewed at `/home-preview`; Phase B swapped it into `/` and deleted `LandingPageClient`, `data.ts`, the preview route and the whole waitlist (`/api/waitlist` + libs + model + tests). Branch `feat/u001-home-page-redesign` |
| U002 | ⬜ | [U002-site-wide-editorial-pass.md](./U002-site-wide-editorial-pass.md) | Site-wide editorial pass across Learn/Practice/PYQ/Daily Dose/How to Prepare. 18 phases in 5 stages, all decisions settled, mock engine last. Adds the semantic status scale and a site-wide focus system; fixes three U001 defects (`--ink-faint` fails AA, the `.ed-page > *` z-index trap, dead `--measure`) |
| U005 | ✅ | [U005-remove-daily-essay.md](./U005-remove-daily-essay.md) | Removed the Daily Essay (Aeon) and community responses/voting; Daily Dose is the Daily Challenge only; old essay URLs 308 to /cat-prep/daily-dose; streak and profile count challenges only; privacy/terms updated; essay Mongo collections dropped after deploy (JSON backup kept) |
| U006 | ✅ | [U006-unslop-landing-catprep.md](./U006-unslop-landing-catprep.md) | unslop pass on `/` and `/cat-prep`. Audit done (light slop: uppercase eyebrows, offset shadows, two teals, duplicate figures band, stacked callouts). Plan A polish vs Plan B full redirection (naksha route-map), awaiting choice. **Plan B built** on `feat/u006b-unslop-naksha`: `.nk` scope on `/` and Learn (`naksha.css`), warm paper + route vermilion, Instrument Sans / Newsreader / IBM Plex Mono, home hero = syllabus route map from data.json, figures band folded into the map legend, Next-up strip on Learn, station markers. **Superseded by U006-C** ([U006-C-transit.md](./U006-C-transit.md)): transit-diagram direction, monochrome signage + three line colours, Archivo, home hero = metro line diagram, Learn strip map + straight route; released to production 2026-12-13 (PR #55, release `864c855`) |
| U006-D | ✅ | [U006-D-rest-of-site.md](./U006-D-rest-of-site.md) | Carries the U006-C transit system to every other page: `.nk` on `<body>`, Plus Jakarta Sans and Instrument Serif dropped, semantic colours retuned (review stays violet), U002 primitives re-set once in naksha.css, shared Scroller / SiteMenu / SignInPanel / .nk-head / .nk-read / .nk-board, mobile Menu button, four page groups (Learn and guide, Practice, Past papers + exam engine, Daily Dose / profile / legal / sitemap), about 1,000 lines of dead U002 CSS removed. Reviewed on staging signed in (profile, analysis, review, Daily Dose, syllabus progress, the live daily challenge); fixes in PR #56 and #57; released to production 2026-12-13 (`864c855`) |
| U007 | ✅ | [U007-header-narrow-overflow.md](./U007-header-narrow-overflow.md) | The shared header no longer makes the page scroll sideways on phones: the sign-in button keeps its width while auth is checked (it read "Checking…", 19–67px wider), the account name can truncate, and below 360px the wordmark and gaps compact. Swept at 320–412px × 11 routes × light/dark, signed out and signed in, with no overflow |
| U010 | 🔄 | [U010-desktop-subtopic-page.md](./U010-desktop-subtopic-page.md) | Desktop: an open subtopic is the centred page beside the syllabus as a pinned outline (search, collapse); reader gains study links, subtopic N of M and previous/next; Back/Forward, tab title and scroll follow each subtopic; phones keep the bottom sheet |
| S001 | ✅ | [S001-domain-consolidation.md](./S001-domain-consolidation.md) | One canonical host: www → apex 301, `noindex` header on non-production Vercel deploys, canonicals on `/`, `/cat-prep`, `/cat-prep/daily-dose` |

---

## Config — November 2026
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| C001 | 🔄 | [C001-auth-domain-branding.md](./C001-auth-domain-branding.md) | Google sign-in says studynaksha.com, not learnmax-vivek.firebaseapp.com: `/__/auth` proxy in `next.config.ts`, prod `authDomain=studynaksha.com`, project and OAuth branding renamed to StudyNaksha. Same Firebase project, no data move |
| C002 | ✅ | [C002-ga-page-views.md](./C002-ga-page-views.md) | GA4 recorded no page views ("Views: 0", landing page "(not set)"): config's `send_page_view:false` persisted, the init loaded after the first route effect, and the roadmap's `replaceState` dropped `?utm_*`. Now an explicit `page_view` per route with the full URL |
| C003 | ✅ | [C003-cat-prep-landed-once.md](./C003-cat-prep-landed-once.md) | `cat_prep_landed` was sent again on every client navigation between roadmap routes (a `useRef` guard in a component each route remounts) and read the user before Firebase restored the sign-in, so `auth_state` was almost always `signed_out`. Now a module-level guard and `auth.authStateReady()` |
| C004 | ✅ | [C004-feature-tracking.md](./C004-feature-tracking.md) | `signin_completed` fired on every page load for a signed-in user (auth listener in a header every page mounts); 11 sign-in buttons now go through one helper that sends clicked/completed/failed; GA `user_id` + `signed_in`; `practice_answer_checked` for all six practice surfaces; `client_error` for render errors, uncaught errors and rejections |
| C005 | ✅ | [C005-profile-consent-email-list.md](./C005-profile-consent-email-list.md) | First-sign-in "Complete your profile" step (name, exam, year, status, WhatsApp) with one unticked updates box and a consent log in Mongo; opted-in users synced to a Resend contact list for broadcasts from updates.studynaksha.com; Resend unsubscribes withdraw consent via webhook; new routes verify the Firebase ID token server-side |
| C006 | ✅ | [C006-inactive-segment.md](./C006-inactive-segment.md) | `npm run email:inactive [-- --days N] [--write]` fills the Resend segment "Inactive N+ days" with opted-in students not active for N days (last site visit via new `lastSeenAt`, or newest challenge/mock/PYQ practice); mirrors each run, dry run by default; `POST /api/admin/email/inactive-segment` (Bearer ADMIN_SYNC_SECRET) runs it for Charlie's Resend connector |
| C007 | ✅ | [C007-cloudfront-signed-images.md](./C007-cloudfront-signed-images.md) | PYQ images move from the public `cat-pyqs` S3 bucket to CloudFront's Free flat-rate plan (no overage) with signed links, a private bucket, a 5,000-per-IP rate rule and a ₹3 budget kill switch; explanation images load only when opened. Live 28 Dec 2026 (PR #100, release #101): all 39 paper pages, 1,213 signed image links load; the bucket is private (direct S3 → 403) and CloudFront cache misses are served through origin access control |

---

## Analysis Phase — December 2026
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| A001 | 🔄 | [A001-analysis-system.md](./A001-analysis-system.md) | Mock analysis to beat Career Launcher, same stack (Vercel + Mongo + Firebase, no new infra, no LLM), phone + desktop. Phase 0 + Phase-1 UI built: pure `analysis` engine + `question_stats` layer, `analysis` block stored on submit, responsive `AnalysisView` (Overview/Strategy/Topics/Compare) with the live Ideal-Net what-if, preview at `/cat-prep/analysis-preview`, rollup script, engine tests. Next: wire into the per-user review flow, backfill script, Phase 2–3 |

---

## CI — December 2026
| ID | Status | Spec | Notes |
|----|--------|------|-------|
| CI001 | ✅ | [CI001-pr-checks.md](./CI001-pr-checks.md) | GitHub Actions on every PR push: lint, typecheck, tests (`verify`) and `next build` (`build`, needs repo secrets, skipped for fork PRs) |
| DX001 | ✅ | [DX001-gitattributes-eol.md](./DX001-gitattributes-eol.md) | `.gitattributes` forces LF in every checkout, so the `llms.txt` test that failed only on Windows (`core.autocrlf`) passes on both |

---

## Deferred
| ID | Status | Blocker |
|----|--------|---------|
| M7 | ❌ | ARIA/keyboard nav — revisit when design stable |
| M8 | ❌ | Server-side tree load — needs API split first |
| H4 | ❌ | Feedback API validation — low priority |

---

## Daily Challenge Backlog
| Item | Status |
|------|--------|
| Admin upload tool for daily test JSON | ⬜ |
| Leaderboard / cross-user comparisons | ⬜ |
| Detailed per-question time analytics | ⬜ |
| Partial saves / resume mid-test | ⬜ |
| Mobile gesture navigation | ⬜ |
| Dark mode | ⬜ |
