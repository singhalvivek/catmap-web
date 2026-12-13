// PracticeHead — the header band every practice page shares: crumbs, the section's line bullet, title, one meta line
import Link from "next/link";
import type { ReactNode } from "react";
import LineBullet from "@/app/components/LineBullet";
import { LEARN_INDEX, PRACTICE_INDEX } from "@/constants/routes";

type Crumb = { label: string; href?: string };

export default function PracticeHead({
  crumbs,
  title,
  meta,
  subjectId,
}: {
  /** Crumbs after "CAT Prep / Practice", which every practice page starts with. */
  crumbs: Crumb[];
  title: string;
  meta: ReactNode;
  /** The section's data.json node id, for its line bullet; omitted on cross-section pages. */
  subjectId?: number;
}) {
  const trail: Crumb[] = [
    { label: "CAT Prep", href: LEARN_INDEX },
    { label: "Practice", href: PRACTICE_INDEX },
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
        <h1 className="display nk-head__title">
          {subjectId != null && <LineBullet subjectId={subjectId} size="lg" />}
          <span>{title}</span>
        </h1>
        <p className="nk-head__meta">{meta}</p>
      </div>
    </header>
  );
}
