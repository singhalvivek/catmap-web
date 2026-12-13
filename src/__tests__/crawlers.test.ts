// crawlers.test — robots groups keep private paths hidden from every named bot, and llms.txt figures match the repo data
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { ALLOW_ALL, CITATION_CRAWLERS, CRAWLER_DISALLOW, buildRobotsRules } from "../constants/crawlers";
import { PYQ_PAPERS } from "../constants/pyqPapers";
import { SYLLABUS_WEIGHTAGE_PATH } from "../constants/routes";
import { WEIGHTAGE_YEARS } from "../constants/topicWeightage";
import { PRACTICE_SUBJECTS } from "../constants/practiceChapters";
import data from "../app/cat-prep/data.json";
import resources from "../app/cat-prep/resources.json";
import videoSeries from "../app/cat-prep/videoSeries.json";

const llms = readFileSync(join(process.cwd(), "public", "llms.txt"), "utf8");

describe("buildRobotsRules", () => {
  const rules = buildRobotsRules();

  it("names every citation bot in one group, then * last", () => {
    expect(rules.map((r) => r.userAgent)).toEqual([[...CITATION_CRAWLERS], "*"]);
  });

  it("repeats the full disallow list in every group", () => {
    for (const rule of rules) {
      expect(rule.allow).toBe(ALLOW_ALL);
      expect(rule.disallow).toEqual([...CRAWLER_DISALLOW]);
    }
  });
});

describe("public/llms.txt", () => {
  it("states the past-paper count and span", () => {
    const years = PYQ_PAPERS.map((p) => p.examYear);
    expect(llms).toContain(`${PYQ_PAPERS.length} official past papers (${Math.min(...years)} to ${Math.max(...years)})`);
  });

  it("states the subtopic count and the lesson-link count", () => {
    const subtopics = data.filter((n) => n.type === "SUBTOPIC").length;
    const links = resources.length + videoSeries.series.reduce((sum, s) => sum + s.items.length, 0);
    expect(llms).toContain(`${subtopics} subtopics and ${links} free video and article links`);
  });

  it("states the practice chapter and question totals", () => {
    const chapters = PRACTICE_SUBJECTS.flatMap((s) => s.topics.flatMap((t) => t.chapters));
    const questions = chapters.reduce((sum, c) => sum + c.questionCount, 0);
    expect(llms).toContain(`${questions} practice questions across ${chapters.length} chapters`);
  });

  it("links the topic-wise weightage guide", () => {
    const line = llms.split("\n").find((l) => l.includes(`(https://studynaksha.com${SYLLABUS_WEIGHTAGE_PATH})`));
    expect(line).toBeDefined();
    expect(line).toContain(`${WEIGHTAGE_YEARS[0]} to ${WEIGHTAGE_YEARS[WEIGHTAGE_YEARS.length - 1]} CAT papers`);
  });

  it("lists a subtopic count per topic that matches the syllabus", () => {
    const topics = data.filter((n) => n.type === "TOPIC");
    for (const topic of topics) {
      const count = data.filter((n) => n.parent_id === topic.id).length;
      const label = `${count} subtopic${count === 1 ? "" : "s"}.`;
      const line = llms.split("\n").find((l) => l.startsWith(`- [${topic.title}](`));
      expect(line?.endsWith(`: ${label}`)).toBe(true);
    }
  });
});
