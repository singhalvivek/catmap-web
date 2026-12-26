// learnerTopicMap.test — storage keys parse back to their sets, every bank maps onto the learner topic list, and PYQ tags pick one topic
import { describe, expect, it } from "vitest";
import { LEARNER_TOPICS, PRACTICE_CHAPTER_TOPIC, UMBRELLA_TOPIC, UNION_UMBRELLAS, getLearnerTopic } from "@/constants/learnerTopics";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { PYQ_TOPICS } from "@/constants/pyqTopics";
import { learnerTopicPyqHref, parsePracticeSetKey, practiceSetTopic, pyqQuestionTopic, topicPracticeChapters } from "@/lib/learnerTopicMap";

describe("learner topic list", () => {
  it("has unique keys", () => {
    expect(new Set(LEARNER_TOPICS.map((t) => t.key)).size).toBe(LEARNER_TOPICS.length);
  });

  it("contains every past-paper subtopic, so a topic's weight can be counted from real papers", () => {
    const umbrellas = new Set([...Object.keys(UMBRELLA_TOPIC), ...UNION_UMBRELLAS]);
    for (const t of PYQ_TOPICS.filter((t) => !umbrellas.has(t.slug))) {
      expect(getLearnerTopic(t.slug), t.slug).toBeDefined();
    }
  });

  it("maps every practice chapter, and only onto learner topics", () => {
    for (const subject of PRACTICE_SUBJECTS) {
      const prefix = subject.section.toLowerCase();
      for (const chapter of subject.topics.flatMap((t) => t.chapters)) {
        const topic = PRACTICE_CHAPTER_TOPIC[`${prefix}/${chapter.slug}`];
        expect(topic, `${prefix}/${chapter.slug}`).toBeDefined();
        expect(getLearnerTopic(topic), topic).toBeDefined();
      }
    }
  });

  it("only names learner topics as prerequisites", () => {
    for (const t of LEARNER_TOPICS) for (const p of t.prerequisites ?? []) expect(getLearnerTopic(p), `${t.key} → ${p}`).toBeDefined();
  });
});

describe("parsePracticeSetKey", () => {
  it("recovers each player's set from its storage key", () => {
    expect(parsePracticeSetKey("quant-arithmetics-time-speed-distance")).toMatchObject({ kind: "quant", topicName: "Arithmetics", chapterName: "Time, Speed & Distance" });
    expect(parsePracticeSetKey("varc-para-jumbles")).toMatchObject({ kind: "varc", chapterName: "Para Jumbles" });
    expect(parsePracticeSetKey("varc-rc-12")).toEqual({ kind: "varc_rc", rcNumber: 12 });
    expect(parsePracticeSetKey("dilr-bar-graphs-3")).toMatchObject({ kind: "dilr", chapterName: "Bar Graphs", setNumber: 3 });
    expect(parsePracticeSetKey("cat-2024-slot-1-question-paper-solved")).toEqual({ kind: "pyq", paperSlug: "cat-2024-slot-1-question-paper-solved" });
  });

  it("returns null for anything else", () => {
    expect(parsePracticeSetKey("quant-arithmetics-nope")).toBeNull();
    expect(parsePracticeSetKey("varc-nope")).toBeNull();
    expect(parsePracticeSetKey("dilr-nope-1")).toBeNull();
    expect(parsePracticeSetKey("cat-1999-made-up")).toBeNull();
  });

  it("files a practice set under its chapter's topic", () => {
    expect(practiceSetTopic(parsePracticeSetKey("quant-arithmetics-races")!)).toBe("time-speed-distance");
    expect(practiceSetTopic(parsePracticeSetKey("varc-rc-1")!)).toBe("reading-comprehension");
    expect(practiceSetTopic(parsePracticeSetKey("cat-2024-slot-1-question-paper-solved")!)).toBeNull();
  });
});

describe("pyqQuestionTopic", () => {
  const q = (section: "QA" | "DILR" | "VARC", type: "mcq" | "tita", ...tagSlugs: string[]) => ({ section, type, tagSlugs });

  it("takes the subtopic over the umbrella", () => {
    expect(pyqQuestionTopic(q("QA", "mcq", "cat-arithmetic-questions", "cat-percentages-questions"))).toBe("percentages");
  });

  it("files an umbrella-only question under the group's catch-all", () => {
    expect(pyqQuestionTopic(q("QA", "mcq", "cat-geometry-questions"))).toBe("plane-geometry");
    expect(pyqQuestionTopic(q("QA", "tita", "cat-algebra-questions"))).toBe("algebra-other");
  });

  it("splits Verbal Ability by type the way the catalogue does", () => {
    expect(pyqQuestionTopic(q("VARC", "tita", "cat-verbal-ability-questions"))).toBe("para-jumbles");
    expect(pyqQuestionTopic(q("VARC", "tita", "cat-verbal-ability-questions", "cat-odd-one-out-questions"))).toBe("odd-one-out");
    expect(pyqQuestionTopic(q("VARC", "mcq", "cat-verbal-ability-questions", "cat-para-summary-questions"))).toBe("para-summary");
    expect(pyqQuestionTopic(q("VARC", "mcq", "cat-verbal-ability-questions"))).toBe("sentence-placement");
  });

  it("returns null for an untagged question", () => {
    expect(pyqQuestionTopic(q("DILR", "mcq"))).toBeNull();
  });
});

describe("where a topic is practised", () => {
  it("lists the practice chapters for a topic", () => {
    expect(topicPracticeChapters("time-speed-distance").map((c) => (c.kind === "single" ? c.storageKey : c.kind))).toEqual([
      "quant-arithmetics-pipes-trains-boats",
      "quant-arithmetics-races",
      "quant-arithmetics-time-speed-distance",
    ]);
    expect(topicPracticeChapters("reading-comprehension")).toEqual([{ kind: "rc" }]);
    expect(topicPracticeChapters("games-and-tournaments")).toEqual([]);
  });

  it("links a catalogue topic to its past-paper questions, and a catch-all topic to its group's", () => {
    expect(learnerTopicPyqHref("games-and-tournaments", [2025, 2024])).toBe("/cat-prep/practice/pyq-by-topic?topic=games-and-tournaments&year=2025&year=2024");
    expect(learnerTopicPyqHref("plane-geometry", [2025])).toBe("/cat-prep/practice/pyq-by-topic?topic=geometry&year=2025");
    expect(learnerTopicPyqHref("nope", [2025])).toBeNull();
  });
});

describe("incomplete practice chapters", () => {
  it("are not where the plan sends a topic: Odd One Out goes to past-paper questions until its chapter is re-imported", () => {
    expect(topicPracticeChapters("odd-one-out")).toEqual([]);
    expect(learnerTopicPyqHref("odd-one-out", [2025])).toContain("topic=odd-one-out");
  });
});
