// reviewQueries — server: a student's due spaced re-tries with what to show for each (never the answer), grading one re-try, and how a past-paper question and its explanation are shown
import { fetchAnswerLog, recordReviewAnswer } from "./answerLog";
import { buildReviewCards, dueReviews, reviewsLeftToday } from "./reviews";
import { lessonHref } from "./topicLessons";
import { parsePracticeSetKey, type PracticeSet } from "./learnerTopicMap";
import {
  fetchDilrSet,
  fetchDilrSolution,
  fetchPracticeQuestionSolution,
  fetchPracticeQuestionsByIds,
  fetchRcPassage,
  fetchRcQuestionSolution,
} from "./practiceQueries";
import { fetchPyqQuestionsByIds, fetchPyqSolvedQuestion } from "./pyqQueries";
import { letterFromIndex } from "./pyqPresentation";
import type { AnswerLogEntry, ReviewCard } from "@/app/cat-prep/models/learner";
import type { DilrSet, OptionsMap, PracticeQuestion, RcPassage } from "@/app/cat-prep/models/practice";
import type { PyqExplanation, PyqQuestion } from "@/app/cat-prep/models/pyq";
import type {
  ReviewContent,
  ReviewGradeRequest,
  ReviewGradeResult,
  ReviewItem,
  ReviewOption,
  ReviewsResponse,
} from "@/app/cat-prep/models/review";

const OPTION_KEYS: (keyof OptionsMap)[] = ["A", "B", "C", "D"];
const PASSAGE_LABEL = "Passage";
const SET_LABEL = "The set";
/** RC and DILR questions are filed as `<setDocId>#<n>`. */
const setQid = (setId: string, qNum: number) => `${setId}#${qNum}`;
const dilrSetKey = (chapterName: string, setNumber: number) => `${chapterName}#${setNumber}`;

export const REVIEW_REJECTION = { notDue: "not_due", unavailable: "unavailable" } as const;
export type ReviewRejection = (typeof REVIEW_REJECTION)[keyof typeof REVIEW_REJECTION];
export type ReviewGradeOutcome = { ok: true; result: ReviewGradeResult } | { ok: false; reason: ReviewRejection };

const textContent = (text: string | null, imageUrls: string[] = [], imagePositions?: number[], svg: string | null = null): ReviewContent => ({
  text: text ?? "",
  html: false,
  imageUrls,
  imagePositions,
  svg,
});
const htmlContent = (html: string, svg: string | null = null): ReviewContent => ({ text: html, html: true, imageUrls: [], svg });

const letterOptions = (options: OptionsMap, toContent: (s: string) => ReviewContent): ReviewOption[] =>
  OPTION_KEYS.map((key) => ({ key, content: toContent(options[key]) }));

export type Located = { card: ReviewCard; set: PracticeSet; qNum: number };

/** Cards whose set still parses; one that does not (a renamed chapter) cannot be shown or graded. */
function locate(cards: ReviewCard[]): Located[] {
  return cards.flatMap((card) => {
    const set = parsePracticeSetKey(card.setKey);
    return set && card.qNum !== null ? [{ card, set, qNum: card.qNum }] : [];
  });
}

type Loaded = {
  singles: Map<string, PracticeQuestion>;
  pyq: Map<string, PyqQuestion>;
  rcs: Map<number, RcPassage>;
  dilrs: Map<string, DilrSet>;
};

async function loadContent(located: Located[]): Promise<Loaded> {
  const singleIds: string[] = [];
  const pyqIds: string[] = [];
  const rcNumbers = new Set<number>();
  const dilrSets = new Map<string, { chapterName: string; setNumber: number }>();
  for (const { card, set } of located) {
    if (set.kind === "quant" || set.kind === "varc") singleIds.push(card.qid);
    else if (set.kind === "pyq") pyqIds.push(card.qid);
    else if (set.kind === "varc_rc") rcNumbers.add(set.rcNumber);
    else dilrSets.set(dilrSetKey(set.chapterName, set.setNumber), set);
  }

  const [singles, pyq, rcs, dilrs] = await Promise.all([
    fetchPracticeQuestionsByIds(singleIds),
    fetchPyqQuestionsByIds(pyqIds),
    Promise.all([...rcNumbers].map(fetchRcPassage)),
    Promise.all([...dilrSets.values()].map((s) => fetchDilrSet(s.chapterName, s.setNumber))),
  ]);
  return {
    singles: new Map(singles.map((q) => [q._id, q])),
    pyq: new Map(pyq.map((q) => [q.id, q])),
    rcs: new Map(rcs.flatMap((p) => (p ? [[p.rc_number, p] as const] : []))),
    dilrs: new Map(dilrs.flatMap((s) => (s ? [[dilrSetKey(s.chapter, s.set_number), s] as const] : []))),
  };
}

type ItemBody = Pick<ReviewItem, "material" | "question" | "answerKind" | "options">;

/** What to show for a past-paper question: its passage or set, the question and its options; null for an MCQ with none. */
export function pyqItemBody(q: PyqQuestion): ItemBody | null {
  if (q.type === "mcq" && !q.options) return null;
  const comp = q.comprehension;
  return {
    material: comp
      ? { label: q.section === "DILR" ? SET_LABEL : PASSAGE_LABEL, content: textContent(comp.text, comp.imageUrls, comp.imagePositions) }
      : null,
    question: textContent(q.text, q.imageUrls, q.imagePositions),
    answerKind: q.type === "mcq" ? "mcq" : "tita",
    options: q.options?.map((o) => ({ key: letterFromIndex(o.index), content: textContent(o.text, o.imageUrls) })) ?? null,
  };
}

