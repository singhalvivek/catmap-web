// PyqPaperReader — a paper (or one of its sections) on one page, a section switcher above it, every question answerable
"use client";

import { useRef } from "react";
import Link from "next/link";
import type { PyqSolvedPaper } from "@/app/cat-prep/models/pyq";
import { usePracticeProgress } from "@/app/cat-prep/lib/usePracticeProgress";
import { useMathJax } from "@/app/cat-prep/lib/useMathJax";
import PyqQuestionList from "@/app/cat-prep/components/PyqQuestionList";
import { PRACTICE_FEATURE, type PracticeFeature } from "@/constants/analyticsEvents";
import LineBullet from "@/app/components/LineBullet";
import Scroller from "@/app/components/Scroller";
import { PYQ_INDEX } from "@/constants/routes";
import { PYQ_SECTION_SUBJECT_ID } from "../pyqSections";

function sectionAnchor(name: string): string {
  return `section-${name.toLowerCase()}`;
}

const ALL_PAPERS = { href: PYQ_INDEX, label: "All papers" };

/** A section page passes the paper with that one section, `back` to the full paper, and its own `feature` for analytics. */
export default function PyqPaperReader({
  paper,
  back = ALL_PAPERS,
  feature = PRACTICE_FEATURE.pyqPaper,
}: {
  paper: PyqSolvedPaper;
  back?: { href: string; label: string };
  feature?: PracticeFeature;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const progress = usePracticeProgress(paper.paperSlug, feature);
  useMathJax(containerRef, progress.answers);

  const sections = paper.sections.filter((s) => s.questions.length > 0);

  return (
    <div ref={containerRef}>
      <nav className="sticky-under-header nk-pp-switch" aria-label="Paper sections">
        <Scroller className="nk-pp-switch__inner">
          <Link href={back.href} className="nk-pp-switch__back">
            ← {back.label}
          </Link>
          {sections.map((section) => (
            <a key={section.name} href={`#${sectionAnchor(section.name)}`} className="nk-pp-switch__link">
              <LineBullet subjectId={PYQ_SECTION_SUBJECT_ID[section.name]} size="sm" />
              <span className="nk-board__num">{section.questions.length}</span>
            </a>
          ))}
        </Scroller>
      </nav>

      {sections.map((section) => (
        <section
          key={section.name}
          id={sectionAnchor(section.name)}
          className="nk-pp-section"
        >
          <h2 className="nk-pp-section__title">
            <LineBullet subjectId={PYQ_SECTION_SUBJECT_ID[section.name]} />
            <span>{section.questions.length} questions</span>
          </h2>

          <PyqQuestionList questions={section.questions} progress={progress} />
        </section>
      ))}
    </div>
  );
}
