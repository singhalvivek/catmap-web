# G011 — Short links for YouTube, X and Facebook; social accounts in the footer

## Goal
StudyNaksha now has YouTube, X and Facebook accounts (cross-posted through Buffer) beside Instagram and Telegram. Their bios need tagged short links like G007's `/ig`, so their visits are counted in GA4, and the site should link to all five accounts so a visitor (and a search engine) can find them.

## Link map (added to G007's)
| Link | Lands on | Tags |
|---|---|---|
| `/yt` | `/cat-prep/pyq` | `utm_source=youtube&utm_medium=bio` |
| `/x` | `/cat-prep/pyq` | `utm_source=x&utm_medium=bio` |
| `/fb` | `/cat-prep/pyq` | `utm_source=facebook&utm_medium=bio` |

Each also carries `utm_campaign=shortlink`, takes the named keys (`/yt/roadmap`, `/x/pyq`, `/fb/topic`, `/yt/prep`) and keeps any other segment as `utm_content` (e.g. `/yt/percentile`), exactly as G007.

## Social accounts
| Account | URL |
|---|---|
| Instagram | https://www.instagram.com/studynaksha_/ |
| YouTube | https://www.youtube.com/@studynaksha_in |
| X | https://x.com/studynaksha |
| Facebook | https://www.facebook.com/profile.php?id=61598270185542 |
| Telegram | https://t.me/studynaksha |

## Decisions
- **Bio links land on the past papers**, like `/ig`: a channel's link is the strongest reason to visit.
- **One constants file** (`src/constants/social.ts`) holds the five URLs. The footer, the roadmap's "Join on Telegram" button (which had the Telegram URL inline) and the Organization JSON-LD all read it.
- **Footer**: a fourth column, "Follow", with plain text links in the existing `site-footer__link` style, each opening in a new tab with `rel="noopener noreferrer"`. No icons, no new dependency. From 760px the brand block takes the first row and the three link columns sit below it; from 1024px all four share one row.
- **JSON-LD**: the existing Organization `sameAs` (the repo, SEO005) becomes the five accounts followed by the repo.
- **No route collision**: nothing under `src/app` or `public` is named `yt`, `x` or `fb`, and there are no route groups or middleware. G007's collision test covers every channel, so it now covers these three.

## Files affected
- `src/constants/shortLinks.ts`: three channels, header comment.
- `src/constants/social.ts` (**new**): the five account URLs.
- `src/app/cat-prep/components/Footer.tsx`: "Follow" column.
- `src/app/globals.css`: footer grid for four columns; file header.
- `src/app/cat-prep/components/RoadmapContent.tsx`: Telegram button reads `TELEGRAM_URL`.
- `src/lib/structuredData.ts`: `sameAs` from the constants.
- `src/__tests__/shortLinks.test.ts`, `src/__tests__/structuredData.test.ts`.

## Not code (user)
- YouTube channel links/description → `studynaksha.com/yt`; X bio → `studynaksha.com/x`; Facebook Page "Website" → `studynaksha.com/fb`.

## Acceptance criteria
- [ ] `/yt`, `/x` and `/fb` give 307 to `/cat-prep/pyq?utm_source=<youtube|x|facebook>&utm_medium=bio&utm_campaign=shortlink`.
- [ ] `/yt/percentile` keeps the papers page with `utm_content=percentile`; `/x/roadmap` goes to `/cat-prep` with `utm_content=roadmap`.
- [ ] Every page's footer shows Instagram, YouTube, X, Facebook and Telegram, each opening the right account in a new tab.
- [ ] The footer has no horizontal overflow at 390px, 768px and 1440px; the four columns sit on one row from 1024px.
- [ ] The roadmap's "Join on Telegram" still opens https://t.me/studynaksha.
- [ ] The home page's Organization JSON-LD lists the five accounts and the repo in `sameAs`.
- [ ] Existing short links (`/ig`, `/tg`, `/wa`, `/li`, `/q`) are unchanged.

## Test plan
- Unit: `shortLinks.test.ts` (new destinations, a `/yt/<content>` and keyed cases, key order and collision checks over all eight channels); `structuredData.test.ts` (`sameAs`).
- `npx tsc --noEmit`, `npm run lint`, `npx vitest run`.
- Local: `npm run dev`, open `/yt`, `/x`, `/fb`, `/yt/percentile` and check the address bar; check the footer links at phone and desktop widths.
- After deploy: `curl -sI https://studynaksha.com/yt` (and `/x`, `/fb`); one visit from a phone in GA4 Realtime.
