// PyqPaperFacts — a paper's facts at the top of its page: questions (and CAT's question types) per section, date or duration, marking and where the paper comes from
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
import { xatExamDateLabel, xatMarkingLine, xatRulesFor } from "@/constants/xatRules";
import { pyqSectionPath } from "@/constants/routes";
import { countQuestionTypes, letterFromIndex } from "@/lib/pyqPresentation";

const TITLE_ID = "pp-facts-title";

const MARKING = `+${CAT_MARKS.correct} for a right answer, −${Math.abs(CAT_MARKS.wrongMcq)} for a wrong MCQ, ${CAT_MARKS.wrongTita} for a wrong TITA or a question left out`;

type Fact = { term: string; detail: string };

function catFacts(paper: PyqSolvedPaper, currentPattern: boolean): Fact[] {
  const era = catFormatEraFor(paper.examYear);
  return [
    { term: "Exam", detail: pyqPaperLabel(paper) },
    // Since 2015 each section has its own equal, fixed time block (catFormatHistory).
    ...(era
      ? [{ term: "Duration", detail: `${era.minutes} minutes${currentPattern ? `, ${era.minutes / era.sectionCount} per section` : ""}` }]
      : []),
    ...(currentPattern
      ? [
          { term: "Marking", detail: MARKING },
          { term: "TITA", detail: "Type in the answer: no options to choose from" },
        ]
      : []),
  ];
}

// XAT times its three sections as one block, so there is no per-section time to show.
function xatFacts(paper: PyqSolvedPaper): Fact[] {
  const rules = xatRulesFor(paper.examYear);
  if (!rules) return [{ term: "Exam", detail: pyqPaperLabel(paper) }];
  return [
    { term: "Exam", detail: `${pyqPaperLabel(paper)}, held on ${xatExamDateLabel(rules)}` },
    { term: "Duration", detail: `${rules.part1Minutes} minutes for the three sections together` },
    { term: "Marking", detail: xatMarkingLine(rules.marking) },
    { term: "Options", detail: `${rules.options} on every question, A to ${letterFromIndex(rules.options - 1)}` },
  ];
}

/** `linkSections` is off in the print view, where a link is only ink. */
export default function PyqPaperFacts({ paper, linkSections = true }: { paper: PyqSolvedPaper; linkSections?: boolean }) {
  const sections = paper.sections.filter((s) => s.questions.length > 0);
  // Before 2009 the papers had no TITA questions, and the few the scrape marked TITA are errors
  // (planning/P009), so the type split is shown only for the current pattern. The same line
  // decides duration per section and the marking: CAT_MARKS is today's scheme, not 2008's.
  // XAT asks only multiple-choice questions, so it has no type split either.
  const isXat = paper.exam === "XAT";
  const currentPattern = !isXat && paper.examYear > OLD_PATTERN_LAST_YEAR;
  const facts = isXat ? xatFacts(paper) : catFacts(paper, currentPattern);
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
          {facts.map((f) => (
            <div key={f.term}>
              <dt>{f.term}</dt>
              <dd>{f.detail}</dd>
            </div>
          ))}
        </dl>
        <p className="nk-pp-facts__source">
          <strong>Source.</strong> {pyqSourceLine(paper)}
        </p>
      </div>
    </section>
  );
}
