// learnerModel.test — answers move topic ability the right way, levels, mistakes and habit
import { describe, expect, it } from "vitest";
import { buildLearnerState, levelFor, pCorrect } from "@/lib/learnerModel";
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
  it("does not judge a topic on fewer than five answers", () => {
    expect(levelFor(3, 0)).toBe("not_started");
    expect(levelFor(3, 4)).toBe("just_started");
  });

  it("labels by the chance of a medium question", () => {
    expect(levelFor(-1, 10)).toBe("weak");
    expect(levelFor(0, 10)).toBe("getting_there");
    expect(levelFor(1.5, 10)).toBe("strong");
    expect(pCorrect(1.5)).toBeGreaterThan(0.7);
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
