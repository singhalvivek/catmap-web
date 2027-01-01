// citationAnchor — answer-first overview and FAQ copy for topic, subtopic, past-paper (CAT and XAT), past-paper-topic and weightage pages, built only from repo data
import data from "@/app/cat-prep/data.json";
import descriptions from "@/app/cat-prep/description.json";
import type { Node } from "@/app/cat-prep/models/node";
import type { Description } from "@/app/cat-prep/models/description";
import { ALL_RESOURCES } from "@/app/cat-prep/lib/allResources";
import { toSlug } from "@/app/cat-prep/lib/nodeMetadata";
import { HOME_COUNTS, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";
import type { PyqExam } from "@/app/cat-prep/models/pyq";
import { PYQ_YEARS_COVERED, XAT_EARLIEST_YEAR, XAT_LATEST_YEAR, XAT_PAPERS } from "@/constants/pyqPapers";
import { PYQ_TOPIC_SOLUTION_NOUN } from "@/constants/pyqTopics";
import { xatMarkingLine, xatRulesFor } from "@/constants/xatRules";
import { NODE_WEIGHTAGE, SECTION_QUESTIONS, WEIGHTAGE_PAPERS, WEIGHTAGE_YEARS } from "@/constants/topicWeightage";
import { LEARN_INDEX, PRACTICE_INDEX, PYQ_INDEX, PYQ_TOPIC_PICKER_PATH, PYQ_TOPIC_PRACTICE, XAT_PYQ_INDEX } from "@/constants/routes";
import { PYQ_HUB_CRUMB_NAME, PYQ_TOPIC_PICKER_CRUMB_NAME } from "@/constants/structuredData";
import { pyqTopicSpan } from "./pyqTopicQuery";

export const OVERVIEW_MIN_WORDS = 40;
export const OVERVIEW_MAX_WORDS = 60;

export type AnchorFaq = { question: string; answer: string };
export type AnchorLink = { href: string; label: string };

export type CitationAnchorContent = {
  heading: string;
  overview: string;
  links: AnchorLink[];
  faqs: AnchorFaq[];
};

export type PyqAnchorInput = {
  searchName: string;
  sections: { name: string; questionCount: number }[];
};

export type XatPyqAnchorInput = PyqAnchorInput & {
  examYear: number;
  /** Whether the paper has worked explanations; one without them promises only the key. */
  explained: boolean;
};

export type PyqTopicAnchorInput = {
  /** The topic as its page names it. */
  name: string;
  /** The exam whose papers the topic's questions come from. */
  exam: PyqExam;
  /** Every offered exam year, newest first, zero years included. */
  years: { year: number; total: number; papers: { examSlot: number | null; count: number }[] }[];
  /** The umbrella this topic sits under, with its questions over the same years. */
  parent?: { name: string; total: number };
  /** An umbrella's topics, with their questions over the same years. */
  children?: { name: string; total: number }[];
  links: AnchorLink[];
};

export type WeightageAnchorInput = {
  /** The exam years counted, oldest first. */
  years: readonly number[];
  papers: number;
  /** Each section's questions in those years and its topics, most questions first. */
  sections: { label: string; questions: number; topics: { name: string; questions: number }[] }[];
};

const SECTION_LABEL: Record<string, string> = { QA: "Quant", DILR: "DILR", VARC: "VARC" };

const NODES = data as Node[];
const DESCRIPTIONS = descriptions as Description[];

const SIGN_IN_NOTE =
  "Reading lessons, practice questions and past papers needs no account. Google sign-in is only needed to save which subtopics you have finished, or to take a past paper as a timed mock.";

const PRACTICE_LINK: AnchorLink = { href: PRACTICE_INDEX, label: "Practice questions" };
const PYQ_LINK: AnchorLink = { href: PYQ_INDEX, label: "Past papers" };
// XAT's pages link within XAT: the papers index and topic picker are its own.
const XAT_LINKS: AnchorLink[] = [
  { href: XAT_PYQ_INDEX, label: PYQ_HUB_CRUMB_NAME.XAT },
  { href: PYQ_TOPIC_PICKER_PATH.XAT, label: PYQ_TOPIC_PICKER_CRUMB_NAME.XAT },
];
const SYLLABUS_LINK: AnchorLink = { href: LEARN_INDEX, label: "Syllabus and video lessons" };

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

function sentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function joinTitles(titles: string[]): string {
  if (titles.length <= 1) return titles.join("");
  return `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
}

function byOrder(a: Node, b: Node): number {
  return a.order_index - b.order_index;
}

function subtopicsOf(topicId: number): Node[] {
  return NODES.filter((n) => n.type === "SUBTOPIC" && n.parent_id === topicId).sort(byOrder);
}

function lessonLinkCount(nodeIds: number[]): number {
  const ids = new Set(nodeIds);
  return ALL_RESOURCES.filter((r) => ids.has(r.parent_id)).reduce(
    (sum, r) => sum + (r.items?.length ?? 1),
    0
  );
}

function perPaperRate(questions: number, papers: number): string {
  const perPaper = papers > 0 ? questions / papers : 0;
  return perPaper < 0.5 ? "fewer than one a paper" : `about ${Math.round(perPaper)} a paper`;
}

// How many of the last three exam years' questions carried this node's topic tags, or null
// where no tag lines up with the node.
function weightageFaq(node: Node): AnchorFaq | null {
  const w = NODE_WEIGHTAGE[node.id];
  if (!w) return null;
  const name = w.label ?? node.title;
  const total = SECTION_QUESTIONS[w.section];
  const section = SECTION_LABEL[w.section];
  const range = `${WEIGHTAGE_YEARS[0]} to ${WEIGHTAGE_YEARS[WEIGHTAGE_YEARS.length - 1]}`;
  const rate = perPaperRate(w.questions, WEIGHTAGE_PAPERS);
  const result =
    w.questions === 0
      ? `none of the ${total} ${section} questions were tagged ${name}`
      : `${w.questions} of the ${total} ${section} questions were tagged ${name}, ${rate}`;
  return {
    question: `How often does ${node.title} appear in CAT?`,
    answer: `Across the ${WEIGHTAGE_PAPERS} CAT papers from ${range}, ${result}. Tags follow the topic labels on the source papers and each paper is a different question set, so read this as a guide, not a forecast.`,
  };
}

function withWeightage(node: Node, faqs: AnchorFaq[]): AnchorFaq[] {
  const extra = weightageFaq(node);
  return extra ? [faqs[0], extra, ...faqs.slice(1)] : faqs;
}

function sectionTitle(topic: Node): string {
  const section = NODES.find((n) => n.id === topic.parent_id);
  return section?.title ?? "CAT";
}

// Years inside the archive's span that have no paper, as "1992 to 1995 and 2009 to 2016".
function missingYearRanges(): string {
  const have = new Set(PYQ_YEARS_COVERED);
  const first = PYQ_YEARS_COVERED[0];
  const last = PYQ_YEARS_COVERED[PYQ_YEARS_COVERED.length - 1];
  const ranges: string[] = [];
  let start: number | null = null;
  for (let year = first; year <= last + 1; year++) {
    const missing = year <= last && !have.has(year);
    if (missing && start === null) start = year;
    if (!missing && start !== null) {
      const end = year - 1;
      ranges.push(start === end ? `${start}` : `${start} to ${end}`);
      start = null;
    }
  }
  return joinTitles(ranges);
}

function archiveGapSentence(): string {
  const gaps = missingYearRanges();
  return gaps ? `It has no paper for ${gaps}.` : "It has a paper for every year in that span.";
}

const PRACTICE_TOTALS = `${HOME_COUNTS.practiceQuestions}+ practice questions across ${HOME_COUNTS.practiceChapters} chapters`;
const PYQ_TOTALS = `${HOME_COUNTS.pyqPapers} official past papers (${PYQ_YEAR_RANGE})`;

function practiceAnswer(title: string): string {
  return `Learn the method from the lessons first, then test it on the chapter practice questions (${PRACTICE_TOTALS}). Finish with the ${PYQ_TOTALS} to see how CAT frames ${title} alongside other topics.`;
}

function lessonsAnswer(title: string, links: number): string {
  const lead =
    links > 0
      ? `StudyNaksha lists ${plural(links, "free video and article link")} for ${title}, on this page.`
      : `StudyNaksha has no lesson links for ${title} yet and is still adding them.`;
  return `${lead} ${SIGN_IN_NOTE}`;
}

export function buildTopicAnchor(topic: Node): CitationAnchorContent {
  const subtopics = subtopicsOf(topic.id);
  const titles = subtopics.map((s) => s.title);
  const links = lessonLinkCount([topic.id, ...subtopics.map((s) => s.id)]);
  const section = sectionTitle(topic);
  const first = titles[0];
  if (!first) throw new Error(`Topic "${topic.title}" has no subtopics to describe`);

  const overview =
    `${topic.title} is a topic in the ${section} section of CAT. StudyNaksha splits it into ${plural(titles.length, "subtopic")} in study order` +
    `${titles.length > 1 ? `, from ${first} to ${titles[titles.length - 1]}` : ""}, ` +
    `with ${plural(links, "free video and article link")} and no sign-up to read them. ` +
    `${titles.length > 1 ? `Start with ${first}, then follow the sequence.` : `Start with ${first}.`}`;

  return {
    heading: `${topic.title} for CAT at a glance`,
    overview,
    links: [PRACTICE_LINK, PYQ_LINK],
    faqs: withWeightage(topic, [
      {
        question: `Which ${topic.title} subtopics does StudyNaksha cover?`,
        answer: `${topic.title} has ${plural(titles.length, "subtopic")}, in study order: ${joinTitles(titles)}.`,
      },
      {
        question: `Where should I start with ${topic.title} for CAT?`,
        answer: `Start with ${first} and follow the StudyNaksha sequence. Each subtopic page lists its free lessons and links to the next.`,
      },
      {
        question: `Do I need an account to study ${topic.title}?`,
        answer: SIGN_IN_NOTE,
      },
      {
        question: `How should I practise ${topic.title} for CAT?`,
        answer: practiceAnswer(topic.title),
      },
    ]),
  };
}

export function buildSubtopicAnchor(subtopic: Node, topic: Node): CitationAnchorContent {
  const siblings = subtopicsOf(topic.id);
  const index = siblings.findIndex((s) => s.id === subtopic.id);
  if (index < 0) throw new Error(`Subtopic "${subtopic.title}" is not under topic "${topic.title}"`);
  const prev = siblings[index - 1];
  const next = siblings[index + 1];
  const links = lessonLinkCount([subtopic.id]);
  const section = sectionTitle(topic);
  const description = DESCRIPTIONS.find((d) => d.parent_id === subtopic.id)?.text;

  const lessons =
    links > 0
      ? `StudyNaksha lists ${plural(links, "free video and article link")} for it, open without sign-up.`
      : "StudyNaksha is still adding lesson links for it.";
  const order = prev
    ? `It follows ${prev.title} in the sequence${next ? `, before ${next.title}` : ""}.`
    : `It opens the ${topic.title} sequence${next ? `, before ${next.title}` : ""}.`;

  const overview = `${subtopic.title} is subtopic ${index + 1} of ${siblings.length} in ${topic.title}, part of the ${section} section of CAT. ${lessons} ${order} Then practise it on questions and past papers.`;

  const whatItIs = description
    ? `${sentence(description)} On StudyNaksha it is subtopic ${index + 1} of ${siblings.length} in ${topic.title}.`
    : `${subtopic.title} is subtopic ${index + 1} of ${siblings.length} in ${topic.title}, in the ${section} section of CAT.`;

  const before = prev
    ? `${prev.title} comes just before it in the StudyNaksha sequence, so study that first. This is the site's recommended order, not an official CAT prerequisite.`
    : `${subtopic.title} opens the ${topic.title} sequence, so it needs no earlier subtopic from this topic.`;

  return {
    heading: `${subtopic.title} for CAT at a glance`,
    overview,
    links: [{ href: `${LEARN_INDEX}/${toSlug(topic.title)}`, label: `All ${topic.title} topics` }, PRACTICE_LINK, PYQ_LINK],
    faqs: withWeightage(subtopic, [
      { question: `What is ${subtopic.title} in CAT?`, answer: whatItIs },
      { question: `What should I study before ${subtopic.title}?`, answer: before },
      { question: `Where are the free ${subtopic.title} lessons?`, answer: lessonsAnswer(subtopic.title, links) },
      { question: `How do I practise ${subtopic.title} for CAT?`, answer: practiceAnswer(subtopic.title) },
    ]),
  };
}

function questionSplit(sections: PyqAnchorInput["sections"]): { total: number; split: string } {
  return {
    total: sections.reduce((sum, s) => sum + s.questionCount, 0),
    split: sections.map((s) => `${s.name} ${s.questionCount}`).join(", "),
  };
}

export function buildPyqAnchor({ searchName, sections }: PyqAnchorInput): CitationAnchorContent {
  const { total, split } = questionSplit(sections);

  const overview =
    `This is the solved ${searchName} paper on StudyNaksha: ${plural(total, "question")} (${split}), each with its answer key and a worked explanation. ` +
    `Read it free without an account, or take it as a timed mock after signing in. It is one of ${PYQ_TOTALS}.`;

  return {
    heading: `About the ${searchName} paper`,
    overview,
    links: [SYLLABUS_LINK, PRACTICE_LINK, PYQ_LINK],
    faqs: [
      {
        question: `What is included in the ${searchName} paper on this page?`,
        answer: `All ${plural(total, "question")} (${split}), each with its answer key and a worked explanation, so you can answer and check as you read.`,
      },
      {
        question: `Can I read the ${searchName} solutions without signing in?`,
        answer: `Yes. Reading the paper, answering and checking solutions needs no account. Google sign-in is needed only to take the paper as a timed mock, which saves your result to your profile.`,
      },
      {
        question: "Which CAT years and slots does StudyNaksha have?",
        answer: `StudyNaksha has ${PYQ_TOTALS}. ${archiveGapSentence()}`,
      },
      {
        question: `How do I use the ${searchName} paper alongside the syllabus?`,
        answer: `Mark the questions you missed, then open the matching topic in the syllabus and video lessons and drill it on the chapter practice questions (${PRACTICE_TOTALS}).`,
      },
    ],
  };
}

const XAT_TOTALS = `${plural(XAT_PAPERS.length, "XAT paper")} (${XAT_EARLIEST_YEAR} to ${XAT_LATEST_YEAR})`;

// XAT's own copy: CAT's speaks of slots and the CAT archive, and XAT's mock runs on XAT's clock and marking.
export function buildXatPyqAnchor({ searchName, sections, examYear, explained }: XatPyqAnchorInput): CitationAnchorContent {
  const { total, split } = questionSplit(sections);
  const solution = explained ? "its answer key and a worked explanation" : "its answer key";
  const rules = xatRulesFor(examYear);

  const overview =
    `This is the ${searchName} paper on StudyNaksha: ${plural(total, "question")} (${split}), each with ${solution}. ` +
    `It is Part 1 of the paper XLRI set; General Knowledge is not included. Read it free, or sign in for a timed mock. It is one of ${XAT_TOTALS}.`;

  return {
    heading: `About the ${searchName} paper`,
    overview,
    links: XAT_LINKS,
    faqs: [
      {
        question: `What is included in the ${searchName} paper on this page?`,
        answer: `All ${plural(total, "question")} of Part 1 (${split}), each with ${solution}, so you can answer and check as you read. General Knowledge is not included.`,
      },
      ...(rules
        ? [
            {
              question: `How was the ${searchName} paper marked?`,
              answer: `Part 1 ran for ${rules.part1Minutes} minutes across the three sections, with ${xatMarkingLine(rules.marking)}. General Knowledge carried no negative marks.`,
            },
          ]
        : []),
      {
        question: `Can I read the ${searchName} paper without signing in?`,
        answer:
          "Yes. Reading the paper, answering and checking the answers needs no account. Google sign-in is needed only to take the paper as a timed mock, on one clock for the three sections and marked the XAT way, which saves your result to your profile.",
      },
      {
        question: "Which XAT years does StudyNaksha have?",
        answer: `StudyNaksha has ${XAT_TOTALS}, one a year, each with its Verbal & Logical Ability, Decision Making, and Quantitative Ability & Data Interpretation sections.`,
      },
    ],
  };
}

const WEIGHTAGE_RUNNERS_UP = 2;

// An "All X" topic holds the subtopics under it, so a ranking that lists one beside its own subtopic double-counts.
function overlapNote(topics: { name: string }[]): string {
  return topics.some((t) => t.name.startsWith("All ")) ? 'An "All" entry includes the subtopics under it, so some counts overlap.' : "";
}

export function buildWeightageAnchor({ years, papers, sections }: WeightageAnchorInput): CitationAnchorContent {
  const range = `${years[0]} to ${years[years.length - 1]}`;
  const span = `the ${papers} CAT papers from ${range}`;
  const leaders = sections.map((s) => ({ ...s, top: s.topics[0] }));
  const sizes = joinTitles(leaders.map((s, i) => (i === 0 ? `${s.label} had ${s.questions} questions` : `${s.label} ${s.questions}`)));
  const tops = joinTitles(leaders.map((s) => `${s.top.name} (${s.top.questions}) in ${s.label}`));

  const overview = `Across ${span}, ${sizes}. The most-tagged entry in each table was ${tops}. An "All" entry includes its subtopics, so entries overlap. Counts are a record, not a forecast.`;

  const mostTagged = (s: (typeof leaders)[number]): AnchorFaq => {
    const next = s.topics.slice(1, 1 + WEIGHTAGE_RUNNERS_UP).map((t) => `${t.name} (${t.questions})`);
    return {
      question: `Which ${s.label} topic has the most questions in CAT?`,
      answer: [
        `Across ${span}, the most-tagged ${s.label} entry was ${s.top.name}, on ${s.top.questions} of the ${s.questions} ${s.label} questions, followed by ${joinTitles(next)}.`,
        overlapNote(s.topics.slice(0, 1 + WEIGHTAGE_RUNNERS_UP)),
      ]
        .filter(Boolean)
        .join(" "),
    };
  };

  const last = leaders[leaders.length - 1];
  return {
    heading: "CAT topic-wise weightage at a glance",
    overview,
    links: [SYLLABUS_LINK, { href: PYQ_TOPIC_PRACTICE, label: "Past-paper questions by topic" }, PYQ_LINK],
    faqs: [
      ...leaders.slice(0, 2).map(mostTagged),
      {
        question: `How many ${last.top.name} questions appear in a CAT paper?`,
        answer: `${last.top.name} had ${last.top.questions} questions across ${span}, about ${Math.round(last.top.questions / papers)} a paper. Each paper is a different question set, so the number moves from year to year.`,
      },
      {
        question: "Can I use topic weightage to predict the next CAT?",
        answer: `No. These counts only record what past papers contained: questions tagged by topic in ${span}, with each slot counted. They show where practice time has gone, not what the next paper will ask.`,
      },
    ],
  };
}

const TOPIC_CHILDREN_LISTED = 3;

// "6 (Slot 1: 2, Slot 2: 3, Slot 3: 1)", or the bare count for a year with one paper.
function yearBreakdown(papers: PyqTopicAnchorInput["years"][number]["papers"], total: number): string {
  if (papers.length <= 1 || papers.some((p) => p.examSlot === null)) return `${total}`;
  return `${total} (${papers.map((p) => `Slot ${p.examSlot}: ${p.count}`).join(", ")})`;
}

// "2023 had the most: 9 questions across its 3 papers", or "2019 and 2022 had the most, 4 each".
function yearsWith(rows: PyqTopicAnchorInput["years"], total: number, superlative: string): string {
  const matching = rows.filter((r) => r.total === total).sort((a, b) => a.year - b.year);
  if (matching.length === 1) {
    const [only] = matching;
    const across = only.papers.length > 1 ? ` across its ${plural(only.papers.length, "paper")}` : "";
    return `${only.year} had the ${superlative}: ${plural(total, "question")}${across}.`;
  }
  return `${joinTitles(matching.map((r) => String(r.year)))} had the ${superlative}, ${total} each.`;
}

export function buildPyqTopicAnchor({ name, exam, years, parent, children = [], links }: PyqTopicAnchorInput): CitationAnchorContent {
  const { first, last, total, papers } = pyqTopicSpan(years);
  const span = years.filter((y) => y.year >= first && y.year <= last);
  const range = first === last ? `${first}` : `${first} to ${last}`;
  const latest = years[0];
  const latestPapers = `The ${latest.year} ${latest.papers.length === 1 ? "paper" : "papers"}`;
  const latestCount = latest.total === 0 ? "none" : yearBreakdown(latest.papers, latest.total);
  const rate = perPaperRate(total, papers);

  const overview =
    `${exam} asked ${plural(total, "question")} on ${name} in its ${plural(papers, "paper")} from ${range}, ${rate}. ` +
    `${latestPapers} had ${latestCount}. ` +
    `Every one is here, newest paper first, with its ${PYQ_TOPIC_SOLUTION_NOUN} folded under it, free to read without an account.`;

  const most = Math.max(...span.map((y) => y.total));
  const fewest = Math.min(...span.map((y) => y.total));
  const slotsVary = new Set(span.map((y) => y.papers.length)).size > 1;

  const howMany: AnchorFaq = {
    question: `How many ${name} questions come in ${exam}?`,
    answer: `${plural(total, "question")} across the ${plural(papers, `${exam} paper`)} from ${range}, ${rate}. ${latestPapers} had ${latestCount}. Each paper is a different question set, so the number moves from year to year.`,
  };
  const whichYear: AnchorFaq = {
    question: `Which ${exam} year had the most ${name} questions?`,
    answer: [
      yearsWith(span, most, "most"),
      most === fewest ? "" : yearsWith(span, fewest, "fewest"),
      slotsVary ? "Some years had two slots and others three, so a year's total is not a per-paper count." : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
  const solutions: AnchorFaq = {
    question: `Are the answers and solutions to these ${name} questions included?`,
    answer: `Yes. Every question shows its options, and its answer key and, where one exists, a worked explanation sit folded under it. Answer first, then open it to check. Reading and answering need no account.`,
  };

  const ranked = [...children].sort((a, b) => b.total - a.total).slice(0, TOPIC_CHILDREN_LISTED);
  const relation: AnchorFaq | null = ranked.length
    ? {
        question: `Which ${name} topics come up most in ${exam}?`,
        answer: `From ${range}: ${joinTitles(ranked.map((c) => `${c.name} (${c.total})`))}. A question can carry more than one topic tag, so these counts can overlap.`,
      }
    : parent && parent.total > 0
      ? {
          question: `How much of ${exam} ${parent.name} is ${name}?`,
          answer: `${total} of the ${parent.total} ${parent.name} questions in the papers from ${years[years.length - 1].year} to ${years[0].year}, about ${Math.round((total / parent.total) * 100)}%. A question can carry more than one topic tag.`,
        }
      : null;

  return {
    heading: `${name} in ${exam} at a glance`,
    overview,
    links,
    faqs: [howMany, whichYear, ...(relation ? [relation] : []), solutions],
  };
}
