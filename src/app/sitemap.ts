// sitemap — Next.js sitemap.xml route; lists all public pages with change frequency and the hand-kept date their content last changed
import type { MetadataRoute } from "next";
import { ENV } from "@/config/env";
import { getDb } from "@/lib/mongodb";
import data from "@/app/cat-prep/data.json";
import type { Node } from "@/app/cat-prep/models/node";
import { toSlug } from "@/app/cat-prep/lib/nodeMetadata";
import { PRACTICE_SUBJECTS, RC_CHAPTER_SLUG } from "@/constants/practiceChapters";
import { ALL_PYQ_PAPERS, PYQ_SECTION_PAGES, hasSectionPages, pyqSectionsOf } from "@/constants/pyqPapers";
import { CONTENT_DATES } from "@/constants/contentDates";
import { ALL_PYQ_TOPICS } from "@/constants/pyqTopics";
import {
  ABOUT_PATH,
  CAT_NORMALISATION_PATH,
  CAT_PERCENTILE_PATH,
  PRIVACY_PATH,
  PYQ_TOPIC_PRACTICE,
  XAT_PYQ_INDEX,
  XAT_PYQ_TOPIC_PRACTICE,
  SYLLABUS_WEIGHTAGE_PATH,
  TERMS_PATH,
  pyqPaperPath,
  pyqSectionPath,
  pyqTopicPagePath,
} from "@/constants/routes";
import { fetchDilrSetNumbersByChapter } from "@/lib/practiceQueries";
import { fetchPyqTopicPaperCounts } from "@/lib/pyqQueries";
import { pyqTopicHasQuestions } from "@/lib/pyqTopicQuery";

const allNodes = data as Node[];

// Mongo stores the chapter's display name; the URL uses the constants slug. Match on the
// name only — the same lookup the route performs. An earlier version fell back to
// comparing slugs, which inverted the intent: on a rename it found the sets under the new
// Mongo name and emitted URLs the route still resolves through the *constants* name, so
// every one of them 404'd. Dropping the entries is the safe direction, and
// `npm run check:content` reports the drift rather than letting it pass silently.
function dilrSetNumbersFor(setsByChapter: Map<string, number[]>, chapterName: string): number[] {
  return setsByChapter.get(chapterName) ?? [];
}