/** A past-paper explanation, or null when it has neither words nor pictures. */
export function pyqSolutionContent(e: PyqExplanation | undefined): ReviewContent | null {
  return e && (e.text || e.imageUrls.length > 0) ? textContent(e.text, e.imageUrls, e.imagePositions) : null;
}

/** What to show for one card, or null when its question is gone (or was re-imported under another id). */
function itemBody({ card, set, qNum }: Located, loaded: Loaded): ItemBody | null {
  switch (set.kind) {
    case "quant":
    case "varc": {
      const q = loaded.singles.get(card.qid);
      if (!q) return null;
      const jumble = q.question_type === "jumble";
      return {
        material: null,
        question: htmlContent(q.question),
        answerKind: jumble ? "jumble" : "mcq",
        // A jumble's four sentences are answered by their order, so they are keyed 1–4 as the practice player numbers them.
        options: OPTION_KEYS.map((key, i) => ({ key: jumble ? String(i + 1) : key, content: htmlContent(q.options[key]) })),
      };
    }
    case "varc_rc": {
      const passage = loaded.rcs.get(set.rcNumber);
      const q = passage?.questions.find((x) => x.number === qNum);
      if (!passage || !q || setQid(passage._id, qNum) !== card.qid) return null;
      return {
        material: { label: PASSAGE_LABEL, content: textContent(passage.passage_paragraphs.join("\n\n")) },
        question: textContent(q.question),
        answerKind: "mcq",
        options: letterOptions(q.options, (s) => textContent(s)),
      };
    }
    case "dilr": {
      const dilr = loaded.dilrs.get(dilrSetKey(set.chapterName, set.setNumber));
      const q = dilr?.questions.find((x) => x.number === qNum);
      if (!dilr || !q || setQid(dilr._id, qNum) !== card.qid) return null;
      return {
        material: { label: SET_LABEL, content: textContent(dilr.passage, [], undefined, dilr.question_svg) },
        question: textContent(q.question),
        answerKind: "mcq",
        options: letterOptions(q.options, (s) => textContent(s)),
      };
    }
    case "pyq": {
      const q = loaded.pyq.get(card.qid);
      return q ? pyqItemBody(q) : null;
    }
  }
}

/**
 * Today's re-tries that can be shown, within what is left of the daily cap. Cards whose question can no longer be found
 * are left out before the cap, so they neither take a place nor get counted on the plan.
 */
export function showableDue(entries: AnswerLogEntry[], now: Date): Located[] {
  return locate(dueReviews(buildReviewCards(entries, now), now)).slice(0, reviewsLeftToday(entries, now));
}

async function dueCards(uid: string, now: Date): Promise<Located[]> {
  return showableDue(await fetchAnswerLog(uid), now);
}

/** Today's due re-tries, oldest due first, each with its question, options and any passage or set; no answers or solutions. */
export async function fetchDueReviews(uid: string, now: Date = new Date()): Promise<ReviewsResponse> {
  const located = await dueCards(uid, now);
  const loaded = await loadContent(located);
  const items: ReviewItem[] = located.flatMap((l) => {
    const body = itemBody(l, loaded);
    if (!body) return [];
    const { qid, source, section, topicKey, retries, lastAt } = l.card;
    return [{ qid, source, section, topicKey, retries, lastAt, lessonHref: topicKey ? lessonHref(topicKey) : null, ...body }];
  });
  return { count: items.length, items };
}

async function fetchSolution({ card, set, qNum }: Located): Promise<ReviewContent | null> {
  switch (set.kind) {
    case "quant":
    case "varc": {
      const sol = await fetchPracticeQuestionSolution(card.qid);
      return sol && (sol.explanation || sol.solution_svg) ? htmlContent(sol.explanation ?? "", sol.solution_svg) : null;
    }
    case "varc_rc": {
      const sol = await fetchRcQuestionSolution(set.rcNumber, qNum);
      return sol?.explanation ? textContent(sol.explanation) : null;
    }
    case "dilr": {
      const sol = await fetchDilrSolution(set.chapterName, set.setNumber);
      return sol ? textContent(sol.solution_text, [], undefined, sol.solution_svg) : null;
    }
    case "pyq":
      return pyqSolutionContent((await fetchPyqSolvedQuestion(card.qid))?.explanation);
  }
}

/**
 * Grades one re-try of a question that is due today for this user, logs it as a `review` answer and returns
 * the verdict with the solution. A question that is not due (never missed, already re-tried today, or past
 * today's cap) is rejected, so the log only ever holds re-tries the schedule asked for.
 */
export async function gradeReview(uid: string, request: ReviewGradeRequest, now: Date = new Date()): Promise<ReviewGradeOutcome> {
  const located = (await dueCards(uid, now)).find((l) => l.card.qid === request.qid);
  if (!located) return { ok: false, reason: REVIEW_REJECTION.notDue };
  const { card } = located;

  const graded = await recordReviewAnswer({ uid, card, given: request.given, timeSec: request.timeSec, now });
  if (!graded) return { ok: false, reason: REVIEW_REJECTION.unavailable };
  return { ok: true, result: { correct: graded.correct, correctAnswer: graded.key, solution: await fetchSolution(located) } };
}
