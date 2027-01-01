// PyqSurface — the Past papers tab's body for one exam (CAT on /cat-prep/pyq, XAT on /cat-prep/xat-pyq): how to use a paper, where the papers come from, the list, a link to the other exam's papers, why sit them
import type { ReactNode } from "react";
import Link from "next/link";
import PyqPapersList from "./PyqPapersList";
import type { PyqExam, PyqPaperSummary } from "../models/pyq";
import { PYQ_HUB_SOURCE_LINE, XAT_HUB_SOURCE_LINE } from "@/constants/pyqSource";
import { XAT_EARLIEST_YEAR, XAT_LATEST_YEAR } from "@/constants/pyqPapers";
import { PYQ_HUB_PATH } from "@/constants/routes";

/** The hero above already gives the count and the years, so the intro says only how a row works. */
const EXAM_COPY: Record<PyqExam, { intro: ReactNode; source: string; other: ReactNode }> = {
  CAT: {
    intro: (
      <>
        Read a paper at your own pace, with the answer and a worked explanation under every question, or take it as a
        timed mock, section by section, the way the exam runs.
      </>
    ),
    source: PYQ_HUB_SOURCE_LINE,
    other: (
      <>
        Preparing for XAT too? The <Link href={PYQ_HUB_PATH.XAT}>XAT papers from {XAT_EARLIEST_YEAR} to {XAT_LATEST_YEAR}</Link>{" "}
        have a page of their own, with Decision Making, the section CAT does not have.
      </>
    ),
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
    other: (
      <>
        Preparing for CAT too? The <Link href={PYQ_HUB_PATH.CAT}>CAT papers</Link> are on their own page, each with
        solutions and a timed mock.
      </>
    ),
  },
};

export default function PyqSurface({
  exam,
  papers,
  solvedByPaper,
  catAppendix = null,
}: {
  exam: PyqExam;
  papers: PyqPaperSummary[];
  solvedByPaper: Parameters<typeof PyqPapersList>[0]["solvedByPaper"];
  /** Server-rendered content that closes the CAT list: the format history. */
  catAppendix?: ReactNode;
}) {
  const copy = EXAM_COPY[exam];

  return (
    <div>
      <p className="nk-pp__intro">{copy.intro}</p>
      <p className="nk-pp__source">
        <strong>Source.</strong> {copy.source}
      </p>

      <PyqPapersList papers={papers.filter((p) => p.exam === exam)} solvedByPaper={solvedByPaper} />
      {exam === "CAT" && catAppendix}

      <p className="nk-pp__other">{copy.other}</p>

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
