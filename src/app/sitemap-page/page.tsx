// page — /sitemap-page: every public page as a station index, under the site masthead
import type { Metadata } from "next";
import Link from "next/link";
import { PYQ_PAPERS } from "@/constants/pyqPapers";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { practiceChapterHref } from "@/app/cat-prep/components/practice/practiceHref";
import { CAT_NORMALISATION_PATH, CAT_PERCENTILE_PATH, PYQ_TOPIC_PRACTICE, SYLLABUS_WEIGHTAGE_PATH } from "@/constants/routes";
import { ENV } from "@/config/env";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import LineBullet from "@/app/components/LineBullet";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";

export const metadata: Metadata = {
  title: "All Pages",
  description:
    "Complete index of all pages on StudyNaksha — CAT prep resources, PYQ papers from 1990 to 2025, and chapter-level practice.",
  alternates: { canonical: `${ENV.SITE_URL}/sitemap-page` },
};

type PyqGroup = (typeof PYQ_PAPERS)[number][];

const pyqByYear = PYQ_PAPERS.reduce<Record<number, PyqGroup>>((acc, p) => {
  if (!acc[p.examYear]) acc[p.examYear] = [];
  acc[p.examYear].push(p);
  return acc;
}, {});

const years = Object.keys(pyqByYear)
  .map(Number)
  .sort((a, b) => b - a);

const HUB_PAGES = [
  { href: "/cat-prep", label: "The CAT syllabus" },
  { href: "/cat-prep/how-to-prepare", label: "How to prepare for CAT" },
  { href: SYLLABUS_WEIGHTAGE_PATH, label: "CAT syllabus and topic-wise weightage" },
  { href: CAT_NORMALISATION_PATH, label: "How CAT normalisation works" },
  { href: CAT_PERCENTILE_PATH, label: "CAT percentile explained" },
  { href: "/cat-prep/pyq", label: "Past papers" },
  { href: "/cat-prep/practice", label: "Practice" },
  { href: PYQ_TOPIC_PRACTICE, label: "Past-paper questions by topic" },
  { href: "/cat-prep/daily-dose/challenge", label: "Daily Challenge" },
];

const SECTION_LABELS: Record<string, string> = {
  Quant: "Quantitative Aptitude",
  DILR: "Data Interpretation & Logical Reasoning",
  VARC: "Verbal Ability & Reading Comprehension",
};

export default function SitemapPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <h1 className="display nk-head__title">All pages</h1>
          <p className="nk-head__meta">
            Every page on StudyNaksha: the study surfaces, every practice chapter on each line,
            and all {PYQ_PAPERS.length} past papers.
          </p>
        </div>
      </header>

      <div className="smap">
        <Section title="Start here">
          <ul className="smap-list smap-list--hubs">
            {HUB_PAGES.map(({ href, label }) => (
              <li key={href}>
                <Link href={href}>{label}</Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Practice, by line">
          <div className="smap-lines">
            {PRACTICE_SUBJECTS.map((subject) => {
              const subjectId = subjectIdForSection(subject.section);
              return (
                <div key={subject.section} >
                  <h3 className="smap-line__head">
                    {subjectId && <LineBullet subjectId={subjectId} labelled={false} />}
                    <span>{SECTION_LABELS[subject.section] ?? subject.section}</span>
                  </h3>
                  {subject.topics.map((topic) => (
                    <div key={topic.slug} className="smap-topic">
                      {subject.topics.length > 1 && <p className="smap-topic__name">{topic.name}</p>}
                      <ul className="smap-list">
                        {topic.chapters.map((chapter) => {
                          const href = practiceChapterHref(subject.section, topic.slug, chapter.slug);
                          return (
                            <li key={chapter.slug}>
                              <Link href={href}>{chapter.name}</Link>
                              <span className="smap-count">{chapter.questionCount}+</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </Section>

        <Section title={`Past papers, ${PYQ_PAPERS.length} in all`}>
          <div className="smap-years">
            {years.map((year) => (
              <div key={year} >
                <p className="smap-year__name">CAT {year}</p>
                <ul className="smap-list">
                  {pyqByYear[year].map((p) => (
                    <li key={p.slug}>
                      <Link href={`/cat-prep/pyq/${p.slug}`}>
                        {p.examSlot ? `Slot ${p.examSlot}` : `${p.examYear} paper`}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <Footer />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="smap-section">
      <h2 className="smap-section__title">{title}</h2>
      {children}
    </section>
  );
}
