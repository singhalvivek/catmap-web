// RevisionNotes — server-rendered revision notes for one subtopic: summary, key formulas, and numbered rules with where each was asked
import type { Node } from "../../models/node";
import { askedIn, revisionForSubtopic } from "../../lib/revision";
import {
  REVISION_NOTES_ANCHOR,
  displayTex,
  ruleAnchorId,
} from "../../lib/revisionPresentation";
import { REVISION_FIRST_YEAR, REVISION_LAST_YEAR } from "@/constants/revision";
import RevisionNotesFrame from "./RevisionNotesFrame";
import AskedInRow from "./AskedInRow";

const TITLE_ID = `${REVISION_NOTES_ANCHOR}-title`;

export default function RevisionNotes({ subtopic, topic }: { subtopic: Node; topic: Node }) {
  const notes = revisionForSubtopic(subtopic.id);
  if (!notes) return null;

  return (
    <section id={REVISION_NOTES_ANCHOR} className="nk-reader__section nk-rev" aria-labelledby={TITLE_ID}>
      <RevisionNotesFrame titleId={TITLE_ID} subtopicId={subtopic.id}>
        {/* The printed sheet loses the reader's header, so it carries its own. */}
        <div className="nk-rev__print-head">
          <p className="nk-rev__print-title">{subtopic.title}: revision notes</p>
          <p className="nk-rev__print-source">
            {topic.title}, from CAT {REVISION_FIRST_YEAR}–{REVISION_LAST_YEAR} papers · StudyNaksha
          </p>
        </div>

        <p className="nk-rev__summary">{notes.summary}</p>

        {notes.formulas && notes.formulas.length > 0 && (
          <div className="nk-rev__formulas">
            {notes.formulas.map((formula, i) => (
              <p key={i} className="nk-rev__formula">
                {displayTex(formula)}
              </p>
            ))}
          </div>
        )}

        <ol className="nk-rev__rules">
          {notes.rules.map((rule) => (
            <li key={rule.id} id={ruleAnchorId(rule.id)} className="nk-rev__rule">
              <h4 className="nk-rev__rule-title">{rule.title}</h4>
              <p className="nk-rev__body">{rule.body}</p>
              {rule.formula && <p className="nk-rev__formula">{displayTex(rule.formula)}</p>}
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
              <AskedInRow asked={askedIn(rule.id)} />
            </li>
          ))}
        </ol>
      </RevisionNotesFrame>
    </section>
  );
}
