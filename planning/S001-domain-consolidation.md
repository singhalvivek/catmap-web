# S001 — Domain consolidation (one canonical host)

## Goal

Search engines and AI answer engines currently see the site on three hostnames: `studynaksha.com`, `www.studynaksha.com` and `catmap-web.vercel.app` (plus per-deploy preview URLs). Splitting signals across them dilutes authority and makes it unclear which URL to cite. Make `https://studynaksha.com` the only indexable host.

## Current state (checked)

- Root `layout.tsx` already sets `metadataBase: new URL(ENV.SITE_URL)`.
- 15 of the 24 `page.tsx` files already set `alternates.canonical`, including every `generateMetadata` that is meant to be indexed.
- The remaining gaps that are meant to be indexed: `/` (home), `/cat-prep`, `/cat-prep/daily-dose`.
- `profile`, `analysis-preview`, `pyq/[paperSlug]/mock` and `…/analysis` are already `noindex`; `daily-dose/challenge/review` and `pyq/[paperSlug]/mock/review` are per-user result views and are left alone.
- No `www` redirect and no preview `noindex` exists.

## Changes

1. **www → apex 301** in `next.config.ts` `redirects()`: host `www.<apex>` redirects permanently to `${ENV.SITE_URL}/:path*`. The apex host is derived from `ENV.SITE_URL` (no second hardcoded domain; a leading `www.`, port or trailing slash in the env value is normalised, and the host is regex-escaped). Sent with `statusCode: 301`. Query strings are preserved by Next.js.
2. **Non-production `noindex`** in `next.config.ts` `headers()`: when `VERCEL_ENV` is set and is not `production`, every route gets `X-Robots-Tag: noindex, nofollow`. Local dev (no `VERCEL_ENV`) is unaffected. The same header is also sent for any host that is not the apex, which covers `catmap-web.vercel.app` (a production alias, so `VERCEL_ENV` is `production` there). `robots.txt` is deliberately *not* changed to disallow previews: a crawler blocked by robots.txt never sees the header.
3. **Canonicals** added to `/`, `/cat-prep`, `/cat-prep/daily-dose` using the same `${ENV.SITE_URL}${PATH}` pattern as the other pages, with the existing route constants (`LEARN_INDEX`, `DAILY_DOSE_PATH`).
4. **No layout-level default canonical**: it would be inherited by every page without its own and canonicalise them all to `/`. `metadataBase` stays in the layout.

## Files affected

- `next.config.ts`
- `src/app/page.tsx`
- `src/app/cat-prep/page.tsx`
- `src/app/cat-prep/daily-dose/page.tsx`
- `planning/00-index.md`

## Not in code (Vercel dashboard — owner action)

- `NEXT_PUBLIC_SITE_URL` must be exactly `https://studynaksha.com` (no trailing slash, no `www`) for the Production environment.
- Both `studynaksha.com` and `www.studynaksha.com` must be attached to the project. Optionally also set `www` → apex as a permanent redirect under Domains; it agrees with the config redirect.
- `catmap-web.vercel.app` is noindexed by the host rule in `next.config.ts`; optionally redirect it to the apex in Vercel Domains too.

## Acceptance criteria

- [ ] `curl -I https://www.studynaksha.com/cat-prep?x=1` → `301` with `location: https://studynaksha.com/cat-prep?x=1`.
- [ ] A preview deployment responds with `x-robots-tag: noindex, nofollow` on pages and static assets; production does not send it.
- [ ] `/`, `/cat-prep`, `/cat-prep/daily-dose` render `<link rel="canonical">` on `https://studynaksha.com`.
- [ ] `npm run build` and `npm run lint` pass.

## Test plan

- Build locally with `VERCEL_ENV=preview` and with it unset; run `next start` and `curl -I /` to check the header is present / absent.
- Send `Host: www.<apex>` to a local `next start` to check the redirect, if `SITE_URL` is set to the apex.
- View source of the three pages for the canonical tag.
- After deploy: the `curl` checks above against production and a preview URL.
