// contentDates — when each group of pages last changed what it says, kept by hand for sitemap lastmod, JSON-LD dates and the "Updated" line
//
// Kept by hand because a Vercel build has no git history to read a file's last commit from, and the
// build time on every URL (what the sitemap used to send) tells a search engine nothing. Bump a group's
// `modified` in the PR that changes its pages' words, questions, solutions or notes, not for styling or
// refactors. `published` is set only where the history shows when the page went live. Dates are
// YYYY-MM-DD and read as IST calendar dates.

export type ContentDates = {
  published?: string;
  modified: string;
};

export const CONTENT_DATES = {
  /** Home copy and FAQs: S001 and U006 (13 Dec). */
  home: { modified: "2026-12-13" },
  /** /cat-prep and its topic and subtopic pages: P019 revision notes (29 Dec), SEO012 headings and descriptions. */
  roadmap: { modified: "2026-12-30" },
  /** Practice index, chapters, DILR sets and RC passages: SEO012 titles (30 Dec), the XAT topic picker (1 Jan). */
  practice: { modified: "2027-01-01" },
  /** Past-paper index, paper pages and PYQs by topic: SEO012 paper and topic pages (30 Dec), XAT papers, topics and mocks (1 Jan). */
  papers: { modified: "2027-01-01" },
  /** How to prepare: went live 21 Jun; last copy change was the SEO009 weightage link. */
  howToPrepare: { published: "2026-06-21", modified: "2026-12-13" },
  /** SEO009 went live 13 Dec; SEO012 retitled it for the coming exam. */
  syllabusWeightage: { published: "2026-12-13", modified: "2026-12-30" },
  /** SEO010 explainers, unchanged since they went live. */
  catNormalisation: { published: "2026-12-29", modified: "2026-12-29" },
  catPercentile: { published: "2026-12-29", modified: "2026-12-29" },
  dailyDose: { modified: "2026-12-29" },
  /** Privacy policy and terms; both carry the same date. */
  legal: { modified: "2026-12-12" },
  about: { published: "2026-12-30", modified: "2026-12-30" },
  /** The HTML sitemap: XAT papers added (1 Jan). */
  sitemapPage: { modified: "2027-01-01" },
} as const satisfies Record<string, ContentDates>;
