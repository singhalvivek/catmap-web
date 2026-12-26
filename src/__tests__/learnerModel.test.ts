// learnerModel.test — answers move topic ability the right way with honest uncertainty, levels, re-tries, shared chapters, speed, mistakes and habit
import { describe, expect, it } from "vitest";
import { THETA_RELIABLE, buildLearnerState, isReliable, levelFor, pCorrect, speedFor } from "@/lib/learnerModel";
import type { AnswerLogEntry } from "@/app/cat-prep/models/learner";

const NOW = new Date("2026-12-25T12:00:00+05:30");
let seq = 0;
function entry(over: Partial<AnswerLogEntry> = {}): AnswerLogEntry {
  seq += 1;
  return {
    uid: "u",
    key: `practice:q${seq}`,
    source: "practice",
    setKey: "quant-arithmetics-percentages",
    qNum: seq,
    qid: `q${seq}`,
    topicKey: "percentages",
    section: "QA",
    correct: true,
    difficulty: 0,
    timeSec: 90,
    imported: false,
    at: new Date(NOW.getTime() - (100 - seq) * 60000),
    ...over,
  };
}

describe("topic ability", () => {
  it("rises with right answers and falls with wrong ones", () => {
    const right = buildLearnerState(Array.from({ length: 10 }, () => entry({ correct: true })), NOW);
    const wrong = buildLearnerState(Array.from({ length: 10 }, () => entry({ correct: false })), NOW);
    expect(right.topics.percentages.theta).toBeGreaterThan(0.5);
    expect(wrong.topics.percentages.theta).toBeLessThan(-0.5);
    expect(right.sections.QA.answered).toBe(10);
  });

  it("learns more from getting a hard question right than an easy one", () => {
    const hard = buildLearnerState([entry({ difficulty: 2 })], NOW).topics.percentages.theta;
    const easy = buildLearnerState([entry({ difficulty: -2 })], NOW).topics.percentages.theta;
    expect(hard).toBeGreaterThan(easy);
  });

  it("keeps the last ten answers for the record shown to the student", () => {
    const s = buildLearnerState([...Array.from({ length: 12 }, () => entry({ correct: false })), entry({ correct: true })], NOW);
    expect(s.topics.percentages.recentAnswered).toBe(10);
    expect(s.topics.percentages.recentCorrect).toBe(1);
  });
});

describe("levelFor", () => {
  it("does not judge a topic while its estimate is still wide", () => {
    expect(levelFor(3, 0.3, 0)).toBe("not_started");
    expect(levelFor(1, 0.9, 4)).toBe("just_started");
    // Reliable even at the low end of a wide estimate (a strong section behind it) is strong, not a guess.
    expect(levelFor(3, 0.9, 2)).toBe("strong");
  });

  it("labels by the chance of a medium question, and calls a topic strong only on the low end of its estimate", () => {
    expect(levelFor(-1, 0.4, 10)).toBe("weak");
    expect(levelFor(0, 0.4, 10)).toBe("getting_there");
    expect(levelFor(THETA_RELIABLE + 0.1, 0.5, 10)).toBe("getting_there");
    expect(levelFor(THETA_RELIABLE + 0.5, 0.5, 10)).toBe("strong");
    expect(pCorrect(1.5)).toBeGreaterThan(0.7);
  });
});

describe("prior and uncertainty", () => {
  const sectional = (n: number, correct: (i: number) => boolean) =>
    Array.from({ length: n }, (_, i) => entry({ topicKey: null, source: "pyq_section", correct: correct(i), key: `pyq_section:p:s${i}`, qid: `s${i}` }));

  it("starts a topic's first answer from its section, so a right answer never lowers it", () => {
    const strongSection = sectional(20, (i) => i % 5 !== 0);
    const before = buildLearnerState(strongSection, NOW).sections.QA.theta;
    const after = buildLearnerState([...strongSection, entry({ correct: true })], NOW).topics.percentages.theta;
    expect(before).toBeGreaterThan(0.5);
    expect(after).toBeGreaterThan(before);
  });

  it("narrows the estimate with each answer", () => {
    const one = buildLearnerState([entry()], NOW).topics.percentages.sigma;
    const ten = buildLearnerState(Array.from({ length: 10 }, () => entry()), NOW).topics.percentages.sigma;
    expect(ten).toBeLessThan(one);
  });

  it("lets a student strong in the section make a topic reliable on fewer answers than one with no section evidence", () => {
    const run = (prefix: ReturnType<typeof entry>[]) => {
      for (let n = 1; n <= 30; n++) {
        const t = buildLearnerState([...prefix, ...Array.from({ length: n }, () => entry({ correct: true }))], NOW).topics.percentages;
        if (isReliable(t.theta, t.sigma)) return n;
      }
      return Infinity;
    };
    expect(run(sectional(22, (i) => i % 6 !== 0))).toBeLessThan(run([]));
  });
});

