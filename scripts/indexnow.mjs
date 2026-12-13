// indexnow.mjs — submits every sitemap URL of a deployed site to IndexNow (Bing, Yandex, Seznam and others)
//
// Usage:  npm run indexnow -- https://studynaksha.com             (after a production deploy)
//         npm run indexnow -- https://studynaksha.com --dry-run   (print what would be sent; no POST)
//
// The key comes from the single key file in public/ (see scripts/lib/indexNowKey.mjs). Before posting,
// the script fetches that file from the live site: IndexNow rejects a submission whose key file it cannot
// read, and repeated bad submissions risk the host being throttled.

import path from "node:path";
import { KEY_FILE_EXTENSION, readKey } from "./lib/indexNowKey.mjs";

const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_URLS_PER_POST = 10_000;
const SITEMAP_PATH = "/sitemap.xml";
const DRY_RUN_FLAG = "--dry-run";
const SAMPLE_SIZE = 5;
const FETCH_TIMEOUT_MS = 30_000;

const RESPONSE_MEANING = {
  200: "OK: URLs received",
  202: "Accepted: received, key validation pending",
  400: "Bad request: invalid format",
  403: "Forbidden: key not valid (key file missing, or key not in it)",
  422: "Unprocessable: URLs do not belong to the host, or the key does not match the schema",
  429: "Too many requests: rate limited as potential spam",
};
const SUCCESS = new Set([200, 202]);

const XML_ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
const decodeXml = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (m) => XML_ENTITIES[m]);

function parseArgs(args) {
  const usage = `usage: npm run indexnow -- <site base URL> [${DRY_RUN_FLAG}]`;
  const flags = args.filter((a) => a.startsWith("--"));
  // A mistyped --dry-run must not fall through to a real submission.
  const unknown = flags.filter((f) => f !== DRY_RUN_FLAG);
  if (unknown.length > 0) throw new Error(`unknown option ${unknown.join(", ")}\n${usage}`);
  const dryRun = flags.includes(DRY_RUN_FLAG);
  const positional = args.filter((a) => !a.startsWith("--"));
  if (positional.length !== 1) throw new Error(usage);
  const base = new URL(positional[0]);
  if (base.protocol !== "https:" && base.protocol !== "http:") throw new Error(`not a web URL: ${positional[0]}`);
  return { origin: base.origin, host: base.host, dryRun };
}

async function fetchSitemapUrls(origin) {
  const res = await fetch(`${origin}${SITEMAP_PATH}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${origin}${SITEMAP_PATH} returned ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decodeXml(m[1]));
}

/** Why the live key file fails IndexNow's check, or null when it passes. Redirects are not followed. */
async function liveKeyProblem(keyLocation, key) {
  const res = await fetch(keyLocation, { redirect: "manual", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (res.status !== 200) return `returned ${res.status}`;
  const body = (await res.text()).trim();
  return body === key ? null : "is served but does not contain the key";
}

function chunk(list, size) {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

async function submit(payload) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  return res.status;
}

async function main() {
  const { origin, host, dryRun } = parseArgs(process.argv.slice(2));
  const key = readKey(path.join(process.cwd(), "public"));
  const keyLocation = `${origin}/${key}${KEY_FILE_EXTENSION}`;

  const urls = await fetchSitemapUrls(origin);
  if (urls.length === 0) throw new Error(`no <loc> entries in ${origin}${SITEMAP_PATH}`);
  const offHost = urls.filter((u) => new URL(u).host !== host);
  if (offHost.length > 0) {
    throw new Error(`${offHost.length} sitemap URLs are not on ${host} (IndexNow would answer 422), e.g. ${offHost[0]}`);
  }
  const batches = chunk(urls, MAX_URLS_PER_POST);

  console.log(`host:        ${host}`);
  console.log(`keyLocation: ${keyLocation}`);
  console.log(`endpoint:    ${ENDPOINT}`);
  console.log(`URLs:        ${urls.length} from ${origin}${SITEMAP_PATH}, in ${batches.length} POST(s)`);
  console.log(`sample:      ${urls.slice(0, SAMPLE_SIZE).join("\n             ")}`);

  const problem = await liveKeyProblem(keyLocation, key);
  console.log(`key check:   ${problem ? `FAIL: ${keyLocation} ${problem}` : "OK, live key file matches"}`);

  if (dryRun) {
    console.log(`\nDry run: nothing posted.${problem ? " A real run would abort at the key check." : ""}`);
    if (problem) process.exitCode = 1;
    return;
  }
  if (problem) throw new Error("aborting: deploy the key file before submitting");

  for (const [i, urlList] of batches.entries()) {
    const status = await submit({ host, key, keyLocation, urlList });
    console.log(`POST ${i + 1}/${batches.length} (${urlList.length} URLs): ${status} ${RESPONSE_MEANING[status] ?? ""}`);
    if (!SUCCESS.has(status)) {
      process.exitCode = 1;
      return;
    }
  }
}

main().catch((err) => {
  // Node's fetch reports only "fetch failed"; the DNS, TLS or timeout reason is on `cause`.
  const cause = err.cause?.message ? ` (${err.cause.message})` : "";
  console.error(`indexnow: ${err.message}${cause}`);
  process.exitCode = 1;
});
