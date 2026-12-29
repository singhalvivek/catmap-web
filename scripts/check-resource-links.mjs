// check-resource-links.mjs — checks every lesson link in resources.json still works.
//
// Articles are fetched like a browser would and flagged when they fail, redirect to a
// different page (often a site's home page once the article is gone), come back as a
// "not found" page with status 200, or refuse to be framed: the lesson reader shows
// articles in an iframe, so X-Frame-Options or CSP frame-ancestors leave it blank.
// Videos, and the teacher series in videoSeries.json, are checked through YouTube's
// oEmbed: 404 means removed or private, 401 means embedding is off.
//
//   npm run check:resources            all links
//   npm run check:resources -- --articles
//   npm run check:resources -- --all    also list the links that work
//
// Writes the full report as JSON to the system temp folder (or --out <file>) and exits 1
// when any link is broken.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const resources = JSON.parse(fs.readFileSync(path.join(root, "src/app/cat-prep/resources.json"), "utf8"));
const nodes = JSON.parse(fs.readFileSync(path.join(root, "src/app/cat-prep/data.json"), "utf8"));
const videoSeries = JSON.parse(fs.readFileSync(path.join(root, "src/app/cat-prep/videoSeries.json"), "utf8"));
const nodeTitle = new Map(nodes.map((n) => [n.id, n.title]));
const articlesOnly = process.argv.includes("--articles");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TIMEOUT_MS = 20000;
const SOFT_404 = /\b(404|page not found|not found|doesn.t exist|does not exist|no longer available|page unavailable)\b/i;

function withTimeout() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

function samePage(a, b) {
  const strip = (u) => {
    const url = new URL(u);
    return (url.hostname.replace(/^www\./, "") + url.pathname).replace(/\/+$/, "").toLowerCase();
  };
  try {
    return strip(a) === strip(b);
  } catch {
    return false;
  }
}

async function checkArticle(link) {
  const t = withTimeout();
  try {
    const res = await fetch(link, { redirect: "follow", signal: t.signal, headers: { "User-Agent": UA, Accept: "*/*" } });
    const type = res.headers.get("content-type") ?? "";
    const finalUrl = res.url;
    const xfo = (res.headers.get("x-frame-options") ?? "").toLowerCase();
    const ancestors = (res.headers.get("content-security-policy") ?? "").match(/frame-ancestors([^;]*)/i)?.[1]?.trim() ?? "";
    const frameBlocked = xfo.includes("deny") || xfo.includes("sameorigin") || (ancestors !== "" && !ancestors.includes("*"));
    let title = "";
    let bytes = 0;
    if (type.includes("text/html")) {
      const html = await res.text();
      bytes = html.length;
      title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
    } else {
      const buf = await res.arrayBuffer();
      bytes = buf.byteLength;
    }
    let verdict = "ok";
    let note = "";
    if (res.status >= 400) {
      verdict = res.status === 403 || res.status === 429 ? "check" : "broken";
      note = res.status === 403 ? "blocked automated request; open by hand" : `HTTP ${res.status}`;
    } else if (SOFT_404.test(title)) {
      verdict = "broken";
      note = "page says not found";
    } else if (link.toLowerCase().endsWith(".pdf") && !type.includes("pdf")) {
      verdict = "broken";
      note = `PDF link now serves a web page (${type.split(";")[0] || "unknown type"})`;
    } else if (frameBlocked) {
      verdict = "broken";
      note = `site blocks framing (${xfo ? `X-Frame-Options ${xfo}` : `frame-ancestors ${ancestors}`}); blank in the reader`;
    } else if (!samePage(link, finalUrl)) {
      const home = new URL(finalUrl).pathname.replace(/\/+$/, "") === "";
      verdict = home ? "broken" : "check";
      note = home ? "redirects to the site's home page" : "redirects to a different page";
    }
    return { status: res.status, finalUrl, type: type.split(";")[0], title, bytes, frameBlocked, verdict, note };
  } catch (err) {
    return { status: 0, verdict: "broken", note: err.name === "AbortError" ? "timed out" : String(err.cause?.code ?? err.message) };
  } finally {
    t.done();
  }
}

