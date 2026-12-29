// RevisionNotesView — one subtopic's revision notes from props: summary, key formulas, numbered rules with where each was asked, and related rules
import type { SubtopicRevisionView } from "../../models/revision";
import { displayTex, ruleAnchorId } from "../../lib/revisionPresentation";
import { REVISION_FIRST_YEAR, REVISION_LAST_YEAR, REVISION_NOTES_ANCHOR } from "@/constants/revision";
import MathText from "../../daily-dose/challenge/components/MathText";
import RevisionNotesFrame from "./RevisionNotesFrame";
import AskedInRow from "./AskedInRow";
import RuleLinkList from "./RuleLinkList";

const TITLE_ID = `${REVISION_NOTES_ANCHOR}-title`;

export default function RevisionNotesView({
  notes,
  subtopicTitle,
  topicTitle,
}: {
  notes: SubtopicRevisionView;
  subtopicTitle: string;
  topicTitle: string;
}) {
  return (
    <section id={REVISION_NOTES_ANCHOR} tabIndex={-1} className="nk-reader__section nk-rev" aria-labelledby={TITLE_ID}>
      <RevisionNotesFrame titleId={TITLE_ID} subtopicId={notes.subtopicId}>
        {/* The printed sheet loses the reader's header, so it carries its own. */}
        <div className="nk-rev__print-head">
          <p className="nk-rev__print-title">{subtopicTitle}: revision notes</p>
          <p className="nk-rev__print-source">
            {topicTitle}, from CAT {REVISION_FIRST_YEAR}–{REVISION_LAST_YEAR} papers · StudyNaksha
          </p>
        </div>

        <p className="nk-rev__summary">{notes.summary}</p>

        {notes.formulas && notes.formulas.length > 0 && (
          <div className="nk-rev__formulas">
            {notes.formulas.map((formula, i) => (
              <p key={i} className="nk-rev__formula">
                <MathText text={displayTex(formula)} />
              </p>
            ))}
          </div>
        )}

        <ol className="nk-rev__rules">
          {notes.rules.map((rule) => (
            <li key={rule.id} id={ruleAnchorId(rule.id)} className="nk-rev__rule">
              <h4 className="nk-rev__rule-title">{rule.title}</h4>
              <p className="nk-rev__body">{rule.body}</p>
              {rule.formula && (
                <p className="nk-rev__formula">
                  <MathText text={displayTex(rule.formula)} />
                </p>
              )}
              {rule.example && (
                <p className="nk-rev__line">
                  <span className="nk-rev__tag">Example:</span> {rule.example}
                </p>
              )}
              {rule.trap && (
                <p className="nk-rev__line" data-kind="trap">
                  <span className="nk-rev__tag">Watch out:</span> {rule.trap}
                </p>
              )}
              <AskedInRow ruleId={rule.id} asked={rule.askedIn} />
            </li>
          ))}
        </ol>

        {notes.seeAlso.length > 0 && (
          <div className="nk-rev__see-also nk-concept">
            <h4 className="nk-concept__label">Also useful here</h4>
            <RuleLinkList links={notes.seeAlso} />
          </div>
        )}
      </RevisionNotesFrame>
    </section>
  );
}
