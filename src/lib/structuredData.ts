// structuredData — pure schema.org JSON-LD builders (site graph, breadcrumbs, learning resource, quiz, about page) shared by every page
import { GITHUB_URL } from "@/constants/contact";
import type { ContentDates } from "@/constants/contentDates";
import { SOCIAL_PROFILES } from "@/constants/social";
import type { PyqExam } from "@/app/cat-prep/models/pyq";
import { ABOUT_PATH, LEARN_INDEX, PRACTICE_INDEX, PYQ_HUB_PATH, PYQ_TOPIC_PICKER_PATH } from "@/constants/routes";
import {
  AUTHOR_ID_FRAGMENT,
  AUTHOR_NAME,
  CAT_PREP_CRUMB_NAME,
  EDUCATIONAL_LEVEL,
  EXAM_NAME,
  HOME_CRUMB_NAME,
  ORGANIZATION_ID_FRAGMENT,
  ORGANIZATION_NAME,
  PRACTICE_CRUMB_NAME,
  PYQ_HUB_CRUMB_NAME,
  PYQ_TOPIC_PICKER_CRUMB_NAME,
  SCHEMA_CONTEXT,
  SCHEMA_LANGUAGE,
  WEBSITE_ID_FRAGMENT,
} from "@/constants/structuredData";

// siteUrl is a parameter, not read from ENV here: ENV throws at import when a variable is
// missing, which would stop the unit tests importing this module.

export type JsonLdNode = Record<string, unknown>;

export type Crumb = { name: string; url: string };

type PageSchemaInput = {
  siteUrl: string;
  name: string;
  description: string;
  url: string;
  teaches: string | string[];
  /** The page group's dates from CONTENT_DATES, the same ones its "Updated" line shows. */
  dates: ContentDates;
};

function organizationId(siteUrl: string): string {
  return `${siteUrl}/#${ORGANIZATION_ID_FRAGMENT}`;
}

// A page refers to the site-wide organization by @id. The name and url stay beside it because
// a reference to a node defined in another <script> block is not guaranteed to resolve, and a
// page read on its own should still name a complete provider.
function organizationRef(siteUrl: string): JsonLdNode {
  return {
    "@type": "Organization",
    "@id": organizationId(siteUrl),
    name: ORGANIZATION_NAME,
    url: siteUrl,
  };
}

function organizationNode(siteUrl: string): JsonLdNode {
  return {
    "@type": "Organization",
    "@id": organizationId(siteUrl),
    name: ORGANIZATION_NAME,
    url: siteUrl,
    sameAs: [...SOCIAL_PROFILES.map((profile) => profile.url), GITHUB_URL],
  };
}

// Complete wherever it appears, for the same reason as organizationRef: the about page that
// defines the Person is a different document from the pages that name it as author.
function authorNode(siteUrl: string): JsonLdNode {
  const aboutUrl = `${siteUrl}${ABOUT_PATH}`;
  return {
    "@type": "Person",
    "@id": `${aboutUrl}#${AUTHOR_ID_FRAGMENT}`,
    name: AUTHOR_NAME,
    url: aboutUrl,
  };
}

/** Who wrote and who publishes a page, and when: shared by every page-level builder. */
function credits(siteUrl: string, dates: ContentDates): JsonLdNode {
  return {
    author: authorNode(siteUrl),
    publisher: organizationRef(siteUrl),
    ...(dates.published ? { datePublished: dates.published } : {}),
    dateModified: dates.modified,
  };
}

export function buildSiteSchema(siteUrl: string, description: string): JsonLdNode {
  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      organizationNode(siteUrl),
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#${WEBSITE_ID_FRAGMENT}`,
        name: ORGANIZATION_NAME,
        url: siteUrl,
        description,
        inLanguage: SCHEMA_LANGUAGE,
        publisher: { "@id": organizationId(siteUrl) },
      },
    ],
  };
}

/** The crumb every syllabus, practice and past-paper page starts with, after Home. */
export function catPrepCrumbs(siteUrl: string): Crumb[] {
  return [{ name: CAT_PREP_CRUMB_NAME, url: `${siteUrl}${LEARN_INDEX}` }];
}

// Practice pages crumb only through the practice index. The per-subject and per-topic
// practice URLs have no page of their own, so a crumb to one would be a link to a 404.
export function practiceCrumbs(siteUrl: string): Crumb[] {
  return [...catPrepCrumbs(siteUrl), { name: PRACTICE_CRUMB_NAME, url: `${siteUrl}${PRACTICE_INDEX}` }];
}

/** A past paper sits under its exam's past-papers index. */
export function pyqCrumbs(siteUrl: string, exam: PyqExam): Crumb[] {
  return [...catPrepCrumbs(siteUrl), { name: PYQ_HUB_CRUMB_NAME[exam], url: `${siteUrl}${PYQ_HUB_PATH[exam]}` }];
}

/** A past-paper topic page sits under its exam's topic picker: CAT's under practice, XAT's under the XAT papers. */
export function pyqTopicCrumbs(siteUrl: string, exam: PyqExam): Crumb[] {
  return [
    ...(exam === "CAT" ? practiceCrumbs(siteUrl) : pyqCrumbs(siteUrl, exam)),
    { name: PYQ_TOPIC_PICKER_CRUMB_NAME[exam], url: `${siteUrl}${PYQ_TOPIC_PICKER_PATH[exam]}` },
  ];
}

/** Home is always first, so callers list only the crumbs below it. */
export function buildBreadcrumbSchema(siteUrl: string, crumbs: Crumb[]): JsonLdNode {
  const trail: Crumb[] = [{ name: HOME_CRUMB_NAME, url: siteUrl }, ...crumbs];
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

export function buildLearningResourceSchema(input: PageSchemaInput): JsonLdNode {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "LearningResource",
    name: input.name,
    description: input.description,
    url: input.url,
    educationalLevel: EDUCATIONAL_LEVEL,
    teaches: input.teaches,
    isAccessibleForFree: true,
    inLanguage: SCHEMA_LANGUAGE,
    provider: organizationRef(input.siteUrl),
    ...credits(input.siteUrl, input.dates),
  };
}

/**
 * One quiz per past paper or practice chapter. It never lists questions or answers: they stay
 * in the page (past papers) or behind the solution API (practice). It carries no question
 * count either: schema.org has no such property on Quiz, and the validator rejects one.
 */
export function buildQuizSchema(input: PageSchemaInput & { examName?: string }): JsonLdNode {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Quiz",
    name: input.name,
    description: input.description,
    url: input.url,
    about: { "@type": "Thing", name: input.examName ?? EXAM_NAME },
    educationalLevel: EDUCATIONAL_LEVEL,
    teaches: input.teaches,
    inLanguage: SCHEMA_LANGUAGE,
    isAccessibleForFree: true,
    provider: organizationRef(input.siteUrl),
    ...credits(input.siteUrl, input.dates),
  };
}

/** The about page: the page itself, the person it is about, and the organization they run the site as. */
export function buildAboutPageSchema(input: {
  siteUrl: string;
  name: string;
  description: string;
  dates: ContentDates;
}): JsonLdNode {
  const author = authorNode(input.siteUrl);
  const aboutUrl = `${input.siteUrl}${ABOUT_PATH}`;
  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": aboutUrl,
        url: aboutUrl,
        name: input.name,
        description: input.description,
        inLanguage: SCHEMA_LANGUAGE,
        about: { "@id": organizationId(input.siteUrl) },
        mainEntity: { "@id": author["@id"] },
        ...credits(input.siteUrl, input.dates),
      },
      author,
      organizationNode(input.siteUrl),
    ],
  };
}
