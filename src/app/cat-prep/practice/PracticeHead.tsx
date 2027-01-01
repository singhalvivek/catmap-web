// PracticeHead — the header band every practice page shares: crumbs, the section's line bullet, title, updated line, one meta line
import Link from "next/link";
import type { ReactNode } from "react";
import ContentUpdated from "@/app/components/ContentUpdated";
import LineBullet from "@/app/components/LineBullet";
import { CONTENT_DATES, type ContentDates } from "@/constants/contentDates";
import { LEARN_INDEX, PRACTICE_INDEX } from "@/constants/routes";

type Crumb = { label: string; href?: string };

const PRACTICE_CRUMB: Crumb = { label: "Practice", href: PRACTICE_INDEX };

export default function PracticeHead({
  crumbs,
  parent = PRACTICE_CRUMB,
  title,
  meta,
  subjectId,
  bullet,
  dates = CONTENT_DATES.practice,
}: {
  /** Crumbs after "CAT Prep / <parent>". */
  crumbs: Crumb[];
  /** The crumb after "CAT Prep": Practice, or XAT papers for XAT's topic pages, which practice does not hold. */
  parent?: Crumb;
  title: string;
  meta: ReactNode;
  /** The section's data.json node id, for its line bullet; omitted on cross-section pages. */
  subjectId?: number;
  /** A bullet drawn in place of the section line's own, such as an XAT section riding a CAT line. */
  bullet?: ReactNode;
  /** The content group whose dates the updated line shows; the page's JSON-LD should use the same. */
  dates?: ContentDates;
}) {
  const trail: Crumb[] = [
    { label: "CAT Prep", href: LEARN_INDEX },
    parent,
    ...crumbs,
  ];

  return (
    <header className="nk-head">
      <div className="nk-head__inner">
        <nav aria-label="Breadcrumb">
          <ol className="nk-crumbs">
            {trail.map((crumb, i) => (
              <li key={`${crumb.label}-${i}`}>
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current={i === trail.length - 1 ? "page" : undefined}>{crumb.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        {/* The bullet sits beside the h1, not in it: inside, its "QA" ran into the heading's text
            ("QATime, Speed & Distance"). The crumbs already name the section. */}
        <div className="display nk-head__title">
          {bullet ?? (subjectId != null && <LineBullet subjectId={subjectId} size="lg" labelled={false} />)}
          <h1>{title}</h1>
        </div>
        <p className="nk-head__meta">{meta}</p>
        <ContentUpdated dates={dates} />
      </div>
    </header>
  );
}
