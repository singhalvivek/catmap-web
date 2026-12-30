// page — /cat-prep/cat-normalisation: answer-first explainer of how CAT raw marks become scaled scores and percentiles across slots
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
  NORMALISATION_ANCHOR,
  NORMALISATION_CRUMB,
  NORMALISATION_DESCRIPTION,
  NORMALISATION_END,
  NORMALISATION_HEADLINE,
  NORMALISATION_META,
  NORMALISATION_SECTIONS,
  NORMALISATION_SOURCE,
  NORMALISATION_TEACHES,
  NORMALISATION_TITLE,
  type NormalisationSection,
} from "@/constants/catNormalisationGuide";
import { CAT_NORMALISATION_PATH, LEARN_INDEX } from "@/constants/routes";
import { buildBreadcrumbSchema, buildLearningResourceSchema, catPrepCrumbs } from "@/lib/structuredData";

const title = NORMALISATION_TITLE;
const description = NORMALISATION_DESCRIPTION;
const pageUrl = `${ENV.SITE_URL}${CAT_NORMALISATION_PATH}`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: pageUrl },
  openGraph: { title, description },
  twitter: { title, description },
};

function Station({ section, index }: { section: NormalisationSection; index: number }) {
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
      {section.points && (
        <ol className="nk-guide__list">
          {section.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ol>
      )}
      {section.formula && (
        <p className="nk-guide__figure nk-guide__figure--block">
          {section.formula}
        </p>
      )}
      {section.after && (
        <div className={section.formula ? undefined : "nk-guide__after"}>
          {section.after.map((p) => (
            <p key={p} className="nk-guide__lede">
              {p}
            </p>
          ))}
        </div>
      )}
      {section.related && (
        <p className="nk-guide__note">
          {section.related.lead} <Link href={section.related.href}>{section.related.label}</Link>.
        </p>
      )}
    </section>
  );
}

export default function CatNormalisationPage() {
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [...catPrepCrumbs(ENV.SITE_URL), { name: title, url: pageUrl }]),
    buildLearningResourceSchema({
      siteUrl: ENV.SITE_URL,
      name: title,
      description,
      url: pageUrl,
      dates: CONTENT_DATES.catNormalisation,
      teaches: NORMALISATION_TEACHES,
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
              <li aria-current="page">{NORMALISATION_CRUMB}</li>
            </ol>
          </nav>
          <h1 className="display nk-head__title">{NORMALISATION_HEADLINE}</h1>
          <p className="nk-head__meta">{NORMALISATION_META}</p>
          <ContentUpdated dates={CONTENT_DATES.catNormalisation} />
        </div>
      </header>

      <CitationAnchor content={NORMALISATION_ANCHOR} />

      <div className="nk-guide">
        <nav className="nk-guide__rail" aria-label="On this page">
          <p className="nk-guide__rail-label">On this page</p>
          <ol className="nk-guide__rail-list">
            {NORMALISATION_SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="nk-guide__rail-link">
                  <span className="nk-guide__rail-num">{i + 1}</span>
                  <span>{s.short}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <main className="nk-guide__line">
          {NORMALISATION_SECTIONS.map((s, i) => (
            <Station key={s.id} section={s} index={i} />
          ))}

          <section className="nk-guide__end" aria-labelledby="normalisation-next">
            <span className="nk-guide__roundel" data-terminus="true" aria-hidden="true" />
            <h2 id="normalisation-next" className="nk-guide__heading">
              {NORMALISATION_END.heading}
            </h2>
            <p className="nk-guide__lede">{NORMALISATION_END.lede}</p>
            <div className="nk-guide__actions">
              <Link href={NORMALISATION_END.primary.href} className="ed-btn" data-weight="primary">
                {NORMALISATION_END.primary.label}
              </Link>
              <Link href={NORMALISATION_END.secondary.href} className="ed-btn" data-weight="secondary">
                {NORMALISATION_END.secondary.label}
              </Link>
            </div>
            <p className="nk-guide__note">{NORMALISATION_SOURCE}</p>
          </section>
        </main>
      </div>

      <Footer />
    </div>
  );
}