// lastModified comes from CONTENT_DATES, per page group. It used to be the build time on every
// URL, which changes on each deploy whatever the page says, so search engines learn to ignore it.
const ROADMAP_UPDATED = CONTENT_DATES.roadmap.modified;
const PRACTICE_UPDATED = CONTENT_DATES.practice.modified;
const PAPERS_UPDATED = CONTENT_DATES.papers.modified;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb();
  const [rcCount, dilrSetsByChapter, pyqTopicCounts] = await Promise.all([
    db.collection("percentyl_rcs").countDocuments(),
    fetchDilrSetNumbersByChapter(),
    fetchPyqTopicPaperCounts(),
  ]);

  const topicEntries: MetadataRoute.Sitemap = allNodes
    .filter((n) => n.type === "TOPIC")
    .map((n) => ({
      url: `${ENV.SITE_URL}/cat-prep/${toSlug(n.title)}`,
      lastModified: ROADMAP_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  const subtopicEntries: MetadataRoute.Sitemap = allNodes
    .filter((n) => n.type === "SUBTOPIC")
    .flatMap((n) => {
      const parent = allNodes.find((p) => p.id === n.parent_id);
      if (!parent) return [];
      return [
        {
          url: `${ENV.SITE_URL}/cat-prep/${toSlug(parent.title)}/${toSlug(n.title)}`,
          lastModified: ROADMAP_UPDATED,
          changeFrequency: "monthly" as const,
          priority: 0.6,
        },
      ];
    });

  const quantSubject = PRACTICE_SUBJECTS.find((s) => s.section === "Quant");
  const quantEntries: MetadataRoute.Sitemap = quantSubject
    ? quantSubject.topics.flatMap((topic) =>
        topic.chapters.map((chapter) => ({
          url: `${ENV.SITE_URL}/cat-prep/practice/quant/${topic.slug}/${chapter.slug}`,
          lastModified: PRACTICE_UPDATED,
          changeFrequency: "monthly" as const,
          priority: 0.6,
        }))
      )
    : [];

  // Every set that exists, not one per chapter. The chapter name in Mongo is resolved
  // back to its constants slug, so a chapter without a constants entry is skipped
  // rather than becoming a sitemap URL that 404s.
  const dilrSubject = PRACTICE_SUBJECTS.find((s) => s.section === "DILR");
  const dilrEntries: MetadataRoute.Sitemap = dilrSubject
    ? dilrSubject.topics
        .flatMap((t) => t.chapters)
        .flatMap((chapter) => {
          const setNumbers = dilrSetNumbersFor(dilrSetsByChapter, chapter.name);
          return setNumbers.map((setNumber) => ({
            url: `${ENV.SITE_URL}/cat-prep/practice/dilr/${chapter.slug}/${setNumber}`,
            lastModified: PRACTICE_UPDATED,
            changeFrequency: "monthly" as const,
            priority: 0.5,
          }));
        })
    : [];

  // Para Jumbles, Para Summary and Odd One Out. Reading Comprehension is excluded — its
  // questions live in another collection and it has its own per-passage route below.
  const varcSubject = PRACTICE_SUBJECTS.find((s) => s.section === "VARC");
  const varcEntries: MetadataRoute.Sitemap = (varcSubject?.topics.flatMap((t) => t.chapters) ?? [])
    .filter((chapter) => chapter.slug !== RC_CHAPTER_SLUG)
    .map((chapter) => ({
      url: `${ENV.SITE_URL}/cat-prep/practice/varc/${chapter.slug}`,
      lastModified: PRACTICE_UPDATED,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

  const rcEntries: MetadataRoute.Sitemap = Array.from({ length: rcCount }, (_, i) => ({
    url: `${ENV.SITE_URL}/cat-prep/practice/varc/reading-comprehensions/${i + 1}`,
    lastModified: PRACTICE_UPDATED,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const pyqEntries: MetadataRoute.Sitemap = ALL_PYQ_PAPERS.map((p) => ({
    url: `${ENV.SITE_URL}${pyqPaperPath(p.slug)}`,
    lastModified: PAPERS_UPDATED,
    changeFrequency: "yearly" as const,
    priority: 0.8,
  }));

  // The print view is left out: it is noindex, a copy of the paper page laid out for paper.
  const pyqSectionEntries: MetadataRoute.Sitemap = ALL_PYQ_PAPERS.filter(hasSectionPages).flatMap((p) =>
    pyqSectionsOf(p).map((section) => ({
      url: `${ENV.SITE_URL}${pyqSectionPath(p.slug, PYQ_SECTION_PAGES[section].slug)}`,
      lastModified: PAPERS_UPDATED,
      changeFrequency: "yearly" as const,
      priority: 0.7,
    }))
  );

  // CAT and XAT topics, first pages only: the numbered pages are linked from them. A topic
  // with no question has no page (it 404s), so it is left out.
  const pyqTopicEntries: MetadataRoute.Sitemap = ALL_PYQ_TOPICS.filter((t) =>
    pyqTopicHasQuestions(pyqTopicCounts, t.slug)
  ).map((t) => ({
    url: `${ENV.SITE_URL}${pyqTopicPagePath(t.slug)}`,
    lastModified: PAPERS_UPDATED,
    changeFrequency: "yearly" as const,
    priority: 0.7,
  }));

  return [
    { url: ENV.SITE_URL, lastModified: CONTENT_DATES.home.modified, changeFrequency: "weekly", priority: 1 },
    { url: `${ENV.SITE_URL}/cat-prep`, lastModified: ROADMAP_UPDATED, changeFrequency: "weekly", priority: 0.9 },
    { url: `${ENV.SITE_URL}/cat-prep/how-to-prepare`, lastModified: CONTENT_DATES.howToPrepare.modified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${ENV.SITE_URL}${SYLLABUS_WEIGHTAGE_PATH}`, lastModified: CONTENT_DATES.syllabusWeightage.modified, changeFrequency: "yearly", priority: 0.8 },
    { url: `${ENV.SITE_URL}${CAT_NORMALISATION_PATH}`, lastModified: CONTENT_DATES.catNormalisation.modified, changeFrequency: "yearly", priority: 0.7 },
    { url: `${ENV.SITE_URL}${CAT_PERCENTILE_PATH}`, lastModified: CONTENT_DATES.catPercentile.modified, changeFrequency: "yearly", priority: 0.7 },
    { url: `${ENV.SITE_URL}/cat-prep/practice`, lastModified: PRACTICE_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${ENV.SITE_URL}${PYQ_TOPIC_PRACTICE}`, lastModified: PAPERS_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${ENV.SITE_URL}${XAT_PYQ_TOPIC_PRACTICE}`, lastModified: PAPERS_UPDATED, changeFrequency: "monthly", priority: 0.7 },
    { url: `${ENV.SITE_URL}/cat-prep/pyq`, lastModified: PAPERS_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${ENV.SITE_URL}${XAT_PYQ_INDEX}`, lastModified: PAPERS_UPDATED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${ENV.SITE_URL}/cat-prep/daily-dose`, lastModified: CONTENT_DATES.dailyDose.modified, changeFrequency: "daily", priority: 0.8 },
    // The daily challenge is left out: it renders in the browser, so a crawler gets only "Loading…"
    // (SEO011). Daily Dose above links to it.
    { url: `${ENV.SITE_URL}/sitemap-page`, lastModified: CONTENT_DATES.sitemapPage.modified, changeFrequency: "monthly", priority: 0.3 },
    { url: `${ENV.SITE_URL}${ABOUT_PATH}`, lastModified: CONTENT_DATES.about.modified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${ENV.SITE_URL}${PRIVACY_PATH}`, lastModified: CONTENT_DATES.legal.modified, changeFrequency: "yearly", priority: 0.2 },
    { url: `${ENV.SITE_URL}${TERMS_PATH}`, lastModified: CONTENT_DATES.legal.modified, changeFrequency: "yearly", priority: 0.2 },
    ...pyqEntries,
    ...pyqSectionEntries,
    ...pyqTopicEntries,
    ...topicEntries,
    ...subtopicEntries,
    ...quantEntries,
    ...dilrEntries,
    ...varcEntries,
    ...rcEntries,
  ];
}
