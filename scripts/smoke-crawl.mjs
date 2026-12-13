// smoke-crawl.mjs — post-deploy crawl smoke test: robots, llms.txt, sitemap hosts, and indexability and JSON-LD of sample pages
//
// Run after a deploy, against the deployed origin (there is no default):
//   npm run smoke:crawl -- https://studynaksha.com
//
// Prints one row per check and exits 1 if any fails. Uses only Node's built-in fetch.

import {
  LLMS_PATH,
  ROBOTS_PATH,
  SITEMAP_PATH,
  canonicalHrefs,
  checkCanonical,
  headerHasNoindex,
  inspectQuizzes,
  ldJsonBlocks,
  noindexMetas,
  offHostLocs,
  parseRobotsSitemaps,
  parseSitemapLocs,
  pickSamples,
} from "./lib/crawlChecks.mjs";

const USAGE = "Usage: npm run smoke:crawl -- <base-url>   e.g. https://studynaksha.com";
const USER_AGENT = "studynaksha-smoke-crawl";
const HTTP_OK = 200;
const X_ROBOTS_TAG = "x-robots-tag";
const PASS = "PASS";
const FAIL = "FAIL";
const MAX_DETAIL_ITEMS = 5;
const FETCH_TIMEOUT_MS = 30_000;

const arg = process.argv[2];
if (!arg) {
  console.error(USAGE);
  process.exit(1);
}
let base;
try {
  base = new URL(arg);
} catch {
  console.error(`Not a URL: ${arg}\n${USAGE}`);
  process.exit(1);
}
const origin = base.origin;

const results = [];
const record = (target, check, ok, detail = "") => results.push({ target, check, ok, detail });
const brief = (items) =>
  items.slice(0, MAX_DETAIL_ITEMS).join(", ") + (items.length > MAX_DETAIL_ITEMS ? ` … +${items.length - MAX_DETAIL_ITEMS}` : "");

const statusDetail = (res, error) => {
  if (!res) return error;
  const location = res.headers.get("location");
  return location ? `${res.status} → ${location}` : String(res.status);
};

/** Fetches without following redirects: a page a crawler is sent to must answer 200 itself. */
async function get(url) {
  try {
    const res = await fetch(url, {
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    return { res, body: await res.text() };
  } catch (err) {
    return { res: null, body: "", error: err instanceof Error ? err.message : String(err) };
  }
}

async function getOk(path) {
  const url = `${origin}${path}`;
  const { res, body, error } = await get(url);
  const ok = res?.status === HTTP_OK;
  record(path, "HTTP 200", ok, statusDetail(res, error));
  return ok ? { res, body } : null;
}

async function checkRobots() {
  const got = await getOk(ROBOTS_PATH);
  if (!got) return;
  const sitemaps = parseRobotsSitemaps(got.body);
  const expected = `${origin}${SITEMAP_PATH}`;
  record(ROBOTS_PATH, "names sitemap on this host", sitemaps.includes(expected), sitemaps.length ? brief(sitemaps) : "no Sitemap line");
}

async function checkSitemap() {
  const got = await getOk(SITEMAP_PATH);
  if (!got) return null;
  const locs = parseSitemapLocs(got.body);
  record(SITEMAP_PATH, "has URLs", locs.length > 0, `${locs.length} URLs`);
  const off = offHostLocs(locs, base.host);
  record(SITEMAP_PATH, `every loc https://${base.host}`, off.length === 0, off.length ? `${off.length} off-host: ${brief(off)}` : `${locs.length} on host`);
  return locs;
}

async function checkPage(kind, url) {
  const label = `${kind}: ${new URL(url).pathname}`;
  const { res, body, error } = await get(url);
  record(label, "HTTP 200", res?.status === HTTP_OK, statusDetail(res, error));
  if (res?.status !== HTTP_OK) return;

  const header = res.headers.get(X_ROBOTS_TAG);
  record(label, "no X-Robots-Tag noindex", !headerHasNoindex(header), header ?? "absent");

  const metas = noindexMetas(body);
  record(label, "no robots meta noindex", metas.length === 0, metas.length ? brief(metas.map((m) => `${m.name}=${m.content}`)) : "");

  const canonicals = canonicalHrefs(body);
  const canonical = checkCanonical(canonicals, url);
  record(label, "canonical is self", canonical.ok, canonical.problem ?? canonicals[0]);

  const blocks = ldJsonBlocks(body);
  const parseErrors = [];
  const violations = new Set();
  let quizCount = 0;
  blocks.forEach((block, i) => {
    try {
      const inspected = inspectQuizzes(JSON.parse(block));
      quizCount += inspected.quizCount;
      inspected.violations.forEach((v) => violations.add(v));
    } catch (err) {
      parseErrors.push(`block ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
  record(label, "JSON-LD parses", parseErrors.length === 0, parseErrors.length ? brief(parseErrors) : `JSON-LD blocks: ${blocks.length}`);
  record(label, "Quiz has no SEO005-banned keys", violations.size === 0, violations.size ? brief([...violations]) : `Quiz nodes: ${quizCount}`);
}

function printTable() {
  const rows = results.map((r) => [r.ok ? PASS : FAIL, r.target, r.check, r.detail]);
  const header = ["", "Target", "Check", "Detail"];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((row) => row[i].length)));
  const line = (cells) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]))).join("  ");
  console.log(line(header));
  console.log(line(widths.map((w) => "-".repeat(w))));
  rows.forEach((row) => console.log(line(row)));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed against ${origin}`);
  return failed;
}

await checkRobots();
await getOk(LLMS_PATH);
const locs = await checkSitemap();

if (locs === null) record("sample pages", "picked from sitemap", false, "sitemap unavailable");
else {
  for (const { kind, url } of pickSamples(locs)) {
    if (url) await checkPage(kind, url);
    else record(kind, "found in sitemap", false, "no sitemap URL matches this page kind");
  }
}

if (printTable() > 0) process.exitCode = 1;
