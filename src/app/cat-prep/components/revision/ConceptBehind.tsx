// ConceptBehind — the revision-note rules a past-paper question leans on, inside its explanation, each linked to its notes
import type { RuleLink } from "../../models/revision";
import RuleLinkList from "./RuleLinkList";

export default function ConceptBehind({ concepts }: { concepts: RuleLink[] | undefined }) {
  if (!concepts || concepts.length === 0) return null;

  return (
    <div className="nk-concept">
      <p className="nk-concept__label">Concept behind</p>
      <RuleLinkList links={concepts} />
    </div>
  );
}
