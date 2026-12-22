# G007 — Tagged short links: /ig, /tg, /wa, /li, /q

## Goal
Instagram, Telegram, WhatsApp, LinkedIn and Quora visits can't be counted in GA4, because no link has ever carried UTM tags. On 20 Dec all five short links in the week pack returned 404. This change makes each one a short, typeable link that lands on a named page with its channel's tags. Proposal: P0-4 in [GROW-W52-site-proposals.md](./GROW-W52-site-proposals.md). The link map is the week pack's (`sf/products/studynaksha/drafts/2026-12-21-week-pack/00-index.md`), which the posts and answers already use.

## Link map
| Link | Lands on | Tags |
|---|---|---|
| `/ig` | `/cat-prep/pyq` | `utm_source=instagram&utm_medium=bio` |
| `/tg` | `/cat-prep/pyq` | `utm_source=telegram&utm_medium=social` |
| `/wa` | `/` | `utm_source=whatsapp&utm_medium=dm` |
| `/li` | `/` | `utm_source=linkedin&utm_medium=social` |
| `/q` | `/cat-prep` | `utm_source=quora&utm_medium=answer` |

Every link also carries `utm_campaign=shortlink`, so these visits can be told apart from the full UTM URLs used in stories and ads.

- **Named keys:** `/<channel>/roadmap` → `/cat-prep`, `/pyq` → `/cat-prep/pyq`, `/topic` → `/cat-prep/practice/pyq-by-topic`, `/prep` → `/cat-prep/how-to-prepare`, each with `utm_content=<key>`. Used in the copy: `/tg/roadmap`, `/tg/topic`, `/q/roadmap`, `/q/pyq`, `/q/prep`, `/q/topic`.
- **Any other segment** (lower-case letters, digits and hyphens, up to 40 characters) keeps the channel's landing page and becomes `utm_content`, e.g. `/ig/percentile` for one reel. Anything else is a 404.

## Decisions
- **307, not 308**: a destination can change later without browsers having cached the old one.
- **After the `www` rule**, which keeps the path and query, so `www.studynaksha.com/ig` works too.
- **Data in `src/constants/shortLinks.ts`**, so the config and a test share one table.
- No route named `ig`, `tg`, `wa`, `li` or `q` exists. Redirects run before the filesystem, and the test fails if one is ever added.

## Files affected
- `src/constants/shortLinks.ts` (**new**): the channels, the keys and `shortLinkRedirects()`.
- `next.config.ts`: spreads `shortLinkRedirects()` into `redirects()`.
- `src/__tests__/shortLinks.test.ts` (**new**).

## Not code (user)
- Instagram bio link → `studynaksha.com/ig`; Telegram channel description and pinned post → `studynaksha.com/tg`.
- GA4 → Admin → Data streams → Web → Configure tag settings → List unwanted referrals: add `accounts.google.com` (needed once G009's redirect sign-in ships).

## Acceptance criteria
- [ ] `curl -sI https://studynaksha.com/ig` gives 307 with `location: /cat-prep/pyq?utm_source=instagram&utm_medium=bio&utm_campaign=shortlink`; the same for `/tg`, `/wa`, `/li` and `/q`.
- [ ] `/q/topic` goes to the PYQ-by-topic page with `utm_content=topic`; `/ig/percentile` to the papers with `utm_content=percentile`.
- [ ] Opening `/ig` on a phone shows in GA4 Realtime as `instagram / bio`.

## Test plan
- Unit: `shortLinks.test.ts` (destinations, key order before the catch-all, temporary only, no route collision).
- Local: `next dev`, then curl every link.
- Staging and production: curl every link; one visit from a phone in GA4 Realtime.
