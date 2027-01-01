// PyqSurface — the Past papers tab's body for one exam (CAT on /cat-prep/pyq, XAT on /cat-prep/xat-pyq): a CAT/XAT switch, the exam's topic picker, its full papers with their source, why sit them
import type { ReactNode } from "react";
import Link from "next/link";
import PyqPapersList from "./PyqPapersList";
import type { PyqExam, PyqPaperSummary } from "../models/pyq";
import { PYQ_HUB_SOURCE_LINE, XAT_HUB_SOURCE_LINE } from "@/constants/pyqSource";
import { PYQ_EXAMS } from "@/constants/pyqPapers";
import { PYQ_HUB_PATH, PYQ_TOPIC_PICKER_PATH } from "@/constants/routes";

const PAPERS_HEADING_ID = "pyq-papers";

/** The hero above already gives the count and the years, so the intro says only how a row works. */
const EXAM_COPY: Record<PyqExam, { intro: ReactNode; source: string }> = {
  CAT: {
    intro: (
      <>
        Read a paper at your own pace, with the answer and a worked explanation under every question, or take it as a
        timed mock, section by section, the way the exam runs.
      </>
    ),
    source: PYQ_HUB_SOURCE_LINE,
  },
  XAT: {
    intro: (
      <>
        Each paper&apos;s Verbal &amp; Logical Ability, Decision Making, and Quantitative Ability &amp; Data
        Interpretation sections, with an answer and a worked explanation under every question. Read one at your own
        pace, or take it as a timed mock on XAT&apos;s own clock and marking.
      </>
    ),
    source: XAT_HUB_SOURCE_LINE,
  },
};

export default function PyqSurface({
  exam,
  papers,
  solvedByPaper,
  topicPicker = null,
  catAppendix = null,
}: {
  exam: PyqExam;
  papers: PyqPaperSummary[];
  solvedByPaper: Parameters<typeof PyqPapersList>[0]["solvedByPaper"];
  /** The exam's topic picker, server-fed with its counts; it submits to the exam's picker page. */
  topicPicker?: ReactNode;
  /** Server-rendered content that closes the CAT list: the format history. */
  catAppendix?: ReactNode;
}) {
  const copy = EXAM_COPY[exam];

  return (
    <div>
      {/* Each exam's papers are a page of their own; this is the way across, at the top of both. */}
      <nav className="nk-pp-exams" aria-label="Exam">
        {PYQ_EXAMS.map((e) => (
          <Link
            key={e}
            href={PYQ_HUB_PATH[e]}
            className="ed-chip"
            data-selected={e === exam}
            aria-current={e === exam ? "page" : undefined}
          >
            {e} papers
          </Link>
        ))}
      </nav>

      {topicPicker && (
        <section className="nk-pp-block" aria-labelledby="pyq-by-topic">
          <h2 id="pyq-by-topic" className="display nk-pp__why-title">
            Practise by topic
          </h2>
          <p className="nk-pp__intro">
            Pick a topic and the years for every {exam} question on it, with the answer and explanation after each one.{" "}
            <Link href={PYQ_TOPIC_PICKER_PATH[exam]}>Every {exam} topic&apos;s count, year by year</Link> is on its own
            page.
          </p>
          {/* Closed until asked for, so the papers stay near the top; a <details> needs no script to open. */}
          <details className="nk-pp-topics">
            <summary className="ed-btn nk-pp-old__toggle" data-weight="secondary">
              <span className="nk-pp-topics__show">Choose a topic and years</span>
              <span className="nk-pp-topics__hide">Hide the topic picker</span>
            </summary>
            <div className="nk-pp-topics__body">{topicPicker}</div>
          </details>
        </section>
      )}

      <section className="nk-pp-block" aria-labelledby={PAPERS_HEADING_ID}>
        <h2 id={PAPERS_HEADING_ID} className="display nk-pp__why-title nk-pp-block__title">
          Full papers
        </h2>
        <p className="nk-pp__intro">{copy.intro}</p>
        <p className="nk-pp__source">
          <strong>Source.</strong> {copy.source}
        </p>

        <PyqPapersList papers={papers.filter((p) => p.exam === exam)} solvedByPaper={solvedByPaper} />
        {exam === "CAT" && catAppendix}
      </section>

      <section className="nk-pp__why" aria-labelledby="pyq-why">
        <h2 id="pyq-why" className="display nk-pp__why-title">
          Why sit the real papers
        </h2>
        <div className="nk-read">
          <p>
            Coaching material prepares you for the syllabus; the official papers prepare you for
            the exam. Only they show the question style and difficulty the paper setters actually
            use, and across a range of years you can see which topics and question types keep
            coming back.
          </p>
          <p>
            Sitting a full paper under the clock also trains what topic drills cannot: focus for the
            whole length of the exam, pacing across sections, and knowing when to leave a question. Your
            score on a timed paper is the most honest read on where you stand, early enough to change course.
          </p>
        </div>
      </section>
    </div>
  );
}
