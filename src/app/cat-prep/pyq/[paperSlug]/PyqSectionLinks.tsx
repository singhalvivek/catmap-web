// PyqSectionLinks — links between a slot paper's section pages: on the paper, its three sections; on a section, the paper, its other sections and the same section in the year's other slots
import Link from "next/link";
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_PAPERS, PYQ_SECTION_PAGES, hasSectionPages, pyqPaperSearchName } from "@/constants/pyqPapers";
import { pyqPaperPath, pyqSectionPath } from "@/constants/routes";
import { PYQ_SECTION_ORDER } from "../pyqSections";

type PaperRef = { paperSlug: string; examYear: number; examSlot: number | null };

function LinkRow({ label, links }: { label: string; links: { href: string; text: string; ariaLabel: string }[] }) {
  if (links.length === 0) return null;
  return (
    <div className="nk-pp-sections__row">
      <p className="nk-pp-sections__label">{label}</p>
      <ul className="nk-pp-sections__list">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="ed-chip" aria-label={l.ariaLabel}>
              {l.text}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PyqSectionLinks({ paper, current }: { paper: PaperRef; current?: PyqSection }) {
  if (!hasSectionPages(paper)) return null;
  const name = pyqPaperSearchName(paper);

  const sectionLinks = PYQ_SECTION_ORDER.filter((s) => s !== current).map((s) => ({
    href: pyqSectionPath(paper.paperSlug, PYQ_SECTION_PAGES[s].slug),
    text: PYQ_SECTION_PAGES[s].short,
    ariaLabel: `${name} ${PYQ_SECTION_PAGES[s].name} questions`,
  }));

  if (!current) {
    return (
      <nav className="nk-pp-sections" aria-label={`${name} by section`}>
        <LinkRow label="One section at a time" links={sectionLinks} />
      </nav>
    );
  }

  const otherSlots = PYQ_PAPERS.filter(
    (p) => p.examYear === paper.examYear && p.slug !== paper.paperSlug && hasSectionPages(p)
  ).map((p) => ({
    href: pyqSectionPath(p.slug, PYQ_SECTION_PAGES[current].slug),
    text: `Slot ${p.examSlot}`,
    ariaLabel: `${pyqPaperSearchName(p)} ${PYQ_SECTION_PAGES[current].name} questions`,
  }));

  return (
    <nav className="nk-pp-sections" aria-label={`More from ${name}`}>
      <LinkRow
        label="This slot"
        links={[
          { href: pyqPaperPath(paper.paperSlug), text: "Full paper", ariaLabel: `${name} full question paper` },
          ...sectionLinks,
        ]}
      />
      <LinkRow label={`${PYQ_SECTION_PAGES[current].short} in the other CAT ${paper.examYear} slots`} links={otherSlots} />
    </nav>
  );
}
