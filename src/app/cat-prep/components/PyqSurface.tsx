// PyqSurface — the Past papers tab's body on /cat-prep/pyq: how to use a paper, where the papers come from, the timetable, why sit them
import PyqPapersList from "./PyqPapersList";
import type { PyqPaperSummary } from "../models/pyq";
import { PYQ_HUB_SOURCE_LINE } from "@/constants/pyqSource";

export default function PyqSurface({
  papers,
  solvedByPaper,
}: {
  papers: PyqPaperSummary[];
  solvedByPaper: Parameters<typeof PyqPapersList>[0]["solvedByPaper"];
}) {
  return (
    <div>
      {/* The hero above already gives the count and the years, so this says only how a row works. */}
      <p className="nk-pp__intro">
        Read a paper at your own pace, with the answer and a worked explanation under every
        question, or take it as a timed mock, section by section, the way the exam runs.
      </p>
      <p className="nk-pp__source">
        <strong>Source.</strong> {PYQ_HUB_SOURCE_LINE}
      </p>

      <PyqPapersList papers={papers} solvedByPaper={solvedByPaper} />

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
