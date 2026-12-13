# SEO006 — Post-deploy crawl smoke test

## Goal
SEO002–SEO005 put the crawl surface in place: `robots.txt` naming the citation bots and the sitemap, `llms.txt`, a sitemap of every public page, self-canonicals, and JSON-LD whose `Quiz` nodes carry no answers and no `numberOfQuestions`. Each was checked by hand against the live site once. Nothing re-checks them after the next deploy, and the failure modes are silent: a `noindex` left on a page, a canonical pointing elsewhere, sitemap URLs on the wrong host (`www`, `http`, a preview domain), or a property the Schema.org validator rejects (the `numberOfQuestions` slip in SEO005) all build and render fine.

Add one command, run against a deployed origin, that checks the crawl surface and exits non-zero on any failure:

```bash
npm run smoke:crawl -- https://studynaksha.com
```

## Decisions
1. **Base URL is required.** No default origin and no env fallback: the script is pointed at whatever was just deployed. Missing or unparsable, it prints usage and exits 1. The sitemap locs, the `robots.txt` sitemap line and every canonical are built from that deployment's `ENV.SITE_URL`, not from the request host, so a run is only meaningful against a deployment whose `SITE_URL` is its own origin. Production qualifies; a Vercel preview or staging build that shares production's `SITE_URL` fails the host and canonical checks by design, and is not a target until it has its own `SITE_URL`.
2. **Node built-in `fetch` only.** No HTML or XML parser dependency. Tags are read with small regexes that accept attributes in any order and either quote style; that is enough for the HTML Next.js emits, and the parsers are unit-tested.
3. **Redirects are not followed.** A sampled page, `robots.txt`, `llms.txt` and `sitemap.xml` must each answer 200 themselves; a 3xx fails and shows its `Location`. A sitemap URL that redirects wastes crawl budget and is not the canonical.
4. **Samples come from the sitemap by path shape.** One URL per kind: home, `/cat-prep`, a topic (`/cat-prep/<x>`), a subtopic (`/cat-prep/<x>/<y>`), a past paper (`/cat-prep/pyq/<x>`), a Quant practice chapter (`/cat-prep/practice/quant/<x>/<y>`) and `/cat-prep/practice/pyq-by-topic`. App sections under `/cat-prep` (practice, pyq, daily-dose, how-to-prepare) are excluded from the topic/subtopic shapes. No content slug is hardcoded, so renaming a topic or adding a paper never breaks the script; a kind with no sitemap match is itself a failure.
5. **Route paths are mirrored, and a test keeps them in step.** A `.mjs` script cannot import `src/constants/routes.ts`. As in `scripts/lib/inactiveSync.mjs`, the values are copied into `scripts/lib/crawlChecks.mjs` with a "Must match" comment, and `crawlChecks.test.ts` asserts they equal the TypeScript constants.
6. **Pure rules in `scripts/lib`, network in the script.** As with `dailyPoolRules.mjs` and `inactiveRules.mjs`, the parsers and rules live in `scripts/lib/crawlChecks.mjs` with no I/O, so vitest covers them without a deployed site. `scripts/smoke-crawl.mjs` only fetches, applies them and prints.
7. **Quiz rules are the SEO005 rules.** Inside any `Quiz` node (found anywhere, including in `@graph` or with an array `@type`), none of `numberOfQuestions`, `hasPart`, `acceptedAnswer`, `suggestedAnswer`, `answerExplanation` may appear at any depth. The same keys outside a `Quiz` (e.g. `acceptedAnswer` in the `FAQPage`) are fine. The row reports how many `Quiz` nodes were checked, so a pass on a page with no `Quiz` is visible as such.
8. **Robots checks.** Noindex is checked in the `X-Robots-Tag` header and in `<meta name="robots|googlebot|bingbot">`. The value is split on commas and each trimmed directive is compared whole: `noindex` or `none` (shorthand for `noindex, nofollow`) fails. In the header form a bot prefix (`googlebot: noindex`) is stripped first, except for directives that take a value after the colon (`max-image-preview: none` is not noindex). `robots.txt` must name exactly `<origin>/sitemap.xml` on a `Sitemap:` line.
9. **Canonical is compared as a URL.** `https://host` and `https://host/` are the same page, so both sides go through `new URL().href`; `/cat-prep/` and `/cat-prep` are not. The page must have exactly one canonical. A relative or empty href is reported as "unparsable canonical" rather than thrown, and an unparsable sitemap `<loc>` is skipped when picking samples (it already fails the host check), so one bad value cannot stop the run.
10. **Timeouts.** Every fetch is aborted after 30 seconds, so a hung origin fails its row instead of hanging the run.
11. **Output.** One row per check (`PASS`/`FAIL`, target, check, detail), a `passed/total` line, exit 1 on any failure. Long lists in the detail column are cut to five items plus a count.

