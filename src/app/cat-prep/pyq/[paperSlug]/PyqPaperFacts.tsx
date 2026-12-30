// PyqPaperFacts — a paper's facts at the top of its page: questions and question types per section, duration, marking and where the paper comes from
import Link from "next/link";
import type { PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import {
  OLD_PATTERN_LAST_YEAR,
  PYQ_SECTION_PAGES,
  hasSectionPages,
  pyqPaperLabel,
  pyqPaperSearchName,
} from "@/constants/pyqPapers";
import { CAT_MARKS, catFormatEraFor } from "@/constants/catFormatHistory";
import { pyqSourceLine } from "@/constants/pyqSource";
import { pyqSectionPath } from "@/constants/routes";
import { countQuestionTypes } from "@/lib/pyqPresentation";

const TITLE_ID = "pp-facts-title";

const MARKING = `+${CAT_MARKS.correct} for a right answer, −${Math.abs(CAT_MARKS.wrongMcq)} for a wrong MCQ, ${CAT_MARKS.wrongTita} for a wrong TITA or a question left out`;

/** `linkSections` is off in the print view, where a link is only ink. */
export default function PyqPaperFacts({ paper, linkSections = true }: { paper: PyqSolvedPaper; linkSections?: boolean }) {
  const sections = paper.sections.filter((s) => s.questions.length > 0);
  // Before 2009 the papers had no TITA questions, and the few the scrape marked TITA are errors
  // (planning/P009), so the type split is shown only for the current pattern. The same line
  // decides duration per section and the marking: CAT_MARKS is today's scheme, not 2008's.
  const currentPattern = paper.examYear > OLD_PATTERN_LAST_YEAR;
  const era = catFormatEraFor(paper.examYear);
  const all = sections.flatMap((s) => s.questions);
  const total = countQuestionTypes(all);
  const sectionLinks = linkSections && hasSectionPages(paper);

  return (
    <section className="nk-pp-facts" aria-labelledby={TITLE_ID}>
      <div className="nk-pp-facts__inner">
        <h2 id={TITLE_ID} className="nk-pp-facts__title">
          {pyqPaperSearchName(paper)} at a glance
        </h2>
        <div className="nk-pp-facts__scroll" role="region" aria-labelledby={TITLE_ID} tabIndex={0}>
          <table className="np-topic-index__table nk-pp-facts__table">
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col">Questions</th>
                {currentPattern && (
                  <>
                    <th scope="col">MCQ</th>
                    <th scope="col">TITA</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => {
                const types = countQuestionTypes(s.questions);
                const page = PYQ_SECTION_PAGES[s.name];
                return (
                  <tr key={s.name}>
                    <th scope="row">
                      {sectionLinks ? <Link href={pyqSectionPath(paper.paperSlug, page.slug)}>{page.name}</Link> : page.name}
                    </th>
                    <td>{s.questions.length}</td>
                    {currentPattern && (
                      <>
                        <td>{types.mcq}</td>
                        <td>{types.tita}</td>
                      </>
                    )}
                  </tr>
                );
              })}
              <tr className="nk-pp-facts__total">
                <th scope="row">Total</th>
                <td>{all.length}</td>
                {currentPattern && (
                  <>
                    <td>{total.mcq}</td>
                    <td>{total.tita}</td>
                  </>
                )}
              </tr>
            </tbody>
          </table>
        </div>
        <dl className="nk-pp-facts__list">
          <div>
            <dt>Exam</dt>
            <dd>{pyqPaperLabel(paper)}</dd>
          </div>
          {era && (
            <div>
              <dt>Duration</dt>
              <dd>
                {era.minutes} minutes
                {/* Since 2015 each section has its own equal, fixed time block (catFormatHistory). */}
                {currentPattern && `, ${era.minutes / era.sectionCount} per section`}
              </dd>
            </div>
          )}
          {currentPattern && (
            <div>
              <dt>Marking</dt>
              <dd>{MARKING}</dd>
            </div>
          )}
          {currentPattern && (
            <div>
              <dt>TITA</dt>
              <dd>Type in the answer: no options to choose from</dd>
            </div>
          )}
        </dl>
        <p className="nk-pp-facts__source">
          <strong>Source.</strong> {pyqSourceLine(paper)}
        </p>
      </div>
    </section>
  );
}
