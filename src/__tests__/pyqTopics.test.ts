// pyqTopics.test — the CAT and XAT PYQ topic catalogs, their topic pages and the pure helpers that turn a selection into queries and pages
import { describe, it, expect } from "vitest";
import {
  ALL_PYQ_TOPICS,
  PYQ_TOPICS,
  PYQ_TOPIC_EXAM_SECTIONS,
  PYQ_TOPIC_EXAM_YEARS,
  PYQ_TOPIC_PRACTICE_CHAPTER,
  PYQ_TOPIC_SECTIONS,
  PYQ_TOPIC_YEARS,
  XAT_TOPICS,
  getPyqTopic,
  pyqTopicChildren,
  pyqTopicLabel,
  pyqTopicPageName,
  pyqTopicParent,
  pyqTopicYearRange,
} from "../constants/pyqTopics";
import { PYQ_LATEST_YEAR, PYQ_PAPERS, PYQ_YEARS_COVERED, XAT_PAPERS } from "../constants/pyqPapers";
import { PRACTICE_SUBJECTS } from "../constants/practiceChapters";
import { PYQ_TOPIC_PRACTICE, pyqTopicPagePath } from "../constants/routes";
import { NODE_WEIGHTAGE, PYQ_TOPIC_NODE, SECTION_QUESTIONS, WEIGHTAGE_YEARS } from "../constants/topicWeightage";
import { syllabusNodeHref } from "../app/cat-prep/lib/nodeMetadata";
import {
  buildPyqTopicFilter,
  countsByYear,
  listYears,
  paginatePyqTopicPapers,
  parsePageIndex,
  parsePyqTopicSelection,
  parseTopicPageNumber,
  PYQ_TOPIC_PAGE_QUESTIONS,
  pyqTopicPagePapers,
  pyqTopicSpan,
  pyqTopicYearPapers,
  sumPaperSizes,
  pyqTopicGroups,
  pyqTopicExamHref,
  pyqTopicHref,
  pyqSectionWeightage,
  pyqTopicYearTable,
  pyqWeightageSections,
  formatShare,
  questionCountLabel,
  topicCountForYears,
  topicPaperSizes,
  type PyqTopicPaperSize,
} from "../lib/pyqTopicQuery";

const S1_2024 = "cat-2024-slot-1-question-paper-solved";
const S2_2024 = "cat-2024-slot-2-question-paper-solved";
const S1_2023 = "cat-2023-slot-1-question-paper-solved";
const XAT_2024 = "xat-2024-question-paper-solved";
const XAT_2023 = "xat-2023-question-paper-solved";

function paper(slug: string, size: number): PyqTopicPaperSize {
  return { paperSlug: slug, size };
}

function topic(slug: string) {
  const found = getPyqTopic(slug);
  if (!found) throw new Error(`no topic ${slug}`);
  return found;
}

