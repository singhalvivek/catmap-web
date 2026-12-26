// goalEngine.test — a target turns into section marks and a Must/Bonus/Skip list that respects minimums, strategy and the time left
import { describe, expect, it } from "vitest";
import { buildGoalPlan, practiceSince, countedSectionMarks, expectedMarksPerQuestion, type GoalInputs, type TopicWeight } from "@/lib/goalEngine";
import { buildLearnerState } from "@/lib/learnerModel";
import { LEARNER_TOPICS } from "@/constants/learnerTopics";
import { MAX_DAILY_MINUTES, MIN_WEEKLY_TOPIC_HOURS, MINUTES_STEP, PAPER_QUESTIONS, STUDY_SHARE } from "@/constants/plan";
import type { AnswerLogEntry, LearnerState, SectionEvidence } from "@/app/cat-prep/models/learner";
import type { PyqSection } from "@/app/cat-prep/models/pyq";

const TODAY = "2026-12-25";
const NOW = new Date(`${TODAY}T12:00:00+05:30`);

// Every topic of a section gets an equal share of the section's questions; enough for the engine's logic.
const WEIGHTS: Record<string, TopicWeight> = Object.fromEntries(
  LEARNER_TOPICS.map((t) => {
    const n = LEARNER_TOPICS.filter((x) => x.section === t.section).length;
    return [t.key, { perPaper: PAPER_QUESTIONS[t.section] / n, mcqShare: 0.75 }];
  })
);

let seq = 0;
function answers(topicKey: string, section: PyqSection, right: number, wrong: number): AnswerLogEntry[] {
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct) => {
    seq += 1;
    return { uid: "u", key: `k${seq}`, source: "practice", setKey: "s", qNum: seq, qid: `q${seq}`, topicKey, section, correct, difficulty: 0, timeSec: 60, imported: false, at: new Date(NOW.getTime() - 3600000) };
  });
}

/** n QA practice answers right at rate p, spread evenly through the run rather than bunched. */
function interleaved(topicKey: string, n: number, p: number): AnswerLogEntry[] {
  return Array.from({ length: n }, (_, i) => answers(topicKey, "QA", Math.floor((i + 1) * p) > Math.floor(i * p) ? 1 : 0, Math.floor((i + 1) * p) > Math.floor(i * p) ? 0 : 1)[0]);
}

/** Strong in QA, middling elsewhere. */
function strongInQa(): LearnerState {
  const entries = LEARNER_TOPICS.flatMap((t) => (t.section === "QA" ? answers(t.key, t.section, 8, 2) : answers(t.key, t.section, 5, 5)));
  return buildLearnerState(entries, NOW);
}

/** Strong in VARC and DILR, weak in QA. */
function weakInQa(): LearnerState {
  const entries = LEARNER_TOPICS.flatMap((t) => (t.section === "QA" ? answers(t.key, t.section, 2, 8) : answers(t.key, t.section, 8, 2)));
  return buildLearnerState(entries, NOW);
}

const inputs = (over: Partial<GoalInputs> = {}): GoalInputs => ({
  targetPercentile: 95,
  strategy: "selective",
  pickedTopics: null,
  examDate: "2027-11-28",
  learner: weakInQa(),
  weights: WEIGHTS,
  evidence: [],
  learnerAtTest: {},
  answersSinceTest: {},
  topicHours: {},
  learningRate: 1,
  today: TODAY,
  ...over,
});

describe("expectedMarksPerQuestion", () => {
  it("is never negative: a student skips what is not worth attempting", () => {
    expect(expectedMarksPerQuestion(-4, 1)).toBeGreaterThanOrEqual(0);
    expect(expectedMarksPerQuestion(2, 0.75)).toBeGreaterThan(expectedMarksPerQuestion(0, 0.75));
  });
});

