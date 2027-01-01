// PyqSurface — the Past papers tab's body on /cat-prep/pyq: the CAT papers and then the XAT papers, each with how to use them and where they come from, then why sit them
import type { ReactNode } from "react";
import PyqPapersList from "./PyqPapersList";
import type { PyqExam, PyqPaperSummary } from "../models/pyq";
import { PYQ_HUB_SOURCE_LINE, XAT_HUB_SOURCE_LINE } from "@/constants/pyqSource";
import { XAT_EARLIEST_YEAR, XAT_LATEST_YEAR } from "@/constants/pyqPapers";

const EXAM_SECTION_ID: Record<PyqExam, string> = { CAT: "cat-papers", XAT: "xat-papers" };

export default function PyqSurface({
  papers,
  solvedByPaper,
  catAppendix = null,
}: {
  papers: PyqPaperSummary[];
  solvedByPaper: Parameters<typeof PyqPapersList>[0]["solvedByPaper"];
  /** Server-rendered content that closes the CAT section: the format history. */
  catAppendix?: ReactNode;
}) {
  const catPapers = papers.filter((p) => p.exam === "CAT");
  const xatPapers = papers.filter((p) => p.exam === "XAT");

  return (
    <div>
      {/* The CAT list runs to dozens of rows, so the XAT papers below it get a way in from the top. */}
      <nav className="nk-pp-jump" aria-label="Jump to an exam">
        <span className="nk-pp-jump__label">Exams</span>
        <div className="nk-pp-jump__list">
          <a href={`#${EXAM_SECTION_ID.CAT}`} className="nk-pp-jump__link">
            CAT, {catPapers.length} papers
          </a>
          <a href={`#${EXAM_SECTION_ID.XAT}`} className="nk-pp-jump__link">
            XAT, {xatPapers.length} papers
          </a>
        </div>
      </nav>

      <section className="nk-pp-exam" aria-labelledby={EXAM_SECTION_ID.CAT}>
        <h2 id={EXAM_SECTION_ID.CAT} className="display nk-pp-exam__title">
          CAT papers
        </h2>
        <p className="nk-pp__intro">
          Read a paper at your own pace, with the answer and a worked explanation under every
          question, or take it as a timed mock, section by section, the way the exam runs.
        </p>
        <p className="nk-pp__source">
          <strong>Source.</strong> {PYQ_HUB_SOURCE_LINE}
        </p>

        <PyqPapersList papers={catPapers} solvedByPaper={solvedByPaper} />
        {catAppendix}
      </section>

      <section className="nk-pp-exam" aria-labelledby={EXAM_SECTION_ID.XAT}>
        <h2 id={EXAM_SECTION_ID.XAT} className="display nk-pp-exam__title">
          XAT papers
        </h2>
        <p className="nk-pp__intro">
          XLRI&apos;s XAT from {XAT_EARLIEST_YEAR} to {XAT_LATEST_YEAR}: each paper&apos;s Verbal &amp; Logical
          Ability, Decision Making, and Quantitative Ability &amp; Data Interpretation sections, with an
          answer and a worked explanation under every question, or as a timed mock on XAT&apos;s own clock and marking.
          Decision Making is the section CAT does not have.
        </p>
        <p className="nk-pp__source">
          <strong>Source.</strong> {XAT_HUB_SOURCE_LINE}
        </p>

        <PyqPapersList papers={xatPapers} solvedByPaper={solvedByPaper} idPrefix="xat-" />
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
            Sitting a full paper under the clock also trains what topic drills cannot: two hours of
            focus, pacing across sections, and knowing when to leave a question. Your score on a
            timed paper is the most honest read on where you stand, early enough to change course.
          </p>
        </div>
      </section>
    </div>
  );
}
