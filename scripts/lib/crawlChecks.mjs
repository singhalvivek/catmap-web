// crawlChecks — pure parsers and rules for the post-deploy crawl smoke test (robots, sitemap, canonical, noindex, Quiz JSON-LD)
//
// No network here, so the rules can be tested without a deployed site. scripts/smoke-crawl.mjs fetches the pages and
// applies them.

// Must match LEARN_INDEX, PRACTICE_INDEX, PYQ_INDEX, PYQ_TOPIC_PRACTICE, DAILY_DOSE_PATH, SYLLABUS_WEIGHTAGE_PATH in src/constants/routes.ts;
// a .mjs script cannot import the TypeScript constants.
export const LEARN_INDEX = "/cat-prep";
export const PRACTICE_INDEX = `${LEARN_INDEX}/practice`;
export const PYQ_INDEX = `${LEARN_INDEX}/pyq`;
export const PYQ_TOPIC_PRACTICE = `${PRACTICE_INDEX}/pyq-by-topic`;
export const DAILY_DOSE_PATH = `${LEARN_INDEX}/daily-dose`;
export const SYLLABUS_WEIGHTAGE_PATH = `${LEARN_INDEX}/syllabus-weightage`;
const HOW_TO_PREPARE_PATH = `${LEARN_INDEX}/how-to-prepare`;
const QUANT_PRACTICE_PATH = `${PRACTICE_INDEX}/quant`;

export const ROBOTS_PATH = "/robots.txt";
export const LLMS_PATH = "/llms.txt";
export const SITEMAP_PATH = "/sitemap.xml";
export const HOME_PATH = "/";

const REQUIRED_PROTOCOL = "https:";
/** Directives that keep a page out of the index; `none` is shorthand for `noindex, nofollow`. */
const NOINDEX_DIRECTIVES = new Set(["noindex", "none"]);
const DIRECTIVE_SEPARATOR = ",";
// X-Robots-Tag may scope its directives to one bot: "googlebot: noindex". These directives take a value after the
// same colon ("max-image-preview: none"), so their prefix is not a bot name and must not be stripped.
const NAME_COLON_REST = /^([\w-]+):\s*(.*)$/;
const VALUE_DIRECTIVES = new Set(["max-snippet", "max-image-preview", "max-video-preview", "unavailable_after"]);
const ROBOTS_META_NAMES = new Set(["robots", "googlebot", "bingbot"]);
const CANONICAL_REL = "canonical";
const LD_JSON_TYPE = "application/ld+json";
const QUIZ_TYPE = "Quiz";

/** Keys SEO005 keeps off every Quiz: schema.org does not define numberOfQuestions on Quiz, and no Quiz lists answers. */
export const QUIZ_FORBIDDEN_KEYS = [
  "numberOfQuestions",
  "hasPart",
  "acceptedAnswer",
  "suggestedAnswer",
  "answerExplanation",
];

/** First-level /cat-prep/<segment> paths that are app sections, not syllabus topics. */
const NON_TOPIC_PATHS = new Set([PRACTICE_INDEX, PYQ_INDEX, DAILY_DOSE_PATH, HOW_TO_PREPARE_PATH, SYLLABUS_WEIGHTAGE_PATH]);

const segmentsUnder = (path, prefix) =>
  path.startsWith(`${prefix}/`) ? path.slice(prefix.length + 1).split("/").filter(Boolean) : null;

const isSyllabusPath = (path, depth) => {
  const rest = segmentsUnder(path, LEARN_INDEX);
  return rest !== null && rest.length === depth && !NON_TOPIC_PATHS.has(`${LEARN_INDEX}/${rest[0]}`);
};

/** The page kinds sampled, each matched by path shape so no content slug is hardcoded. */
export const SAMPLE_KINDS = [
  { kind: "home", matches: (path) => path === HOME_PATH },
  { kind: "learn index", matches: (path) => path === LEARN_INDEX },
  { kind: "topic", matches: (path) => isSyllabusPath(path, 1) },
  { kind: "subtopic", matches: (path) => isSyllabusPath(path, 2) },
  { kind: "past paper", matches: (path) => segmentsUnder(path, PYQ_INDEX)?.length === 1 },
  { kind: "practice chapter", matches: (path) => segmentsUnder(path, QUANT_PRACTICE_PATH)?.length === 2 },
  { kind: "pyq by topic", matches: (path) => path === PYQ_TOPIC_PRACTICE },
  { kind: "weightage guide", matches: (path) => path === SYLLABUS_WEIGHTAGE_PATH },
];

const decodeEntities = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function parseAttributes(tag) {
  const attrs = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return attrs;
}

const tagsNamed = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => parseAttributes(m[0]));

