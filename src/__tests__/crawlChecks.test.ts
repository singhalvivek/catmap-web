// crawlChecks.test — the smoke-crawl parsers find sitemaps, off-host locs, noindex, canonicals, JSON-LD and banned Quiz keys
import { describe, it, expect } from "vitest";
import {
  DAILY_DOSE_PATH,
  LEARN_INDEX,
  PRACTICE_INDEX,
  PYQ_INDEX,
  PYQ_TOPIC_PRACTICE,
  QUIZ_FORBIDDEN_KEYS,
  SAMPLE_KINDS,
  SYLLABUS_WEIGHTAGE_PATH,
  canonicalHrefs,
  checkCanonical,
  headerHasNoindex,
  metaHasNoindex,
  inspectQuizzes,
  ldJsonBlocks,
  noindexMetas,
  offHostLocs,
  parseRobotsSitemaps,
  parseSitemapLocs,
  pickSamples,
  sameUrl,
} from "../../scripts/lib/crawlChecks.mjs";
import * as routes from "../constants/routes";

const ORIGIN = "https://example.com";
const HOST = "example.com";

describe("route mirrors", () => {
  it("match src/constants/routes.ts", () => {
    expect({ LEARN_INDEX, PRACTICE_INDEX, PYQ_INDEX, PYQ_TOPIC_PRACTICE, DAILY_DOSE_PATH, SYLLABUS_WEIGHTAGE_PATH }).toEqual({
      LEARN_INDEX: routes.LEARN_INDEX,
      PRACTICE_INDEX: routes.PRACTICE_INDEX,
      PYQ_INDEX: routes.PYQ_INDEX,
      PYQ_TOPIC_PRACTICE: routes.PYQ_TOPIC_PRACTICE,
      DAILY_DOSE_PATH: routes.DAILY_DOSE_PATH,
      SYLLABUS_WEIGHTAGE_PATH: routes.SYLLABUS_WEIGHTAGE_PATH,
    });
  });
});

describe("robots and sitemap", () => {
  it("reads Sitemap lines in any case", () => {
    expect(parseRobotsSitemaps(`User-Agent: *\nAllow: /\n\nsitemap: ${ORIGIN}/sitemap.xml\n`)).toEqual([`${ORIGIN}/sitemap.xml`]);
  });

  it("reads every loc and decodes entities", () => {
    const xml = `<urlset><url><loc>${ORIGIN}</loc></url><url><loc> ${ORIGIN}/a?x=1&amp;y=2 </loc></url></urlset>`;
    expect(parseSitemapLocs(xml)).toEqual([ORIGIN, `${ORIGIN}/a?x=1&y=2`]);
  });

  it("flags http, www and foreign hosts", () => {
    const locs = [`${ORIGIN}/ok`, `http://${HOST}/a`, `https://www.${HOST}/b`, "https://other.com/c", "not a url"];
    expect(offHostLocs(locs, HOST)).toEqual(locs.slice(1));
  });
});

describe("pickSamples", () => {
  const locs = [
    ORIGIN,
    `${ORIGIN}${LEARN_INDEX}`,
    `${ORIGIN}${LEARN_INDEX}/how-to-prepare`,
    `${ORIGIN}${PRACTICE_INDEX}`,
    `${ORIGIN}${PYQ_INDEX}`,
    `${ORIGIN}${DAILY_DOSE_PATH}/challenge`,
    `${ORIGIN}${PYQ_INDEX}/paper-1`,
    `${ORIGIN}${LEARN_INDEX}/algebra`,
    `${ORIGIN}${LEARN_INDEX}/algebra/linear`,
    `${ORIGIN}${PRACTICE_INDEX}/quant/arith/averages`,
    `${ORIGIN}${PRACTICE_INDEX}/dilr/sets/1`,
    `${ORIGIN}${SYLLABUS_WEIGHTAGE_PATH}`,
    `${ORIGIN}${PYQ_TOPIC_PRACTICE}`,
  ];

  it("finds one URL per kind by path shape, skipping app sections", () => {
    expect(Object.fromEntries(pickSamples(locs).map((s) => [s.kind, s.url]))).toEqual({
      home: ORIGIN,
      "learn index": `${ORIGIN}${LEARN_INDEX}`,
      topic: `${ORIGIN}${LEARN_INDEX}/algebra`,
      subtopic: `${ORIGIN}${LEARN_INDEX}/algebra/linear`,
      "past paper": `${ORIGIN}${PYQ_INDEX}/paper-1`,
      "practice chapter": `${ORIGIN}${PRACTICE_INDEX}/quant/arith/averages`,
      "pyq by topic": `${ORIGIN}${PYQ_TOPIC_PRACTICE}`,
      "weightage guide": `${ORIGIN}${SYLLABUS_WEIGHTAGE_PATH}`,
    });
  });

  it("skips unparsable locs", () => {
    expect(pickSamples(["not a url", `${ORIGIN}${LEARN_INDEX}`]).find((s) => s.kind === "learn index")?.url).toBe(
      `${ORIGIN}${LEARN_INDEX}`
    );
  });

  it("reports a kind with no match as null", () => {
    const samples = pickSamples(["not a url", ORIGIN]);
    expect(samples).toHaveLength(SAMPLE_KINDS.length);
    expect(samples.filter((s) => s.url === null)).toHaveLength(SAMPLE_KINDS.length - 1);
  });
});

