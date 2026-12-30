// page — /cat-prep/how-to-prepare: the written CAT preparation guide, its steps as stations on one line
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import RoadmapNav from "../components/RoadmapNav";
import { SUBJECT_META } from "../lib/subjectMeta";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import LineBullet from "@/app/components/LineBullet";
import { ENV } from "@/config/env";
import { PYQ_PAPERS, PYQ_EARLIEST_YEAR, PYQ_LATEST_YEAR } from "@/constants/pyqPapers";
import { CONTENT_DATES } from "@/constants/contentDates";
import { HOW_TO_PREPARE_PATH, SYLLABUS_WEIGHTAGE_PATH } from "@/constants/routes";
import { buildBreadcrumbSchema, buildLearningResourceSchema, catPrepCrumbs } from "@/lib/structuredData";
import {
  COACHING_HONEST,
  GUIDE_FAQS,
  GUIDE_FAQ_SCHEMA,
  GUIDE_SECTIONS,
  MISTAKES,
  PHASES,
  SCORE_TARGETS,
  SECTION_TIPS,
} from "@/constants/catPrepGuide";

const title = "How to Prepare for CAT";
const description =
  "An honest, no-fluff guide to CAT preparation — when to start, whether you need coaching, what score to target, and how to use PYQ practice to build real exam readiness.";
const pageUrl = `${ENV.SITE_URL}${HOW_TO_PREPARE_PATH}`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: pageUrl },
};

const GUIDE_SCHEMA = [
  buildBreadcrumbSchema(ENV.SITE_URL, [...catPrepCrumbs(ENV.SITE_URL), { name: title, url: pageUrl }]),
  buildLearningResourceSchema({
    siteUrl: ENV.SITE_URL,
    name: title,
    description,
    url: pageUrl,
    teaches: SECTION_TIPS.map((tip) => tip.full),
    dates: CONTENT_DATES.howToPrepare,
  }),
];

