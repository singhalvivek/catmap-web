// RuleLinkList — revision rules as short linked entries (title, body, short formula), for "Concept behind" and "Also useful here"
import Link from "next/link";
import type { RuleLink } from "../../models/revision";
import { inlineTex } from "../../lib/revisionPresentation";
import MathText from "../../daily-dose/challenge/components/MathText";

export default function RuleLinkList({ links }: { links: RuleLink[] }) {
  return (
    <ul className="nk-concept__list">
      {links.map((link) => (
        <li key={link.id} className="nk-concept__item">
          {/* A learning page carries the whole roadmap, so it is fetched on click, not on sight. */}
          <Link href={link.href} prefetch={false} className="nk-concept__title">
            {link.title}
          </Link>
          <span className="nk-concept__body">{link.body}</span>
          {link.formula && (
            <span className="nk-concept__formula">
              <MathText text={inlineTex(link.formula)} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