async function checkVideo(link) {
  const t = withTimeout();
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link)}`, {
      signal: t.signal,
      headers: { "User-Agent": UA },
    });
    if (res.ok) {
      const body = await res.json();
      return { status: res.status, title: body.title ?? "", channel: body.author_name ?? "", verdict: "ok", note: "" };
    }
    if (res.status === 401 || res.status === 403) {
      return { status: res.status, verdict: "check", note: "embedding disabled; plays only on YouTube" };
    }
    return { status: res.status, verdict: "broken", note: res.status === 404 ? "removed or private" : `HTTP ${res.status}` };
  } catch (err) {
    return { status: 0, verdict: "broken", note: err.name === "AbortError" ? "timed out" : String(err.cause?.code ?? err.message) };
  } finally {
    t.done();
  }
}

const jobs = [];
for (const r of resources) {
  const subtopic = nodeTitle.get(r.parent_id) ?? String(r.parent_id);
  if (r.type === "ARTICLE") {
    jobs.push({ id: r.id, subtopic, title: r.title, kind: "article", link: r.link, embeddable: r.embeddable });
  }
  if (articlesOnly) continue;
  if (r.type === "VIDEO") jobs.push({ id: r.id, subtopic, title: r.title, kind: "video", link: r.link });
  if (r.type === "SERIES") {
    for (const item of r.items ?? []) {
      jobs.push({ id: r.id, subtopic, title: `${r.instructor ?? "Series"}: ${item.title}`, kind: "series video", link: item.url });
    }
  }
}

if (!articlesOnly) {
  for (const set of videoSeries.series) {
    for (const item of set.items ?? []) {
      jobs.push({
        id: set.id,
        subtopic: set.name,
        title: `${videoSeries.instructor}: ${item.title}`,
        kind: "series video",
        link: item.url,
        embeddable: item.embeddable,
      });
    }
  }
}

// A link already flagged embeddable: false opens outside the reader, so a refused frame is
// expected there; a flagged link that now frames fine can lose its flag.
function settle(job, check) {
  if (job.embeddable !== false) return check;
  const refused = job.kind === "article" ? check.frameBlocked === true : check.status === 401 || check.status === 403;
  const onlyFraming = job.kind === "article" ? check.note.startsWith("site blocks framing") : refused;
  if (refused && onlyFraming) return { ...check, verdict: "ok", note: "opens outside the reader (flagged)" };
  if (!refused && check.verdict === "ok") {
    return { ...check, verdict: "check", note: "embeds now; the embeddable: false flag can go" };
  }
  return check;
}

const CONCURRENCY = 6;
const results = new Array(jobs.length);
let next = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < jobs.length) {
      const i = next++;
      const job = jobs[i];
      const check = job.kind === "article" ? await checkArticle(job.link) : await checkVideo(job.link);
      results[i] = { ...job, ...settle(job, check) };
    }
  })
);

const order = { broken: 0, check: 1, ok: 2 };
results.sort((a, b) => order[a.verdict] - order[b.verdict] || a.kind.localeCompare(b.kind) || a.id - b.id);
for (const r of results) {
  const mark = r.verdict === "ok" ? "OK    " : r.verdict === "check" ? "CHECK " : "BROKEN";
  if (r.verdict === "ok" && !process.argv.includes("--all")) continue;
  console.log(`${mark} [${r.kind}] #${r.id} ${r.subtopic} | ${r.title}${r.note ? ` | ${r.note}` : ""}\n        ${r.link}`);
}
const count = (v) => results.filter((r) => r.verdict === v).length;
console.log(`\n${results.length} links: ${count("ok")} ok, ${count("check")} to check by hand, ${count("broken")} broken`);
const outArg = process.argv.indexOf("--out");
const outFile = outArg > -1 ? process.argv[outArg + 1] : path.join(os.tmpdir(), "resource-link-report.json");
fs.writeFileSync(outFile, JSON.stringify(results, null, 2));
console.log(`Report: ${outFile}`);
process.exitCode = count("broken") > 0 ? 1 : 0;