describe("re-tries and shared chapters", () => {
  it("never takes a re-try as evidence of ability, but a re-try put right is no longer a mistake", () => {
    const first = entry({ qid: "r", correct: false, at: new Date(NOW.getTime() - 10 * 86400000) });
    const base = buildLearnerState([first], NOW).topics.percentages.theta;
    const later = buildLearnerState([first, entry({ qid: "r", source: "review", key: "review:r:1", correct: true, at: new Date(first.at.getTime() + 4 * 86400000) })], NOW);
    expect(later.topics.percentages.theta).toBe(base);
    expect(later.topics.percentages.answered).toBe(1);
    expect(later.mistakes).toHaveLength(0);
  });

  it("moves Linear Equations from the Linear & Quadratic chapter as well as Quadratic Equations", () => {
    const s = buildLearnerState([entry({ setKey: "quant-algebra-linear-quadratic-equations", topicKey: "quadratic-equations" })], NOW);
    expect(s.topics["quadratic-equations"].answered).toBe(1);
    expect(s.topics["linear-equations"].answered).toBe(1);
    expect(s.topics["linear-equations"].recentAnswered).toBe(0);
  });
});

describe("speedFor", () => {
  const right = Array.from({ length: 10 }, () => true);
  it("flags accurate but slow, and fast but careless, with enough timed answers", () => {
    expect(speedFor([200, 220, 180, 210, 190], right, "QA").speed).toBe("slow");
    expect(speedFor([30, 40, 35, 25, 45], [false, false, true, false, false], "QA").speed).toBe("careless");
    expect(speedFor([200, 220], right, "QA").speed).toBeNull();
    expect(speedFor([90, 100, 95, 110, 85], right, "QA").speed).toBeNull();
    expect(speedFor([200, 220, 180, 210, 190], right, "DILR").speed).toBeNull();
  });
});

describe("a question met twice", () => {
  it("moves ability only on its first answer", () => {
    const once = buildLearnerState([entry({ qid: "a", correct: false })], NOW);
    const twice = buildLearnerState([entry({ qid: "a", correct: false }), entry({ qid: "a", key: "pyq_mock:p:a", source: "pyq_mock", correct: true })], NOW);
    expect(twice.topics.percentages.theta).toBe(once.topics.percentages.theta);
    expect(twice.topics.percentages.answered).toBe(1);
  });
});

describe("mistakes", () => {
  it("lists wrong answers, newest first, and only the latest answer to a question counts", () => {
    const s = buildLearnerState(
      [
        entry({ qid: "a", correct: false }),
        entry({ qid: "b", correct: false }),
        entry({ qid: "a", key: "pyq_mock:p:a", source: "pyq_mock", correct: true }),
      ],
      NOW
    );
    expect(s.mistakes.map((m) => m.qid)).toEqual(["b"]);
  });
});

describe("habit", () => {
  it("counts the streak through today, or through yesterday while today is still open", () => {
    const day = (ago: number) => new Date(NOW.getTime() - ago * 86400000);
    expect(buildLearnerState([entry({ at: day(2) }), entry({ at: day(1) }), entry({ at: day(0) })], NOW).habit.streak).toBe(3);
    expect(buildLearnerState([entry({ at: day(2) }), entry({ at: day(1) })], NOW).habit.streak).toBe(2);
    expect(buildLearnerState([entry({ at: day(3) })], NOW).habit.streak).toBe(0);
  });

  it("ignores uploaded answers, whose time is the upload's", () => {
    const s = buildLearnerState([entry({ imported: true, at: NOW })], NOW);
    expect(s.habit.activeDays14).toBe(0);
    expect(s.habit.streak).toBe(0);
    expect(s.topics.percentages.answered).toBe(1);
  });
});