describe("buildGoalPlan", () => {
  it("turns 95 percentile into marks and a minimum for every section", () => {
    const g = buildGoalPlan(inputs());
    expect(g.targetMarks).toBeGreaterThan(0);
    expect(g.targetMarks).toBeLessThanOrEqual(g.maxMarks);
    for (const s of g.sections) {
      expect(s.minimum).toBeGreaterThan(0);
      expect(s.target).toBeGreaterThanOrEqual(s.minimum);
    }
  });

  it("weak in QA: QA's aim is lifted to its minimum, and the Focus work goes where this student's marks are", () => {
    const g = buildGoalPlan(inputs());
    const qa = g.sections.find((s) => s.section === "QA")!;
    expect(qa.target).toBeGreaterThanOrEqual(qa.minimum);
    expect(qa.target).toBeLessThan(qa.minimum + 12);
    const strong = buildGoalPlan(inputs({ learner: strongInQa() }));
    const qaFocus = (plan: typeof g) => plan.topics.filter((t) => t.section === "QA" && t.decision === "must").length;
    expect(qaFocus(g)).toBeGreaterThan(qaFocus(strong));
  });

  it("gives students of different ability at the same target different Focus lists", () => {
    const focus = (learner: LearnerState) => new Set(buildGoalPlan(inputs({ learner })).topics.filter((t) => t.decision === "must").map((t) => t.key));
    const weak = focus(weakInQa());
    const strong = focus(strongInQa());
    const none = focus(buildLearnerState([], NOW));
    const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((k) => b.has(k));
    expect(same(weak, strong)).toBe(false);
    expect(same(weak, none)).toBe(false);
  });

  it("selective skips topics on purpose; everything skips none", () => {
    const sel = buildGoalPlan(inputs());
    const all = buildGoalPlan(inputs({ strategy: "everything" }));
    expect(sel.topics.some((t) => t.decision === "skip")).toBe(true);
    expect(all.topics.some((t) => t.decision === "bonus")).toBe(false);
    expect(all.topics.filter((t) => t.decision === "skip").every((t) => t.gain === 0)).toBe(true);
  });

  it("puts a topic's unmet prerequisites on the Must list with it", () => {
    const g = buildGoalPlan(inputs({ strategy: "selective", targetPercentile: 99 }));
    const must = new Set(g.topics.filter((t) => t.decision === "must").map((t) => t.key));
    for (const t of LEARNER_TOPICS) {
      if (!must.has(t.key)) continue;
      for (const pre of t.prerequisites ?? []) {
        const decision = g.topics.find((x) => x.key === pre)!.decision;
        expect(["must", "done"], `${t.key} needs ${pre}`).toContain(decision);
      }
    }
  });

  it("works out the daily time instead of asking, rounded and never below the minimum", () => {
    const g = buildGoalPlan(inputs({ targetPercentile: 70 }));
    expect(g.time.fits).toBe(true);
    expect(g.time.minutesPerDay % MINUTES_STEP).toBe(0);
    expect(g.time.minutesPerDay).toBeGreaterThanOrEqual(30);
  });

  it("prices both strategies, so the choice is made with numbers", () => {
    const g = buildGoalPlan(inputs());
    expect(g.strategyTimes.everything.hoursNeeded).toBeGreaterThan(g.strategyTimes.selective.hoursNeeded);
    expect(g.time).toEqual(g.strategyTimes.selective);
  });

  it("says when a plan is too big for the days left, and offers no lower target under everything", () => {
    const g = buildGoalPlan(inputs({ examDate: "2027-03-01", strategy: "everything" }));
    expect(g.time.fits).toBe(false);
    expect(g.time.minutesPerDay).toBeGreaterThan(MAX_DAILY_MINUTES);
    expect(g.time.fittingPercentile).toBeNull();
  });

  it("asks for no topic quota in the mock weeks, and offers no smaller goal there", () => {
    const g = buildGoalPlan(inputs({ examDate: "2027-01-20", strategy: "everything" }));
    expect(g.phase).toBe("mock");
    expect(g.time).toMatchObject({ fits: true, minutesPerDay: 0, fittingPercentile: null });
  });

  it("offers the highest target that fits when a selective plan is too big", () => {
    // Enough runway that a lower goal fits; the foundations and daily reading alone take a few weeks.
    let found = false;
    for (const examDate of ["2027-02-25", "2027-03-20", "2027-04-15", "2027-05-10"]) {
      const g = buildGoalPlan(inputs({ targetPercentile: 99.5, examDate }));
      if (g.time.fits || g.time.fittingPercentile === null) continue;
      found = true;
      expect(g.time.fittingPercentile).toBeLessThan(99.5);
      expect(g.time.fittingPercentile).toBeGreaterThanOrEqual(99.5 - 10);
    }
    expect(found).toBe(true);
  });

  it("never puts a topic recent papers do not ask on the Must list, even under everything", () => {
    const weights = { ...WEIGHTS, "arithmetic-other": { perPaper: 0, mcqShare: 1 } };
    const g = buildGoalPlan(inputs({ weights, strategy: "everything" }));
    expect(g.topics.find((t) => t.key === "arithmetic-other")!.decision).toBe("skip");
  });

  it("never calls an untouched topic done, however strong the section", () => {
    const entries = answers("puzzles", "DILR", 60, 0);
    const g = buildGoalPlan(inputs({ learner: buildLearnerState(entries, NOW) }));
    expect(g.topics.find((t) => t.key === "puzzles")!.decision).toBe("done");
    expect(g.topics.filter((t) => t.section === "DILR" && t.key !== "puzzles").some((t) => t.decision === "done")).toBe(false);
  });

  it("counts one test well below its score, and three tests close to their average", () => {
    expect(countedSectionMarks([36], "VARC")).toBeCloseTo(36 - 7.2);
    expect(countedSectionMarks([36, 36, 36], "VARC")).toBeCloseTo(36 - 7.2 / Math.sqrt(3));
    // A low score is not wiped out by the swing: it keeps three quarters of itself.
    expect(countedSectionMarks([3], "QA")).toBeCloseTo(2.25);
  });

  it("builds 'now' from each section's recent tests, not from one lucky score", () => {
    const one: SectionEvidence[] = [
      { section: "VARC", score: 36, totalMarks: 72, at: "2026-12-20T10:00:00Z" },
      { section: "DILR", score: 30, totalMarks: 66, at: "2026-12-20T10:00:00Z" },
      { section: "QA", score: 30, totalMarks: 66, at: "2026-12-20T10:00:00Z" },
    ];
    const g = buildGoalPlan(inputs({ evidence: one }));
    expect(g.currentSource).toBe("tests");
    expect(g.latestMarks).toBe(96);
    expect(g.fewestTests).toBe(1);
    expect(g.currentMarks).toBeLessThan(96);
    expect(g.confidence).toBe("good");

    const twice = [...one, ...one.map((e) => ({ ...e, at: "2026-12-22T10:00:00Z" }))];
    const g2 = buildGoalPlan(inputs({ evidence: twice }));
    expect(g2.fewestTests).toBe(2);
    expect(g2.currentMarks).toBeGreaterThan(g.currentMarks);
    expect(g2.confidence).toBe("sharp");
  });

  it("uses a section's test where there is one and practice for the rest", () => {
    const g = buildGoalPlan(inputs({ evidence: [{ section: "QA", score: 30, totalMarks: 66, at: "2026-12-22T10:00:00Z" }] }));
    expect(g.currentSource).toBe("practice");
    expect(g.sections.find((s) => s.section === "QA")!.current).toBe(Math.round(30 - 6.6));
  });

  it("moves a tested section quietly with practice since the test, within a cap", () => {
    const evidence: SectionEvidence[] = [{ section: "QA", score: 20, totalMarks: 66, at: "2026-12-01T10:00:00Z" }];
    const atTest = buildLearnerState(answers("percentages", "QA", 2, 8), NOW);
    const improved = buildLearnerState([...answers("percentages", "QA", 2, 8), ...answers("percentages", "QA", 30, 0)], NOW);
    // Steady at first (this sets the student's own baseline on the practice scale), then clearly better.
    const since = [...interleaved("percentages", 12, 0.3), ...answers("percentages", "QA", 24, 0)];
    const before = buildGoalPlan(inputs({ evidence, learner: atTest, learnerAtTest: { QA: atTest } }));
    const after = buildGoalPlan(inputs({ evidence, learner: improved, learnerAtTest: { QA: atTest }, answersSinceTest: { QA: since } }));
    const qa = (g: typeof before) => g.sections.find((s) => s.section === "QA")!.current;
    expect(qa(after)).toBeGreaterThan(qa(before));
    expect(qa(after) - qa(before)).toBeLessThanOrEqual(Math.round(0.15 * 66) + 1);
  });

  it("does not read the estimate settling as progress: answers at the predicted rate leave a section where its test put it", () => {
    const atTest = buildLearnerState(answers("percentages", "QA", 2, 8), NOW);
    const p = 1 / (1 + Math.exp(-atTest.topics.percentages.theta));
    const since = interleaved("percentages", 40, p);
    const shift = practiceSince({ learnerAtTest: { QA: atTest }, answersSinceTest: { QA: since }, weights: WEIGHTS, topicHours: {}, learningRate: 1 }, "QA");
    expect(Math.abs(shift)).toBeLessThan(1);
  });

  it("keeps a steady weekly pace for a close target far from CAT, yet best chapters still leaves topics for later", () => {
    const strongTests: SectionEvidence[] = (["VARC", "DILR", "QA"] as const).map((section) => ({ section, score: 30, totalMarks: section === "VARC" ? 72 : 66, at: "2026-12-20T10:00:00Z" }));
    const g = buildGoalPlan(inputs({ targetPercentile: 80, evidence: strongTests }));
    const weeks = (g.daysLeft - 45) / 7;
    expect(g.strategyTimes.selective.hoursNeeded).toBeGreaterThanOrEqual(Math.floor(weeks * MIN_WEEKLY_TOPIC_HOURS * STUDY_SHARE));
    expect(g.topics.some((t) => t.decision === "skip")).toBe(true);
    expect(g.strategyTimes.selective.hoursNeeded).toBeLessThan(g.strategyTimes.everything.hoursNeeded);
  });

  it.each([92, 95, 98, 99.5])("best chapters cover what the meter says %s percentile needs", (targetPercentile) => {
    const g = buildGoalPlan(inputs({ targetPercentile }));
    const { count, need } = g.coverage;
    if (need.ceiling) return;
    expect(count.total).toBeGreaterThanOrEqual(need.need);
    for (const s of ["VARC", "DILR", "QA"] as const) expect(count.bySection[s]).toBeGreaterThanOrEqual(need.minimums[s] - 1e-9);
  });

  it("puts the foundation chapters in the suggestion", () => {
    const g = buildGoalPlan(inputs({ targetPercentile: 90 }));
    for (const key of ["percentages", "ratio-and-proportion", "averages", "linear-equations", "plane-geometry"]) {
      expect(["must", "done"], key).toContain(g.topics.find((t) => t.key === key)!.decision);
    }
  });

  it("uses exactly the student's own chapters and the prerequisites they bring, with no widening", () => {
    const g = buildGoalPlan(inputs({ strategy: "custom", pickedTopics: ["profit-and-loss", "puzzles"] }));
    const focus = g.topics.filter((t) => t.decision === "must").map((t) => t.key).sort();
    expect(focus).toEqual(["percentages", "profit-and-loss", "puzzles", "reading-comprehension"]);
    expect(g.topics.find((t) => t.key === "puzzles")!.why).toContain("In your chapters");
  });

  it("never lets the section aims add up to more than the plan's target", () => {
    const g = buildGoalPlan(inputs({ targetPercentile: 90, strategy: "everything" }));
    const sum = g.sections.reduce((acc, s) => acc + s.target, 0);
    expect(sum).toBeLessThanOrEqual(Math.max(g.targetMarks, g.sections.reduce((acc, s) => acc + Math.max(s.minimum, s.current), 0)) + 3);
  });

  it("offers higher targets when recent tests already reach the target", () => {
    const strong: SectionEvidence[] = (["VARC", "DILR", "QA"] as const).flatMap((section) =>
      [1, 2, 3].map((d) => ({ section, score: section === "VARC" ? 27 : 24, totalMarks: section === "VARC" ? 72 : 66, at: `2026-12-2${d}T10:00:00Z` }))
    );
    const g = buildGoalPlan(inputs({ targetPercentile: 85, evidence: strong }));
    expect(g.aboveTarget).not.toBeNull();
    expect(g.aboveTarget!.percentile).toBeGreaterThan(85);
    expect(g.aboveTarget!.suggestions.length).toBeGreaterThan(0);
    // Only goals above where the student already is, never ones between the target and their level.
    expect(g.aboveTarget!.suggestions.every((p) => p > g.aboveTarget!.percentile)).toBe(true);
    expect(buildGoalPlan(inputs({ targetPercentile: 99.9, evidence: strong })).aboveTarget).toBeNull();
  });

  it("is a rough plan with no mock and little practice", () => {
    const g = buildGoalPlan(inputs({ learner: buildLearnerState([], NOW) }));
    expect(g.confidence).toBe("rough");
    expect(g.currentSource).toBe("none");
  });

  it("changes phase as the exam nears", () => {
    expect(buildGoalPlan(inputs()).phase).toBe("build");
    expect(buildGoalPlan(inputs({ examDate: "2027-03-01" })).phase).toBe("sharpen");
    expect(buildGoalPlan(inputs({ examDate: "2027-01-10" })).phase).toBe("mock");
  });

  it("gives every topic a reason", () => {
    for (const t of buildGoalPlan(inputs()).topics) expect(t.why.length).toBeGreaterThan(10);
  });
});

