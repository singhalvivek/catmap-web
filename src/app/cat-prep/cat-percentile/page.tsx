// page — /cat-prep/cat-percentile: answer-first explainer of how CAT overall and sectional percentiles are calculated
import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import CitationAnchor from "@/app/components/CitationAnchor";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { CONTENT_DATES } from "@/constants/contentDates";
import {
  NORMALISATION_NOTE,
  PERCENTILE_ANCHOR_HEADING,
  PERCENTILE_FAQS,
  PERCENTILE_GUIDE_DESCRIPTION,
  PERCENTILE_GUIDE_HEADING,
  PERCENTILE_GUIDE_INTRO,
  PERCENTILE_GUIDE_SECTIONS,
  PERCENTILE_GUIDE_TITLE,
  PERCENTILE_NEXT,
  PERCENTILE_OVERVIEW,
  PERCENTILE_SOURCE_NOTE,
  PERCENTILE_SOURCES,
  PERCENTILE_TEACHES,
  type PercentileGuideSection,
} from "@/constants/catPercentileGuide";
import {
  CAT_NORMALISATION_PATH,
  CAT_PERCENTILE_PATH,
  HOW_TO_PREPARE_PATH,
  LEARN_INDEX,
  PYQ_INDEX,
} from "@/constants/routes";
import type { CitationAnchorContent } from "@/lib/citationAnchor";
import { buildBreadcrumbSchema, buildLearningResourceSchema, catPrepCrumbs } from "@/lib/structuredData";

const title = PERCENTILE_GUIDE_TITLE;
const description = PERCENTILE_GUIDE_DESCRIPTION;
const pageUrl = `${ENV.SITE_URL}${CAT_PERCENTILE_PATH}`;

/** The section after which the normalisation explainer is linked: it is where scaled scores are introduced. */
const SCALED_SCORE_SECTION_ID = "percentile-vs-scaled-score";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: pageUrl },
  openGraph: { title, description },
  twitter: { title, description },
};

const anchor: CitationAnchorContent = {
  heading: PERCENTILE_ANCHOR_HEADING,
  overview: PERCENTILE_OVERVIEW,
  links: [
    { href: CAT_NORMALISATION_PATH, label: "How CAT normalisation works" },
    { href: PYQ_INDEX, label: "Past papers" },
    { href: HOW_TO_PREPARE_PATH, label: "How to prepare for CAT" },
  ],
  faqs: PERCENTILE_FAQS,
};

function Station({ section, index }: { section: PercentileGuideSection; index: number }) {
  return (
    <section className="nk-guide__stop" aria-labelledby={section.id}>
      <span className="nk-guide__roundel" aria-hidden="true">
        {index + 1}
      </span>
      <h2 id={section.id} className="nk-guide__heading">
        {section.title}
      </h2>
      {section.paragraphs.map((p) => (
        <p key={p} className="nk-guide__lede">
          {p}
        </p>
      ))}
      {section.formula ? <p className="nk-guide__figure">{section.formula}</p> : null}
      {section.steps ? (
        <ol className="nk-guide__list">
          {section.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
      {section.note ? <p className="nk-guide__note">{section.note}</p> : null}
      {section.id === SCALED_SCORE_SECTION_ID ? (
        <p className="nk-guide__note">
          {NORMALISATION_NOTE.before}
          <Link href={CAT_NORMALISATION_PATH}>{NORMALISATION_NOTE.label}</Link>
          {NORMALISATION_NOTE.after}
        </p>
      ) : null}
    </section>
  );
}

export default function CatPercentilePage() {
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [...catPrepCrumbs(ENV.SITE_URL), { name: title, url: pageUrl }]),
    buildLearningResourceSchema({
      siteUrl: ENV.SITE_URL,
      name: title,
      description,
      url: pageUrl,
      dates: CONTENT_DATES.catPercentile,
      teaches: PERCENTILE_TEACHES,
    }),
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <JsonLd data={jsonLd} />
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <nav aria-label="Breadcrumb">
            <ol className="nk-crumbs">
              <li>
                <Link href={LEARN_INDEX}>CAT Prep</Link>
              </li>
              <li aria-current="page">{PERCENTILE_GUIDE_HEADING}</li>
            </ol>
          </nav>
          <h1 className="display nk-head__title">{PERCENTILE_GUIDE_HEADING}</h1>
          <p className="nk-head__meta">{PERCENTILE_GUIDE_INTRO}</p>
          <ContentUpdated dates={CONTENT_DATES.catPercentile} />
        </div>
      </header>

      <CitationAnchor content={anchor} />

      <main className="nk-guide">
        <nav className="nk-guide__rail" aria-label="On this page">
          <p className="nk-guide__rail-label">On this page</p>
          <ol className="nk-guide__rail-list">
            {PERCENTILE_GUIDE_SECTIONS.map((s, i) => (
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
          {PERCENTILE_GUIDE_SECTIONS.map((s, i) => (
            <Station key={s.id} section={s} index={i} />
          ))}

          <section className="nk-guide__end" aria-labelledby="percentile-next">
            <span className="nk-guide__roundel" data-terminus="true" aria-hidden="true" />
            <h2 id="percentile-next" className="nk-guide__heading">
              {PERCENTILE_NEXT.heading}
            </h2>
            <p className="nk-guide__lede">{PERCENTILE_NEXT.lede}</p>
            <div className="nk-guide__actions">
              <Link href={PYQ_INDEX} className="ed-btn" data-weight="primary">
                {PERCENTILE_NEXT.primary}
              </Link>
              <Link href={HOW_TO_PREPARE_PATH} className="ed-btn" data-weight="secondary">
                {PERCENTILE_NEXT.secondary}
              </Link>
            </div>
            <p className="nk-guide__note">
              Source:{" "}
              {PERCENTILE_SOURCES.map((s, i) => (
                <span key={s.href}>
                  {i > 0 ? "; " : null}
                  <a href={s.href} target="_blank" rel="noopener noreferrer">
                    {s.label}
                  </a>
                </span>
              ))}
              . {PERCENTILE_SOURCE_NOTE}
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