describe("page parsers", () => {
  it("detects noindex in the X-Robots-Tag header", () => {
    expect(headerHasNoindex("noindex, nofollow")).toBe(true);
    expect(headerHasNoindex("NOINDEX")).toBe(true);
    expect(headerHasNoindex(null)).toBe(false);
    expect(headerHasNoindex("max-snippet:-1")).toBe(false);
  });

  it("treats none as noindex, and reads bot-scoped header directives", () => {
    expect(headerHasNoindex("none")).toBe(true);
    expect(headerHasNoindex("googlebot: noindex")).toBe(true);
    expect(headerHasNoindex("googlebot: none, max-snippet: 10")).toBe(true);
    expect(headerHasNoindex("max-image-preview: none")).toBe(false);
    expect(headerHasNoindex("unavailable_after: 25 Jun 2030 15:00:00 PST")).toBe(false);
  });

  it("matches whole meta directives only", () => {
    expect(metaHasNoindex("index, follow")).toBe(false);
    expect(metaHasNoindex("NONE")).toBe(true);
    expect(metaHasNoindex(" nofollow , noindex ")).toBe(true);
    expect(metaHasNoindex("max-image-preview:none")).toBe(false);
    expect(metaHasNoindex(undefined)).toBe(false);
  });

  it("finds robots metas that say noindex, with attributes in any order", () => {
    const html = `<meta content="noindex" name="robots"><meta name="googlebot" content="none"><meta name="bingbot" content="index"><meta name="description" content="noindex">`;
    expect(noindexMetas(html)).toEqual([
      { content: "noindex", name: "robots" },
      { name: "googlebot", content: "none" },
    ]);
  });

  it("reads canonical hrefs in either quote style and attribute order", () => {
    const html = `<link rel="stylesheet" href="/a.css"/><link rel='canonical' href='${ORIGIN}/a'/><link href="${ORIGIN}/b" rel="canonical">`;
    expect(canonicalHrefs(html)).toEqual([`${ORIGIN}/a`, `${ORIGIN}/b`]);
  });

  it("compares URLs safely: bare origin equals origin slash, a trailing path slash does not, junk never matches", () => {
    expect(sameUrl(ORIGIN, `${ORIGIN}/`)).toBe(true);
    expect(sameUrl(`${ORIGIN}${LEARN_INDEX}/`, `${ORIGIN}${LEARN_INDEX}`)).toBe(false);
    expect(sameUrl("", ORIGIN)).toBe(false);
    expect(sameUrl("/relative", ORIGIN)).toBe(false);
  });
});

describe("checkCanonical", () => {
  const page = `${ORIGIN}${LEARN_INDEX}`;

  it("passes exactly one self canonical", () => {
    expect(checkCanonical([page], page)).toEqual({ ok: true, problem: null });
  });

  it("fails none, two, another page, and unparsable hrefs without throwing", () => {
    expect(checkCanonical([], page)).toEqual({ ok: false, problem: "no canonical" });
    expect(checkCanonical([page, page], page).ok).toBe(false);
    expect(checkCanonical([`${page}/`], page)).toEqual({ ok: false, problem: `points elsewhere: ${page}/` });
    expect(checkCanonical([LEARN_INDEX], page)).toEqual({ ok: false, problem: `unparsable canonical: "${LEARN_INDEX}"` });
    expect(checkCanonical([""], page)).toEqual({ ok: false, problem: 'unparsable canonical: ""' });
  });

  it("extracts only ld+json script bodies", () => {
    const html = `<script src="/x.js"></script><script type="application/ld+json">{"a":1}</script><script>var b</script>`;
    expect(ldJsonBlocks(html)).toEqual(['{"a":1}']);
  });
});

describe("inspectQuizzes", () => {
  it("passes a clean Quiz inside a @graph", () => {
    const doc = { "@graph": [{ "@type": "Quiz", name: "Averages", provider: { "@type": "Organization" } }] };
    expect(inspectQuizzes(doc)).toEqual({ quizCount: 1, violations: [] });
  });

  it.each(QUIZ_FORBIDDEN_KEYS)("flags %s anywhere inside a Quiz", (key) => {
    const doc = [{ "@type": ["Quiz", "LearningResource"], about: { nested: { [key]: 1 } } }];
    expect(inspectQuizzes(doc).violations).toEqual([`Quiz.${key}`]);
  });

  it("ignores the same keys outside a Quiz", () => {
    const doc = { "@type": "FAQPage", mainEntity: [{ "@type": "Question", acceptedAnswer: { text: "x" } }] };
    expect(inspectQuizzes(doc)).toEqual({ quizCount: 0, violations: [] });
  });
});