## Files affected
- `scripts/lib/crawlChecks.mjs` — **new**: mirrored route paths, sample kinds, parsers (`parseRobotsSitemaps`, `parseSitemapLocs`, `canonicalHrefs`, `noindexMetas`, `ldJsonBlocks`), rules (`parseUrl`, `sameUrl`, `offHostLocs`, `pickSamples`, `metaHasNoindex`, `headerHasNoindex`, `checkCanonical`, `inspectQuizzes`), `QUIZ_FORBIDDEN_KEYS`.
- `scripts/smoke-crawl.mjs` — **new**: argument handling, fetches, the result table, exit code.
- `src/__tests__/crawlChecks.test.ts` — **new**.
- `package.json` — `smoke:crawl` script.
- `planning/00-index.md`.

## Acceptance criteria
- [ ] `npm run smoke:crawl` with no argument, or with a non-URL, prints usage and exits 1.
- [ ] `/robots.txt`, `/llms.txt` and `/sitemap.xml` are each required to return 200 without a redirect; `robots.txt` must name `<origin>/sitemap.xml`.
- [ ] Every sitemap `<loc>` must be `https` on exactly the given host; the URL count is printed.
- [ ] One URL of each of the seven kinds is picked from the sitemap by path shape, and each must return 200, have no `noindex` header or robots meta, have exactly one canonical equal to its own URL, have every `application/ld+json` block parse, and have no SEO005-banned key inside any `Quiz`.
- [ ] Any failed check makes the script exit 1; all passing exits 0.
- [ ] Run against `https://studynaksha.com`, all checks pass.
- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass.

## Test plan
- **Unit (`crawlChecks.test.ts`):** mirrored routes equal `src/constants/routes.ts`; `Sitemap:` lines read in any case; locs read and entities decoded; `http`, `www`, foreign host and unparsable locs flagged; `pickSamples` picks one URL per kind and skips app sections, and reports a missing kind as `null`; noindex and none found as whole directives in the header (including bot-scoped, but not `max-image-preview: none`) and in robots metas (attribute order irrelevant, non-robots metas ignored); unparsable locs skipped by `pickSamples`; canonical hrefs read in either quote style and attribute order; `sameUrl` equates a bare origin with its slash form but not `/cat-prep/` with `/cat-prep`, and is false for relative or empty strings; `checkCanonical` fails none, two, another page, and relative or empty hrefs; only `ld+json` scripts extracted; a clean `Quiz` in `@graph` passes, each banned key is flagged at depth (including with an array `@type`), and the same keys outside a `Quiz` are ignored.
- **Live:** `npm run smoke:crawl -- https://studynaksha.com` passes every row.
- **Negative:** `npm run smoke:crawl -- https://www.studynaksha.com` fails: `robots.txt`, `llms.txt` and `sitemap.xml` each show `301 → https://studynaksha.com/…`, the page samples are reported as not checked because the sitemap was unavailable, and the script exits 1.

## Out of scope
- Running it in CI on every deploy (needs the deployed URL from Vercel in a workflow); it is run by hand after a deploy for now.
- Fetching every sitemap URL (`npm run check:content` covers the 404 class from the data side), and RC, DILR and verbal-chapter practice pages.
- Validating JSON-LD against the full schema.org vocabulary; only parsing and the SEO005 `Quiz` rules are checked.
- Rendering with a browser or a bot user agent; the script reads the server HTML as a plain client does.