describe("PYQ_TOPICS", () => {
  it("gives every topic of either exam a unique slug", () => {
    const slugs = ALL_PYQ_TOPICS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("gives every topic at least one tag and a section its own exam lists", () => {
    for (const t of ALL_PYQ_TOPICS) {
      const sections = PYQ_TOPIC_EXAM_SECTIONS[t.exam].map((s) => s.section);
      expect(t.tags.length).toBeGreaterThan(0);
      expect(sections).toContain(t.section);
    }
  });

  it("keeps CAT's list to CAT topics", () => {
    expect(PYQ_TOPICS.every((t) => t.exam === "CAT")).toBe(true);
    expect(PYQ_TOPIC_EXAM_SECTIONS.CAT).toBe(PYQ_TOPIC_SECTIONS);
  });

  it("never excludes a tag it also requires", () => {
    for (const t of ALL_PYQ_TOPICS) {
      for (const excluded of t.excludeTags ?? []) expect(t.tags).not.toContain(excluded);
    }
  });
});

describe("XAT_TOPICS", () => {
  it("has the fourteen XAT topics, each tagged with its own slug", () => {
    expect(XAT_TOPICS).toHaveLength(14);
    for (const t of XAT_TOPICS) {
      expect(t.exam).toBe("XAT");
      expect(t.slug.startsWith("xat-")).toBe(true);
      expect(t.tags).toEqual([t.slug]);
      expect(t.umbrella).toBeUndefined();
    }
  });

  it("splits them six, two and six over VALR, DM and QADI", () => {
    const count = (section: string) => XAT_TOPICS.filter((t) => t.section === section).length;
    expect([count("VALR"), count("DM"), count("QADI")]).toEqual([6, 2, 6]);
  });

  it("offers every XAT year, newest first", () => {
    expect(PYQ_TOPIC_EXAM_YEARS.XAT).toEqual(XAT_PAPERS.map((p) => p.examYear));
    expect(pyqTopicYearRange("XAT")).toBe("2017–2026");
  });

  it("puts the exam in front of an XAT topic's label only", () => {
    expect(pyqTopicLabel(topic("xat-dm-situational"))).toBe("XAT Situational Decision Making");
    expect(pyqTopicLabel(topic("arithmetic"))).toBe("Arithmetic");
  });

  it("gives an XAT topic neither parent nor children", () => {
    expect(pyqTopicChildren(topic("xat-arithmetic"))).toEqual([]);
    expect(pyqTopicParent(topic("xat-arithmetic"))).toBeUndefined();
  });
});

describe("PYQ_TOPIC_YEARS", () => {
  it("offers only years that have a paper, newest first, within the last ten", () => {
    expect(PYQ_TOPIC_YEARS[0]).toBe(PYQ_LATEST_YEAR);
    expect([...PYQ_TOPIC_YEARS].sort((a, b) => b - a)).toEqual(PYQ_TOPIC_YEARS);
    for (const y of PYQ_TOPIC_YEARS) {
      expect(PYQ_YEARS_COVERED).toContain(y);
      expect(y).toBeGreaterThan(PYQ_LATEST_YEAR - 10);
    }
  });
});

describe("parsePyqTopicSelection", () => {
  it("reads a topic and its years, newest first", () => {
    const { topic: t, years } = parsePyqTopicSelection({
      topic: "arithmetic",
      year: ["2020", "2023", "2022"],
    });
    expect(t?.slug).toBe("arithmetic");
    expect(years).toEqual([2023, 2022, 2020]);
  });

  it("accepts a single year as a plain string", () => {
    expect(parsePyqTopicSelection({ topic: "para-summary", year: "2024" }).years).toEqual([2024]);
  });

  it("drops an unknown topic", () => {
    expect(parsePyqTopicSelection({ topic: "nope", year: "2024" }).topic).toBeNull();
  });

  it("drops years that are not on offer, malformed or repeated", () => {
    const { years } = parsePyqTopicSelection({
      topic: "arithmetic",
      year: ["1990", "abc", "", "2023", "2023", String(PYQ_LATEST_YEAR + 1)],
    });
    expect(years).toEqual([2023]);
  });

  it("takes the first topic when the URL repeats it", () => {
    expect(parsePyqTopicSelection({ topic: ["algebra", "geometry"] }).topic?.slug).toBe("algebra");
  });

  it("returns an empty CAT selection for no params", () => {
    expect(parsePyqTopicSelection({})).toEqual({ exam: "CAT", topic: null, years: [] });
  });

  it("takes the exam from an XAT topic, whatever the URL says", () => {
    const { exam, topic: t, years } = parsePyqTopicSelection({ exam: "cat", topic: "xat-algebra", year: ["2019", "2024"] });
    expect(exam).toBe("XAT");
    expect(t?.slug).toBe("xat-algebra");
    expect(years).toEqual([2024, 2019]);
  });

  it("opens on the exam the URL asks for when no topic is picked", () => {
    expect(parsePyqTopicSelection({ exam: "xat" }).exam).toBe("XAT");
    expect(parsePyqTopicSelection({ exam: "gmat" }).exam).toBe("CAT");
  });
});

describe("countsByYear", () => {
  it("sums each topic's paper counts into its years", () => {
    expect(countsByYear({ arithmetic: { [S1_2024]: 8, [S2_2024]: 9, [S1_2023]: 7 } })).toEqual({
      arithmetic: { 2024: 17, 2023: 7 },
    });
  });

  it("ignores a paper it has no entry for", () => {
    expect(countsByYear({ arithmetic: { "cat-2030-slot-9": 5 } })).toEqual({ arithmetic: {} });
  });

  it("sums an XAT topic's papers into their years", () => {
    expect(countsByYear({ "xat-algebra": { [XAT_2024]: 4, [XAT_2023]: 3 } })).toEqual({
      "xat-algebra": { 2024: 4, 2023: 3 },
    });
  });
});

describe("topicCountForYears", () => {
  const counts = { arithmetic: { 2024: 17, 2023: 7 } };

  it("adds a topic's counts over the years given", () => {
    expect(topicCountForYears(counts, "arithmetic", [2024, 2023])).toBe(24);
    expect(topicCountForYears(counts, "arithmetic", [2023, 2019])).toBe(7);
  });

  it("counts an unknown topic or no years as none", () => {
    expect(topicCountForYears(counts, "nope", [2024])).toBe(0);
    expect(topicCountForYears(counts, "arithmetic", [])).toBe(0);
  });
});

describe("pyqTopicGroups", () => {
  it("lists a section's topics under their groups, in catalog order", () => {
    const groups = pyqTopicGroups("QA");
    expect(groups.map((g) => g.group)).toEqual([
      "Arithmetic",
      "Algebra",
      "Geometry",
      "Number System",
      "Modern Math",
    ]);
    expect(groups.flatMap((g) => g.topics)).toEqual(PYQ_TOPICS.filter((t) => t.section === "QA"));
  });
});

describe("pyqTopicYearTable", () => {
  const counts = { arithmetic: { 2024: 17, 2023: 7 }, "para-summary": { 2023: 4 } };

  it("has every catalog topic once, in section and catalog order", () => {
    const { sections } = pyqTopicYearTable(counts);
    expect(sections.map((s) => s.section)).toEqual(PYQ_TOPIC_SECTIONS.map((s) => s.section));
    const slugs = sections.flatMap((s) => s.groups.flatMap((g) => g.rows.map((r) => r.topic.slug)));
    const catalog = PYQ_TOPIC_SECTIONS.flatMap((s) =>
      PYQ_TOPICS.filter((t) => t.section === s.section).map((t) => t.slug)
    );
    expect(slugs).toEqual(catalog);
  });

  it("gives one count per year asked for, in that order, and their total", () => {
    const table = pyqTopicYearTable(counts, "CAT", [2024, 2023, 2022]);
    const row = table.sections[0].groups[0].rows[0];
    expect(table.years).toEqual([2024, 2023, 2022]);
    expect(row.topic.slug).toBe("arithmetic");
    expect(row.byYear).toEqual([
      { year: 2024, count: 17 },
      { year: 2023, count: 7 },
      { year: 2022, count: 0 },
    ]);
    expect(row.total).toBe(24);
  });

  it("defaults to every offered year and shows a topic with no counts as zeros", () => {
    const table = pyqTopicYearTable({});
    const row = table.sections[0].groups[0].rows[0];
    expect(table.years).toEqual(PYQ_TOPIC_YEARS);
    expect(row.byYear).toEqual(PYQ_TOPIC_YEARS.map((year) => ({ year, count: 0 })));
    expect(row.total).toBe(0);
  });

  it("lists only XAT's sections and topics for XAT", () => {
    const { sections, years } = pyqTopicYearTable({ "xat-para-jumbles": { 2024: 2 } }, "XAT");
    expect(years).toEqual(PYQ_TOPIC_EXAM_YEARS.XAT);
    expect(sections.map((s) => s.section)).toEqual(["VALR", "DM", "QADI"]);
    const rows = sections.flatMap((s) => s.groups.flatMap((g) => g.rows));
    expect(rows.map((r) => r.topic.slug)).toEqual(XAT_TOPICS.map((t) => t.slug));
    expect(rows.find((r) => r.topic.slug === "xat-para-jumbles")?.total).toBe(2);
  });
});

describe("topicPaperSizes", () => {
  it("keeps the picked years' papers that have questions, newest first", () => {
    expect(topicPaperSizes({ [S1_2023]: 7, [S2_2024]: 0, [S1_2024]: 8 }, [2023, 2024], "CAT")).toEqual([
      { paperSlug: S1_2024, size: 8 },
      { paperSlug: S1_2023, size: 7 },
    ]);
  });

  it("leaves out years that were not picked", () => {
    expect(topicPaperSizes({ [S1_2024]: 8, [S1_2023]: 7 }, [2023], "CAT")).toEqual([
      { paperSlug: S1_2023, size: 7 },
    ]);
  });

  it("lays out an XAT topic's papers newest first, and no other exam's", () => {
    expect(topicPaperSizes({ [XAT_2023]: 3, [S1_2024]: 8, [XAT_2024]: 4 }, [2023, 2024], "XAT")).toEqual([
      { paperSlug: XAT_2024, size: 4 },
      { paperSlug: XAT_2023, size: 3 },
    ]);
  });
});

describe("paginatePyqTopicPapers", () => {
  const slugsOf = (pages: PyqTopicPaperSize[][]) => pages.map((p) => p.map((x) => x.paperSlug));

  it("keeps a set within one page size on a single page", () => {
    expect(slugsOf(paginatePyqTopicPapers([paper("a", 30), paper("b", 30), paper("c", 20)], 80))).toEqual([
      ["a", "b", "c"],
    ]);
  });

  it("starts a new page rather than split a paper", () => {
    expect(slugsOf(paginatePyqTopicPapers([paper("a", 30), paper("b", 30), paper("c", 30)], 80))).toEqual([
      ["a", "b"],
      ["c"],
    ]);
  });

  it("gives a paper larger than a page a page of its own", () => {
    expect(slugsOf(paginatePyqTopicPapers([paper("a", 10), paper("b", 100), paper("c", 10)], 80))).toEqual([
      ["a"],
      ["b"],
      ["c"],
    ]);
  });

  it("returns no pages for no papers", () => {
    expect(paginatePyqTopicPapers([], 80)).toEqual([]);
  });
});

describe("parsePageIndex", () => {
  it("reads a 1-based page as a 0-based index", () => {
    expect(parsePageIndex("2", 5)).toBe(1);
  });

  it("defaults to the first page", () => {
    expect(parsePageIndex(undefined, 5)).toBe(0);
    expect(parsePageIndex("abc", 5)).toBe(0);
  });

  it("holds an out-of-range page inside the pages that exist", () => {
    expect(parsePageIndex("0", 5)).toBe(0);
    expect(parsePageIndex("-3", 5)).toBe(0);
    expect(parsePageIndex("99", 5)).toBe(4);
    expect(parsePageIndex("3", 0)).toBe(0);
  });
});

describe("pyqTopicHref", () => {
  it("builds the URL the picker's form would submit", () => {
    expect(pyqTopicHref("arithmetic", [2023, 2022])).toBe(
      "/cat-prep/practice/pyq-by-topic?topic=arithmetic&year=2023&year=2022"
    );
  });

  it("opens the hub on XAT with an exam param, and on CAT bare", () => {
    expect(pyqTopicExamHref("XAT")).toBe("/cat-prep/practice/pyq-by-topic?exam=xat");
    expect(pyqTopicExamHref("CAT")).toBe("/cat-prep/practice/pyq-by-topic");
    expect(parsePyqTopicSelection({ exam: "xat" }).exam).toBe("XAT");
  });

  it("adds the page only after the first", () => {
    expect(pyqTopicHref("arithmetic", [2023], 2)).toBe(
      "/cat-prep/practice/pyq-by-topic?topic=arithmetic&year=2023&page=3"
    );
  });
});

describe("wording", () => {
  it("lists years the way a sentence would", () => {
    expect(listYears([2023])).toBe("2023");
    expect(listYears([2023, 2020])).toBe("2023 and 2020");
    expect(listYears([2023, 2022, 2020])).toBe("2023, 2022 and 2020");
  });

  it("counts questions in the singular only for one", () => {
    expect(questionCountLabel(1)).toBe("1 question");
    expect(questionCountLabel(0)).toBe("0 questions");
    expect(questionCountLabel(76)).toBe("76 questions");
  });
});

const catSlugsOf = (years: number[]) => PYQ_PAPERS.filter((p) => years.includes(p.examYear)).map((p) => p.slug);

describe("buildPyqTopicFilter", () => {
  it("matches any of a topic's tags within its section, years and CAT papers", () => {
    expect(buildPyqTopicFilter(topic("logarithms"), [2023, 2022])).toEqual({
      paperSlug: { $in: catSlugsOf([2023, 2022]) },
      section: "QA",
      examYear: { $in: [2023, 2022] },
      "topics.slug": { $in: ["cat-logarithms-questions", "cat-logarithms-surds-indices-questions"] },
    });
  });

  it("carves para jumbles out of verbal ability as its TITA questions that are not odd one out or fill in the blanks", () => {
    expect(buildPyqTopicFilter(topic("para-jumbles"), [2025])).toEqual({
      paperSlug: { $in: catSlugsOf([2025]) },
      section: "VARC",
      examYear: { $in: [2025] },
      "topics.slug": {
        $in: ["cat-verbal-ability-questions"],
        $nin: ["cat-odd-one-out-questions", "cat-fill-in-the-blanks-questions"],
      },
      type: "tita",
    });
  });

  it("gives fill in the blanks its own tag, not the verbal ability umbrella", () => {
    expect(buildPyqTopicFilter(topic("fill-in-the-blanks"), [2026])["topics.slug"]).toEqual({
      $in: ["cat-fill-in-the-blanks-questions"],
    });
  });

  it("carves sentence placement out as verbal ability MCQs that are not para summary", () => {
    const filter = buildPyqTopicFilter(topic("sentence-placement"), [2025]);
    expect(filter["topics.slug"].$nin).toEqual(["cat-para-summary-questions"]);
    expect(filter.type).toBe("mcq");
  });

  it("reads an XAT topic from the XAT papers only, by its own slug", () => {
    expect(buildPyqTopicFilter(topic("xat-reading-comprehension"), [2024, 2023])).toEqual({
      paperSlug: { $in: [XAT_2024, XAT_2023] },
      section: "VALR",
      examYear: { $in: [2024, 2023] },
      "topics.slug": { $in: ["xat-reading-comprehension"] },
    });
  });

  it("narrows to the papers named, within the topic's own exam", () => {
    expect(buildPyqTopicFilter(topic("xat-algebra"), [2024, 2023], [XAT_2023, S1_2023]).paperSlug).toEqual({
      $in: [XAT_2023],
    });
    expect(buildPyqTopicFilter(topic("algebra"), [2024, 2023], [XAT_2023, S1_2023]).paperSlug).toEqual({
      $in: [S1_2023],
    });
  });
});

describe("pyqSectionWeightage", () => {
  const counts = {
    arithmetic: { 2025: 10, 2024: 12, 2023: 8, 2022: 30 },
    algebra: { 2025: 15, 2024: 12, 2023: 10 },
    percentages: { 2025: 2 },
    geometry: { 2025: 5, 2024: 5, 2023: 5 },
    puzzles: { 2025: 99 },
  };
  const rows = pyqSectionWeightage(counts, "QA", [2025, 2024, 2023], 100);

  it("counts only the recent years and ranks by them, keeping catalog order on ties", () => {
    expect(rows.slice(0, 4).map((r) => [r.topic.slug, r.recent])).toEqual([
      ["algebra", 37],
      ["arithmetic", 30],
      ["geometry", 15],
      ["percentages", 2],
    ]);
  });

  it("gives each row its share of the section and every year of the table", () => {
    const algebra = rows.find((r) => r.topic.slug === "algebra");
    expect(algebra?.share).toBeCloseTo(0.37);
    expect(algebra?.byYear.map((y) => y.year)).toEqual(PYQ_TOPIC_YEARS);
  });

  it("lists only the section's own topics, including those with no recent question", () => {
    expect(rows.map((r) => r.topic.slug)).toEqual(
      expect.arrayContaining(PYQ_TOPICS.filter((t) => t.section === "QA").map((t) => t.slug))
    );
    expect(rows).toHaveLength(PYQ_TOPICS.filter((t) => t.section === "QA").length);
    expect(rows[rows.length - 1].recent).toBe(0);
  });

  it("breaks a tie in catalog order", () => {
    const tied = pyqSectionWeightage({ algebra: { 2025: 4 }, arithmetic: { 2025: 4 } }, "QA", [2025], 10);
    expect(tied.slice(0, 2).map((r) => r.topic.slug)).toEqual(["arithmetic", "algebra"]);
  });

  it("shares nothing when the section has no questions", () => {
    expect(pyqSectionWeightage(counts, "QA", [2025], 0)[0].share).toBe(0);
  });
});

describe("formatShare", () => {
  it("shows one decimal place", () => {
    expect(formatShare(0.3737)).toBe("37.4%");
    expect(formatShare(0)).toBe("0.0%");
  });
});

describe("pyqWeightageSections", () => {
  const sections = pyqWeightageSections({});

  it("takes each section's total from SECTION_QUESTIONS, in catalog order", () => {
    expect(sections.map((s) => [s.section, s.questions])).toEqual(
      PYQ_TOPIC_SECTIONS.map(({ section }) => [section, SECTION_QUESTIONS[section]])
    );
  });
});

describe("weightage shares", () => {
  it("never exceed the section's questions when computed from NODE_WEIGHTAGE", () => {
    const counts: Record<string, Record<number, number>> = {};
    for (const [slug, nodeId] of Object.entries(PYQ_TOPIC_NODE)) {
      counts[slug] = { [WEIGHTAGE_YEARS[0]]: NODE_WEIGHTAGE[nodeId].questions };
    }
    for (const { section } of PYQ_TOPIC_SECTIONS) {
      const rows = pyqSectionWeightage(counts, section, WEIGHTAGE_YEARS, SECTION_QUESTIONS[section]);
      for (const row of rows) expect(row.share).toBeLessThanOrEqual(1);
    }
  });
});

describe("PYQ_TOPIC_NODE", () => {
  it.each(Object.entries(PYQ_TOPIC_NODE))("%s maps to a weighted node in its own section with a page", (slug, nodeId) => {
    const t = topic(slug);
    expect(NODE_WEIGHTAGE[nodeId]?.section).toBe(t.section);
    expect(syllabusNodeHref(nodeId)).toMatch(/^\/cat-prep\/[a-z0-9-]+(\/[a-z0-9-]+)?$/);
  });

  it("maps no two topics to one node", () => {
    const ids = Object.values(PYQ_TOPIC_NODE);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses the same recent window as the weightage counts", () => {
    expect(WEIGHTAGE_YEARS.every((y) => PYQ_TOPIC_YEARS.includes(y))).toBe(true);
  });
});

describe("topic pages", () => {
  it("names an umbrella by its group, and keeps any other name unless the catalog overrides it", () => {
    expect(pyqTopicPageName(topic("arithmetic"))).toBe("Arithmetic");
    expect(pyqTopicPageName(topic("tables"))).toBe("DI Tables");
    expect(pyqTopicPageName(topic("time-speed-distance"))).toBe("Time, Speed & Distance");
  });

  it("gives an umbrella its group's other topics, each of which has it as parent", () => {
    const arithmetic = topic("arithmetic");
    const children = pyqTopicChildren(arithmetic);
    expect(children.map((t) => t.slug)).toContain("time-speed-distance");
    expect(children).not.toContain(arithmetic);
    for (const child of children) expect(pyqTopicParent(child)).toBe(arithmetic);
  });

  it("gives a topic outside any umbrella neither parent nor children", () => {
    expect(pyqTopicChildren(topic("puzzles"))).toEqual([]);
    expect(pyqTopicParent(topic("puzzles"))).toBeUndefined();
  });

  it.each(Object.entries(PYQ_TOPIC_PRACTICE_CHAPTER))("maps %s to a practice chapter that exists", (slug, mapped) => {
    expect(topic(slug).slug).toBe(slug);
    const chapter = PRACTICE_SUBJECTS.find((s) => s.section === mapped.section)
      ?.topics.find((t) => t.slug === mapped.topicSlug)
      ?.chapters.find((c) => c.slug === mapped.chapterSlug);
    expect(chapter).toBeDefined();
  });

  it("numbers a topic's pages only after the first", () => {
    expect(pyqTopicPagePath("averages")).toBe(`${PYQ_TOPIC_PRACTICE}/averages`);
    expect(pyqTopicPagePath("averages", 1)).toBe(`${PYQ_TOPIC_PRACTICE}/averages/page/2`);
  });

  it("reads a page number only as written for a later page that exists", () => {
    expect(parseTopicPageNumber("2", 3)).toBe(1);
    expect(parseTopicPageNumber("3", 3)).toBe(2);
    for (const value of ["1", "4", "02", "2.0", "x", ""]) expect(parseTopicPageNumber(value, 3)).toBeNull();
  });

  it("lists every offered year with each of its papers, zeros included", () => {
    const years = pyqTopicYearPapers({ [S1_2024]: 3, [S2_2024]: 1 }, "CAT");
    expect(years.map((y) => y.year)).toEqual(PYQ_TOPIC_YEARS);
    const y2024 = years.find((y) => y.year === 2024)!;
    expect(y2024.total).toBe(4);
    expect(y2024.papers.map((p) => p.count)).toEqual(
      PYQ_PAPERS.filter((p) => p.examYear === 2024).map((p) => (p.slug === S1_2024 ? 3 : p.slug === S2_2024 ? 1 : 0))
    );
    expect(years.find((y) => y.year === 2023)!.total).toBe(0);
  });

  it("spans only the years from a topic's first question to its latest", () => {
    const three = [1, 2, 3];
    const span = pyqTopicSpan([
      { year: 2025, total: 0, papers: three },
      { year: 2024, total: 4, papers: three },
      { year: 2023, total: 0, papers: three },
      { year: 2022, total: 2, papers: three },
      { year: 2021, total: 0, papers: three },
    ]);
    expect(span).toEqual({ first: 2022, last: 2024, total: 6, papers: 9 });
  });

  it("keeps each page within the topic page size and never splits a paper", () => {
    const byPaper = Object.fromEntries(PYQ_PAPERS.filter((p) => PYQ_TOPIC_YEARS.includes(p.examYear)).map((p) => [p.slug, 15]));
    const pages = pyqTopicPagePapers(byPaper, "CAT");
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) expect(sumPaperSizes(page)).toBeLessThanOrEqual(PYQ_TOPIC_PAGE_QUESTIONS);
    expect(pages.flat().map((p) => p.paperSlug)).toEqual(Object.keys(byPaper));
  });

  it("lists an XAT topic's years with the one paper each", () => {
    const years = pyqTopicYearPapers({ [XAT_2024]: 5 }, "XAT");
    expect(years.map((y) => y.year)).toEqual(PYQ_TOPIC_EXAM_YEARS.XAT);
    expect(years.every((y) => y.papers.length === 1 && y.papers[0].examSlot === null)).toBe(true);
    expect(years.find((y) => y.year === 2024)).toEqual({
      year: 2024,
      total: 5,
      papers: [{ paperSlug: XAT_2024, examSlot: null, count: 5 }],
    });
  });

  it("pages an XAT topic over XAT papers only", () => {
    const byPaper = Object.fromEntries(XAT_PAPERS.map((p) => [p.slug, 12]));
    const pages = pyqTopicPagePapers({ ...byPaper, [S1_2024]: 9 }, "XAT");
    expect(pages.flat().map((p) => p.paperSlug)).toEqual(XAT_PAPERS.map((p) => p.slug));
    for (const page of pages) expect(sumPaperSizes(page)).toBeLessThanOrEqual(PYQ_TOPIC_PAGE_QUESTIONS);
  });
});
