// ConceptBehind — the revision-note rules a past-paper question leans on, inside its explanation, each linked to its notes
import Link from "next/link";
import type { RuleLink } from "../../models/revision";
import { inlineTex } from "../../lib/revisionPresentation";
import MathText from "../../daily-dose/challenge/components/MathText";

export default function ConceptBehind({ concepts }: { concepts: RuleLink[] | undefined }) {
  if (!concepts || concepts.length === 0) return null;

  return (
    <div className="nk-concept">
      <p className="nk-concept__label">Concept behind</p>
      <ul className="nk-concept__list">
        {concepts.map((concept) => (
          <li key={concept.id} className="nk-concept__item">
            {/* A learning page carries the whole roadmap, so it is fetched on click, not on sight. */}
            <Link href={concept.href} prefetch={false} className="nk-concept__title">
              {concept.title}
            </Link>
            <span className="nk-concept__body">{concept.body}</span>
            {concept.formula && (
              <span className="nk-concept__formula">
                <MathText text={inlineTex(concept.formula)} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