/** Section headings all render from one array, so they cannot drift from the contents. */
function section(id: string) {
  const found = GUIDE_SECTIONS.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown guide section: ${id}`);
  return found;
}

/** The section tips name a section by abbreviation; the line bullet needs its node id. */
function sectionIdOf(abbr: string): number | undefined {
  return Object.keys(SUBJECT_META)
    .map(Number)
    .find((id) => SUBJECT_META[id].abbr === abbr);
}

/** One station on the guide's line: the numbered roundel, then the heading. */
function Station({ id, children }: { id: string; children: ReactNode }) {
  const index = GUIDE_SECTIONS.findIndex((s) => s.id === id);
  return (
    <section className="nk-guide__stop" aria-labelledby={id}>
      <span className="nk-guide__roundel" aria-hidden="true">
        {index + 1}
      </span>
      <h2 id={id} className="nk-guide__heading">
        {section(id).title}
      </h2>
      {children}
    </section>
  );
}

export default function HowToPreparePage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <JsonLd data={GUIDE_FAQ_SCHEMA} />
      <JsonLd data={GUIDE_SCHEMA} />

      <div className="roadmap-hero">
        <div className="roadmap-hero__inner">
          <h1 className="display roadmap-hero__title">How to prepare for CAT</h1>
          <p className="roadmap-hero__subtitle">
            A straight guide with no coaching ads: what score to aim for, whether you need
            coaching, how to plan your months, and what actually moves the score.
          </p>
          <ContentUpdated dates={CONTENT_DATES.howToPrepare} />
        </div>
      </div>

      {/*
        The switcher pins here as it does on every other surface. A sticky element only
        sticks within its parent's box, so inside the hero it scrolled away on the longest
        page on the site.
      */}
      <div className="roadmap-navbar sticky-under-header">
        <div className="roadmap-navbar__inner">
          <RoadmapNav />
        </div>
      </div>

      <div className="nk-guide">
        {/* The contents rail: the same seven stations, sticky beside the text on desktop. */}
        <nav className="nk-guide__rail" aria-label="On this page">
          <p className="nk-guide__rail-label">On this page</p>
          <ol className="nk-guide__rail-list">
            {GUIDE_SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="nk-guide__rail-link">
                  <span className="nk-guide__rail-num">{i + 1}</span>
                  <span>{s.short}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="nk-guide__line">
          <Station id="target">
            <p className="nk-guide__lede">
              CAT aspirants often say &ldquo;I want IIM A&rdquo; without knowing what
              percentile that takes, or what a realistic target looks like. Set a concrete goal
              first. Everything else, from timeline and effort to the coaching decision,
              follows from it.
            </p>
            <div className="nk-board nk-guide__board" data-cols="figure">
              <div className="nk-board__cols" aria-hidden="true">
                <span>Percentile</span>
                <span>What it gets you</span>
              </div>
              <ol className="nk-board__rows">
                {SCORE_TARGETS.map((t) => (
                  <li key={t.percentile} className="nk-board__row">
                    <span className="nk-guide__figure">{t.percentile}</span>
                    <span>
                      <span className="nk-guide__row-title">{t.label}</span>
                      <span className="nk-guide__prose">{t.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <p className="nk-guide__note">
              These are General category cutoffs. OBC and EWS cutoffs run about 10 to 15
              percentile points lower, and SC and ST cutoffs lower still. Factor yours in.
            </p>
          </Station>

          <Station id="coaching">
            <p className="nk-guide__lede">
              The honest answer: <strong>coaching is a tool, not a requirement.</strong> Every
              year several 99 percentilers get there through self-study, and every year
              thousands of coaching students underperform, because structure without effort is
              worth nothing. The real question is which setting keeps you consistent.
            </p>
            <div className="nk-guide__debate">
              {COACHING_HONEST.map((block) => (
                <div key={block.title}>
                  <p className="nk-guide__side">{block.kicker}</p>
                  <p className="nk-guide__row-title">{block.title}</p>
                  <ul className="nk-guide__list">
                    {block.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="ed-notice">
              <span>
                <strong>The hybrid path</strong> is often the smartest: take coaching only for
                your weakest section (usually QA for engineers, DILR for commerce students) and
                prepare the rest yourself. It costs less, keeps you flexible, and still gets
                your doubts answered where you need it most.
              </span>
            </p>
          </Station>

          <Station id="phases">
            <p className="nk-guide__lede">
              Most serious aspirants start 9 to 12 months before the exam, which is held in
              November. With less time, compress the phases, but do not skip one. The order
              matters more than the length.
            </p>
            <div className="nk-board nk-guide__board" data-cols="figure">
              <div className="nk-board__cols" aria-hidden="true">
                <span>When</span>
                <span>What to do</span>
              </div>
              <ol className="nk-board__rows">
                {PHASES.map((p) => (
                  <li key={p.months} className="nk-board__row">
                    <span className="nk-guide__figure">{p.months}</span>
                    <span>
                      <span className="nk-guide__row-title">{p.title}</span>
                      <ul className="nk-guide__list">
                        {p.tasks.map((task) => (
                          <li key={task}>{task}</li>
                        ))}
                      </ul>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </Station>

          <Station id="sections">
            <p className="nk-guide__lede">
              CAT has three sections with separate 40-minute limits, and you cannot move between
              them mid-exam. Each one rewards a different kind of preparation.
            </p>
            <ul className="nk-board__rows nk-guide__sections">
              {SECTION_TIPS.map((s) => {
                const id = sectionIdOf(s.section);
                return (
                  <li key={s.section} className="nk-guide__section">
                    <div className="nk-guide__section-head">
                      {id !== undefined ? <LineBullet subjectId={id} labelled={false} /> : null}
                      <span className="nk-guide__row-title">{s.full}</span>
                    </div>
                    <p className="nk-guide__figure">{s.share}</p>
                    <p className="nk-guide__prose">{s.tip}</p>
                  </li>
                );
              })}
            </ul>
            <p className="nk-guide__note">
              Want the numbers behind each section? See{" "}
              <Link href={SYLLABUS_WEIGHTAGE_PATH}>how many questions each topic has had</Link> in the
              past papers.
            </p>
          </Station>

          <Station id="studynaksha">
            <p className="nk-guide__lede">
              StudyNaksha is built for the work in phases 2 to 4: past-paper practice and mock
              simulation. It does not replace a textbook for concepts and does not compete with
              coaching. It fills the gap most aspirants neglect: actually solving official past
              papers, not just knowing they exist.
            </p>
            <dl className="nk-guide__facts">
              {/* The count and the range are derived. The copy here used to claim every
                  official CAT paper, for a collection with twelve years missing. */}
              <div>
                <dt>
                  {PYQ_PAPERS.length} past papers, {PYQ_EARLIEST_YEAR} to {PYQ_LATEST_YEAR}
                </dt>
                <dd>
                  Every official paper we have been able to digitise, free and complete. Some
                  years in that range have no paper available.
                </dd>
              </div>
              <div>
                <dt>Practice mode for concepts</dt>
                <dd>
                  Work through any paper question by question, with the answer and a detailed
                  explanation after each one.
                </dd>
              </div>
              <div>
                <dt>Mock mode for the real thing</dt>
                <dd>
                  Sit the full paper under exam conditions: three sections, a timer per
                  section, no peeking at answers. The same format as the actual CAT.
                </dd>
              </div>
              <div>
                <dt>Progress across papers</dt>
                <dd>
                  See how your solve rate changes over time, so you know where you stand rather
                  than where you hope to be.
                </dd>
              </div>
            </dl>
          </Station>

          <Station id="mistakes">
            <p className="nk-guide__lede">These patterns repeat every year. Spot them early.</p>
            <div className="nk-board nk-guide__board" data-cols="even">
              <div className="nk-board__cols" aria-hidden="true">
                <span>Mistake</span>
                <span>Instead</span>
              </div>
              <ul className="nk-board__rows">
                {MISTAKES.map((m) => (
                  <li key={m.mistake} className="nk-board__row nk-guide__mistake">
                    <span className="nk-guide__row-title">{m.mistake}</span>
                    <span className="nk-guide__prose">{m.fix}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Station>

          <Station id="questions">
            <p className="nk-guide__lede">The five questions this page is most often found by.</p>
            <div className="nk-guide__faqs">
              {GUIDE_FAQS.map((f) => (
                <details key={f.q} className="guide-faq">
                  <summary className="guide-faq__q">
                    <span>{f.q}</span>
                    <span className="guide-faq__mark" aria-hidden="true" />
                  </summary>
                  <p className="guide-faq__a">{f.a}</p>
                </details>
              ))}
            </div>
          </Station>

          {/* The line ends where the site's own line does: at the official papers. */}
          <section className="nk-guide__end" aria-labelledby="guide-next">
            <span className="nk-guide__roundel" data-terminus="true" aria-hidden="true" />
            <h2 id="guide-next" className="nk-guide__heading">
              Put it into practice
            </h2>
            <p className="nk-guide__lede">
              Start with a real past paper. It tells you more about where you stand than any
              coaching mock, because it is the actual exam.
            </p>
            <div className="nk-guide__actions">
              <Link href="/cat-prep/pyq" className="ed-btn" data-weight="primary">
                Browse past papers
              </Link>
              <Link href="/cat-prep" className="ed-btn" data-weight="secondary">
                Open the syllabus
              </Link>
            </div>
          </section>
        </div>
      </div>

      <Footer />
    </div>
  );
}