/** The parsed URL, or null when the string is not an absolute URL. */
export function parseUrl(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Whether two strings are the same absolute URL (`https://host` equals `https://host/`); false if either does not parse. */
export function sameUrl(a, b) {
  const ua = parseUrl(a);
  const ub = parseUrl(b);
  return ua !== null && ub !== null && ua.href === ub.href;
}

/** `Sitemap:` lines in a robots.txt body. */
export function parseRobotsSitemaps(robotsTxt) {
  return [...robotsTxt.matchAll(/^\s*sitemap\s*:\s*(\S+)\s*$/gim)].map((m) => m[1]);
}

/** Every `<loc>` in a sitemap.xml body. */
export function parseSitemapLocs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]));
}

/** Locs that are not https on exactly the expected host (a www or apex mismatch counts). */
export function offHostLocs(locs, host) {
  return locs.filter((loc) => {
    const u = parseUrl(loc);
    return u === null || u.protocol !== REQUIRED_PROTOCOL || u.host !== host;
  });
}

/** The first sitemap URL of each sample kind; a kind with no match maps to null. Unparsable locs are skipped. */
export function pickSamples(locs) {
  const parsed = locs.flatMap((loc) => {
    const u = parseUrl(loc);
    return u ? [{ loc, path: u.pathname.replace(/(.)\/$/, "$1") }] : [];
  });
  return SAMPLE_KINDS.map(({ kind, matches }) => ({
    kind,
    url: parsed.find(({ path }) => matches(path))?.loc ?? null,
  }));
}

const directives = (value) =>
  (value ?? "")
    .toLowerCase()
    .split(DIRECTIVE_SEPARATOR)
    .map((d) => d.trim());

const includesNoindex = (list) => list.some((d) => NOINDEX_DIRECTIVES.has(d));

/** Whether a robots meta `content` value says noindex or none. */
export function metaHasNoindex(content) {
  return includesNoindex(directives(content));
}

const withoutBotPrefix = (directive) => {
  const m = NAME_COLON_REST.exec(directive);
  return m && !VALUE_DIRECTIVES.has(m[1]) ? m[2] : directive;
};

/** Whether an X-Robots-Tag value says noindex or none, for all bots or one named bot. */
export function headerHasNoindex(xRobotsTag) {
  return includesNoindex(directives(xRobotsTag).map(withoutBotPrefix));
}

/** Robots meta tags whose content says noindex or none. */
export function noindexMetas(html) {
  return tagsNamed(html, "meta").filter(
    (a) => ROBOTS_META_NAMES.has((a.name ?? "").toLowerCase()) && metaHasNoindex(a.content)
  );
}

/** Every `<link rel="canonical">` href on the page. */
export function canonicalHrefs(html) {
  return tagsNamed(html, "link")
    .filter((a) => (a.rel ?? "").toLowerCase().split(/\s+/).includes(CANONICAL_REL))
    .map((a) => a.href ?? "");
}

/**
 * Whether the page's canonicals are exactly one href naming the page itself. `problem` says why not; a relative or
 * empty href is reported rather than thrown, so one bad page cannot stop the run.
 */
export function checkCanonical(hrefs, pageUrl) {
  if (hrefs.length === 0) return { ok: false, problem: "no canonical" };
  if (hrefs.length > 1) return { ok: false, problem: `${hrefs.length} canonicals: ${hrefs.join(", ")}` };
  const [href] = hrefs;
  if (parseUrl(href) === null) return { ok: false, problem: `unparsable canonical: ${JSON.stringify(href)}` };
  return sameUrl(href, pageUrl) ? { ok: true, problem: null } : { ok: false, problem: `points elsewhere: ${href}` };
}

/** The raw text of every `<script type="application/ld+json">` block. */
export function ldJsonBlocks(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter((m) => (parseAttributes(m[1]).type ?? "").toLowerCase() === LD_JSON_TYPE)
    .map((m) => m[2]);
}

const hasType = (node, type) => {
  const t = node["@type"];
  return Array.isArray(t) ? t.includes(type) : t === type;
};

function collectNodes(value, out = []) {
  if (Array.isArray(value)) value.forEach((v) => collectNodes(v, out));
  else if (value && typeof value === "object") {
    out.push(value);
    Object.values(value).forEach((v) => collectNodes(v, out));
  }
  return out;
}

/** The Quiz nodes in one parsed JSON-LD document, and the forbidden keys found anywhere inside them as "Quiz.<key>". */
export function inspectQuizzes(doc) {
  const quizzes = collectNodes(doc).filter((n) => hasType(n, QUIZ_TYPE));
  const violations = new Set();
  for (const node of quizzes.flatMap((quiz) => collectNodes(quiz))) {
    for (const key of QUIZ_FORBIDDEN_KEYS) if (key in node) violations.add(`${QUIZ_TYPE}.${key}`);
  }
  return { quizCount: quizzes.length, violations: [...violations] };
}