describe("honest reach", () => {
  const blankTests: SectionEvidence[] = (["VARC", "DILR", "QA"] as const).map((section) => ({ section, score: 0, totalMarks: section === "VARC" ? 72 : 66, at: "2026-12-20T10:00:00Z" }));
  const noQuant = LEARNER_TOPICS.filter((t) => t.section !== "QA").map((t) => t.key);

  it("never presents own chapters with no Quant as reaching the goal, and does not pad the section aims", () => {
    const g = buildGoalPlan(inputs({ targetPercentile: 95, strategy: "custom", pickedTopics: noQuant, evidence: blankTests }));
    expect(g.reach.reachable).toBe(false);
    expect(g.reach.short).toContain("QA");
    const qa = g.sections.find((s) => s.section === "QA")!;
    expect(qa.target).toBeLessThan(qa.minimum);
  });

  it("asks more work of a student whose tests scored nothing than of a strong one, and says what the plan reaches", () => {
    const strongTests: SectionEvidence[] = (["VARC", "DILR", "QA"] as const).map((section) => ({ section, score: 40, totalMarks: section === "VARC" ? 72 : 66, at: "2026-12-20T10:00:00Z" }));
    const blank = buildGoalPlan(inputs({ targetPercentile: 95, evidence: blankTests }));
    const strong = buildGoalPlan(inputs({ targetPercentile: 95, evidence: strongTests }));
    // Tests set the level: the same chapters cost far more hours when the tests say little is known yet.
    expect(blank.strategyTimes.selective.hoursNeeded).toBeGreaterThan(strong.strategyTimes.selective.hoursNeeded * 1.3);
    expect(blank.reach.marks).toBeGreaterThan(blank.currentMarks);
    if (blank.reach.reachable) expect(blank.sections.reduce((sum, s) => sum + s.target, 0)).toBeGreaterThanOrEqual(blank.targetMarks - 2);
  });

  it("budgets the topic hours over the days before the mock weeks, where the path promises the target", () => {
    const g = buildGoalPlan(inputs({ targetPercentile: 95, examDate: "2027-04-02" }));
    const studyDays = g.daysLeft - 45;
    expect(g.time.minutesPerDay * studyDays * STUDY_SHARE).toBeGreaterThanOrEqual(g.time.hoursNeeded * 60 - MINUTES_STEP * studyDays);
  });
});
