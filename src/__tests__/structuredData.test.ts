// structuredData.test — site graph, breadcrumbs, learning resource and quiz builders emit the agreed JSON-LD and never list answers
import { describe, it, expect } from "vitest";
import { GITHUB_URL } from "../constants/contact";
import { SOCIAL_PROFILES } from "../constants/social";
import { EDUCATIONAL_LEVEL } from "../constants/structuredData";
import {
  buildBreadcrumbSchema,
  buildLearningResourceSchema,
  buildQuizSchema,
  buildSiteSchema,
  practiceCrumbs,
  pyqCrumbs,
} from "../lib/structuredData";

const SITE = "https://example.test";
const ORG_ID = `${SITE}/#organization`;

const page = {
  siteUrl: SITE,
  name: "Percentages",
  description: "Practise percentages.",
  url: `${SITE}/cat-prep/arithmetic/percentages`,
  teaches: "Percentages",
};

describe("buildSiteSchema", () => {
  const graph = (buildSiteSchema(SITE, "A site.")["@graph"] as Record<string, unknown>[]);
  const org = graph.find((n) => n["@type"] === "Organization")!;
  const site = graph.find((n) => n["@type"] === "WebSite")!;

  it("has exactly one Organization with an @id, url and the social accounts and repo as sameAs", () => {
    expect(graph.filter((n) => n["@type"] === "Organization")).toHaveLength(1);
    expect(org["@id"]).toBe(ORG_ID);
    expect(org.url).toBe(SITE);
    expect(org.sameAs).toEqual([...SOCIAL_PROFILES.map((profile) => profile.url), GITHUB_URL]);
  });

  it("names the Organization as the WebSite publisher by @id", () => {
    expect(site.publisher).toEqual({ "@id": ORG_ID });
  });
});

describe("buildBreadcrumbSchema", () => {
  const list = buildBreadcrumbSchema(SITE, [
    { name: "CAT Prep", url: `${SITE}/cat-prep` },
    { name: "Arithmetic", url: `${SITE}/cat-prep/arithmetic` },
  ]).itemListElement as { position: number; name: string; item: string }[];

  it("puts Home first and numbers the trail consecutively", () => {
    expect(list.map((i) => i.name)).toEqual(["Home", "CAT Prep", "Arithmetic"]);
    expect(list.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(list[0].item).toBe(SITE);
  });
});

describe("crumb trails", () => {
  // Every crumb must be a page that exists: practice has no per-subject or per-topic page,
  // so its trail runs through the practice index only.
  it("runs practice pages through the practice index and nothing deeper", () => {
    expect(practiceCrumbs(SITE)).toEqual([
      { name: "CAT Prep", url: `${SITE}/cat-prep` },
      { name: "Practice", url: `${SITE}/cat-prep/practice` },
    ]);
  });

  it("runs past papers through the past-papers index", () => {
    expect(pyqCrumbs(SITE).map((c) => c.url)).toEqual([`${SITE}/cat-prep`, `${SITE}/cat-prep/pyq`]);
  });
});

describe("buildLearningResourceSchema", () => {
  const schema = buildLearningResourceSchema(page);

  it("carries the audience level, what it teaches and that it is free", () => {
    expect(schema.educationalLevel).toBe(EDUCATIONAL_LEVEL);
    expect(schema.teaches).toBe("Percentages");
    expect(schema.isAccessibleForFree).toBe(true);
  });

  it("refers to the Organization by @id, with its name and url so the page stands alone", () => {
    expect(schema.provider).toEqual({
      "@type": "Organization",
      "@id": ORG_ID,
      name: "StudyNaksha",
      url: SITE,
    });
  });
});

describe("buildQuizSchema", () => {
  const schema = buildQuizSchema({ ...page, teaches: ["VARC", "QA"] });
  const serialised = JSON.stringify(schema);

  it("states the level, subject and provider", () => {
    expect(schema["@type"]).toBe("Quiz");
    expect(schema.educationalLevel).toBe(EDUCATIONAL_LEVEL);
    expect(schema.teaches).toEqual(["VARC", "QA"]);
    expect(schema.provider).toMatchObject({ "@id": ORG_ID });
  });

  it.each(["hasPart", "acceptedAnswer", "suggestedAnswer", "answerExplanation"])(
    "never lists questions or answers (%s)",
    (key) => {
      expect(serialised).not.toContain(`"${key}"`);
    }
  );
});
