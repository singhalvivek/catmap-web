# SEO007 — IndexNow: tell Bing and other engines about changed URLs after a deploy

## Goal
Google finds changes through the sitemap at its own pace. Bing, Yandex, Seznam, Naver and Yep accept a push instead: the IndexNow protocol. Bing's index also feeds Copilot and ChatGPT search, so after a deploy the site should push its URLs there rather than wait for a recrawl.

Protocol, checked on 2026-12-13 against https://www.indexnow.org/documentation:

- The key is 8–128 characters from `a-z`, `A-Z`, `0-9` and `-`. It is published as a UTF-8 text file `/<key>.txt` at the site root that contains the key. The docs recommend the root location: a key file in a sub-folder only covers URLs under that folder.
- Submission is `POST https://api.indexnow.org/indexnow` with `Content-Type: application/json; charset=utf-8` and the body `{ host, key, keyLocation, urlList }`. Each POST takes up to 10,000 URLs, and every URL must be on `host`.
- Responses: `200` received; `202` received, key validation pending; `400` bad format; `403` key not valid (file missing, or key not in it); `422` URLs not on the host, or key does not match the schema; `429` rate limited as potential spam. A `200` only means the URLs were received, not that they will be indexed.
- One participating engine shares submissions with the others, so one endpoint covers them all.

## Decisions
1. **The key is not a secret.** The protocol requires it to be readable by anyone at `/<key>.txt`; it proves control of the host, not identity. So the no-secrets rule (no keys in code, no env fallbacks) does not apply to it, and it does **not** go in an env var. An env var would add a second copy that could drift from the served file. Its only risk is that someone else could submit URLs of this host, which is harmless.
2. **One source of truth: the file in `public/`.** The key is written down once, as the name and content of `public/<key>.txt`. `scripts/lib/indexNowKey.mjs` finds it (a `.txt` in `public/` whose name matches the key format; `llms.txt` is too short to match) and checks that there is exactly one and that it holds its own name. The submit script and the test both use that module. Rotating the key means replacing the one file.
3. **Freshly generated key:** 32 lowercase hex characters (`crypto.randomBytes(16)`). The file has no trailing newline, so its content equals the key byte for byte.
4. **Manual script, run after a production deploy:** `npm run indexnow -- <site base URL> [--dry-run]`. The base URL is a required argument with no default, so the script can never fire at the wrong host by accident, and there is no env fallback. It is not wired into the build or CI: the build runs before the deploy is live, and preview deployments must never be submitted.
5. **The URL list comes from the live `/sitemap.xml`,** so it submits exactly what the deployed site publishes. The sitemap already covers every public page (SEO L2); no second URL list is kept. All URLs are sent; IndexNow is for new and changed URLs, but every `lastmod` in the sitemap is the build time, so there is no reliable "changed" subset, and the site's ~220 URLs are a tiny submission.
6. **Check before posting.** The script aborts if (a) any sitemap URL is not on the given host (IndexNow would answer `422`), or (b) the live `/<key>.txt` does not return `200` with the key, redirects not followed (IndexNow would answer `403`, and repeated bad submissions risk `429`). `--dry-run` runs both checks and prints the payload summary but never posts. It exits non-zero when the key check fails, so "not ready" is visible.
7. **Chunked:** URLs are sent in POSTs of at most 10,000; the script stops at the first response that is not `200`/`202` and prints its meaning.
8. **No new dependency.** Node's built-in `fetch`; the sitemap's `<loc>` values are read with a regex and XML entities decoded, which fits the flat file Next generates.

## Files affected
- `public/9c6ad94e521294fbae7844db71c94e62.txt` — **new**: the key file.
- `scripts/lib/indexNowKey.mjs` — **new**: key format rule, `findKeyFiles`, `readKey`.
- `scripts/indexnow.mjs` — **new**: the submit script.
- `package.json` — `indexnow` script.
- `src/__tests__/indexNowKey.test.ts` — **new**.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] `public/` holds exactly one IndexNow key file; its name is `<key>.txt`, its content is exactly `<key>`, and the key meets the format rule (test).
- [ ] After deploy, `https://studynaksha.com/<key>.txt` returns `200` with the key, without a redirect.
- [ ] `npm run indexnow` with no URL prints the usage and exits non-zero.
- [ ] `npm run indexnow -- https://studynaksha.com --dry-run` prints host, keyLocation, endpoint, URL count, number of POSTs and sample URLs, reports the key check, and posts nothing.
- [ ] A real run against production answers `200` or `202`, and the URLs appear as submitted in Bing Webmaster Tools → IndexNow.
- [ ] The key appears nowhere in the repo except the key file's name and content (and this spec). No env var holds it.
- [ ] Lint, types and tests pass.

## Test plan
- **Unit (`indexNowKey.test.ts`):** exactly one key file; name equals `<content>.txt`; `readKey` returns it; the format rule accepts it and rejects a 5-char, a 129-char and an underscore key.
- **Before deploy:** `--dry-run` against production. Expected: the summary and `key check: FAIL … returned 404`, exit 1.
- **After deploy to production:** `curl -si https://studynaksha.com/<key>.txt` shows `200` and the key; `--dry-run` shows `key check: OK`; then one real run, checking for `200`/`202`; then Bing Webmaster Tools → IndexNow a day later.
- **Edge cases:** the `www.` host and a preview deployment URL both serve a sitemap of apex URLs, so each aborts with the off-host (`422`) message before anything is sent; a live key file reached only through a redirect fails the key check.

## Out of scope
- Running the submission automatically on deploy (Vercel deploy hook or GitHub Action). It needs a trigger that knows the production deploy is live; revisit once the manual run has been used a few times.
- Submitting only changed URLs: needs real `lastmod` values in the sitemap first.
- Google: it does not take part in IndexNow; it keeps reading the sitemap.
- Bing Webmaster Tools site verification and its own URL Submission API.
