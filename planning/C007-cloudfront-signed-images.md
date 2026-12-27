# C007 — PYQ images through CloudFront with signed links, solutions loaded on open

## Goal

Past-paper images are loaded straight from a public S3 bucket (`cat-pyqs`, us-east-1). Anyone
can request its files directly as often as they like, and every request is billed to us. Serve
them instead through a CloudFront distribution on the **Free flat-rate plan** (no overage
charges), with the bucket private and **signed links**, so only the files the site links to can
be fetched. Also stop loading explanation images until a student opens the explanation.

**Cost rule (owner's):** the AWS bill must stay under ₹10 a month for a few users and even under
abuse. Nothing in this item may add a recurring cost.

## Current state (checked 2026-12-25)

- `cat-pyqs` holds 1,045 objects (20.2 MB) under `cracku_pyq/<paper>/<file>`, written by
  `PYQ-scraper/scrape_cracku.py`. Bucket policy: `s3:GetObject` for `*` (public).
- Mongo stores full S3 links: 1,922 in `cracku_pyq_questions`, 197 in `cracku_pyq_comprehensions`,
  all `https://cat-pyqs.s3.us-east-1.amazonaws.com/...`. 48 question links still point at
  cracku.in, and `indiabix_dilr_sets` points at indiabix.com; both are out of scope.
- PYQ paper pages are statically generated at build (`generateStaticParams`, no revalidate).
  The PYQ list already uses `loading="lazy"`.

## Decisions

- **CloudFront Free plan** ($0, 1M requests + 100 GB a month, no overage "regardless of how much
  you exceed"; sustained excess may only slow delivery). Includes WAF, IP rate limiting, DDoS
  protection, Origin Access Control and signed URLs. Default `*.cloudfront.net` domain; no DNS
  change.
- **Signed links (canned policy), far-future expiry.** The point is that only real files can be
  fetched: CloudFront rejects a missing or bad signature at the edge, so made-up file names never
  reach S3 (the only per-request charge left). Expiry protects nothing here (the images are
  public content), and the paper pages are built once per deploy, so links use one fixed expiry
  (`2036-01-01`): every link is stable, browsers cache it, and no page needs revalidating.
  Revoking = rotating the key pair.
- **Mapping at read time, not a data migration.** Mongo keeps the S3 links. A server-only helper
  turns any `https://cat-pyqs.s3.us-east-1.amazonaws.com/<key>` link into the signed CloudFront
  link where question docs are mapped (`pyqQueries.ts`, `dailyQuizQueries.ts`). Other hosts pass
  through unchanged. The scraper needs no change for links; it only adds a `Cache-Control` header
  on new uploads.
- **One secret.** The CloudFront domain and key pair id are public identifiers and live in
  `src/constants/imageCdn.ts`. Only the private key is secret: `IMAGE_CDN_PRIVATE_KEY` (PEM),
  read with `requiredServerEnv` when a link is signed, so a missing key fails loudly. It must be
  set in Vercel (Production and Preview), GitHub Actions secrets (the build pre-renders paper
  pages) and `.env.local`. Signing uses `node:crypto` (RSA-SHA1, as CloudFront canned policies
  require); no new dependency.
- **Cache:** a cache policy with a 1-year TTL, so CloudFront rarely re-asks S3. Never
  invalidate: file names never change.
- **Rate limit:** the plan's IP rate limit at 5,000 requests per IP per 5 minutes. With signed
  links it guards only the free allowance, not money, so it is set high to spare shared
  Jio/Airtel and college IPs. No country blocking (rankings need visitors from everywhere).
- **Kill switch:** an AWS budget at $0.03 (about ₹3) notifies an SNS topic; a Lambda replaces the
  bucket policy with a deny-all, so images stop and the bill stops growing. All free tier. It
  replaces the old "$1" budget, so the account keeps two budgets.
- **Solutions on open:** explanation content (and so its images) is rendered only after the
  student opens "Answer and explanation" or checks the answer. Question, option and passage
  images keep native lazy loading.
- **Order of switching:** CloudFront first, then this code live in production with the key set,
  then the bucket made private (removing the public statement). Doing it in another order breaks
  images on the live site.

## Files affected

- `src/constants/imageCdn.ts` (new): origin prefix, CloudFront domain, key pair id, expiry.
- `src/lib/imageCdn.ts` (new): `deliveryUrl(url)` / `deliveryUrls(urls)`, memoised signing.
- `src/__tests__/imageCdn.test.ts` (new): signature verifies with the public key, URL-safe encoding,
  non-S3 links untouched, missing key throws.
- `src/lib/pyqQueries.ts`, `src/lib/dailyQuizQueries.ts`: map every `imageUrls` through it.
- `src/app/cat-prep/components/PyqQuestionList.tsx`: render explanation only when open.
- `.github/workflows/pr-checks.yml`: pass `IMAGE_CDN_PRIVATE_KEY` to the build.
- `PYQ-scraper/scrape_cracku.py` (other repo): `CacheControl` on upload.

## Acceptance criteria

1. Every S3 image link on PYQ paper, PYQ-by-topic, mock, mock review and Daily Challenge pages is a
   signed `*.cloudfront.net` link, and the images display.
2. A signed link returns 200; the same path unsigned, with a changed key or with a tampered
   signature returns 403 from CloudFront.
3. Direct S3 links return 403 after the bucket is made private.
4. On a PYQ paper page, no explanation image is requested until its explanation is opened.
5. lint, typecheck, tests and build pass.
6. AWS: the distribution is on the Free plan, the rate rule is 5,000 per 5 minutes, the budget
   kill switch is wired and tested (dry run against a copy policy), and nothing new is billed.

## Test plan

- Unit tests for `imageCdn`.
- Local: `npm run dev` with the key, open a paper, check image hosts and 200s in the network
  panel, open an explanation and see its images load then.
- `curl` a signed link (200) and tampered/unsigned/junk links (403).
- After production deploy: `npm run smoke:crawl`, then lock the bucket and re-check a paper.
