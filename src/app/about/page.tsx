// page — /about: who builds and checks StudyNaksha, what the site holds, how its content is checked, and how to reach us
import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import ContentUpdated from "@/app/components/ContentUpdated";
import { JsonLd } from "@/app/components/JsonLd";
import { LegalSection } from "@/app/components/LegalPage";
import { HOME_COUNTS, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";
import { ENV } from "@/config/env";
import { CONTACT_EMAIL, GITHUB_ISSUES_URL, GITHUB_URL } from "@/constants/contact";
import { CONTENT_DATES } from "@/constants/contentDates";
import {
  ABOUT_PATH,
  CAT_NORMALISATION_PATH,
  CAT_PERCENTILE_PATH,
  HOW_TO_PREPARE_PATH,
  LEARN_INDEX,
  PRACTICE_INDEX,
  PYQ_INDEX,
  SYLLABUS_WEIGHTAGE_PATH,
} from "@/constants/routes";
import { TELEGRAM_URL } from "@/constants/social";
import { AUTHOR_NAME, ORGANIZATION_NAME } from "@/constants/structuredData";
import { buildAboutPageSchema, buildBreadcrumbSchema } from "@/lib/structuredData";

const title = `About ${ORGANIZATION_NAME}`;
const description = `${ORGANIZATION_NAME} is a free CAT prep site built and checked by ${AUTHOR_NAME}: ${HOME_COUNTS.pyqPapers} past papers with solutions, practice questions and the syllabus in order.`;
const pageUrl = `${ENV.SITE_URL}${ABOUT_PATH}`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: pageUrl },
  openGraph: { title, description },
  twitter: { title, description },
};

export default function AboutPage() {
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [{ name: title, url: pageUrl }]),
    buildAboutPageSchema({ siteUrl: ENV.SITE_URL, name: title, description, dates: CONTENT_DATES.about }),
  ];

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <JsonLd data={jsonLd} />
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">
            Built and checked by {AUTHOR_NAME}. A free CAT preparation site with no adverts and no
            paid tier, where you can read and practise without signing up.
          </p>
          <ContentUpdated dates={CONTENT_DATES.about} />
        </div>
      </header>

      <main className="legal">
        <div className="nk-read">
          <LegalSection heading="What the site has">
            <ul>
              <li>
                <Link href={PYQ_INDEX}>{HOME_COUNTS.pyqPapers} official CAT papers</Link>, {PYQ_YEAR_RANGE}, every
                question with its answer and a worked explanation. Read one, or take it as a timed mock.
              </li>
              <li>
                <Link href={PRACTICE_INDEX}>{HOME_COUNTS.practiceQuestions}+ practice questions</Link> across{" "}
                {HOME_COUNTS.practiceChapters} chapters. These are CAT-level questions for practice, kept apart
                from the past-paper questions.
              </li>
              <li>
                <Link href={LEARN_INDEX}>The syllabus in order</Link>: {HOME_COUNTS.sections} sections,{" "}
                {HOME_COUNTS.topics} topics and {HOME_COUNTS.subtopics} subtopics, with revision notes for every
                subtopic and free lessons from across the web for {HOME_COUNTS.subtopicsWithResources} of them.
              </li>
              <li>
                Guides: <Link href={HOW_TO_PREPARE_PATH}>how to prepare</Link>,{" "}
                <Link href={SYLLABUS_WEIGHTAGE_PATH}>topic-wise weightage</Link>,{" "}
                <Link href={CAT_NORMALISATION_PATH}>how normalisation works</Link> and{" "}
                <Link href={CAT_PERCENTILE_PATH}>how the percentile is worked out</Link>.
              </li>
            </ul>
            <p>
              Google sign-in is only needed to save syllabus progress, record timed mock scores and submit
              Daily Dose answers.
            </p>
          </LegalSection>

          <LegalSection heading="Who builds it">
            <p>
              {ORGANIZATION_NAME} is built and checked by {AUTHOR_NAME}. The code is public on{" "}
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              .
            </p>
          </LegalSection>

          <LegalSection heading="How the content is checked">
            <ul>
              <li>
                Only official CAT papers are hosted: 2008 and earlier, and every slot from 2017. The IIMs did
                not release the 2009 to 2016 papers, so the memory-based versions found online are{" "}
                <Link href={PYQ_INDEX}>left out</Link>.
              </li>
              <li>
                The topic-wise weightage figures are counted from the topic tags on the past-paper questions,
                not estimated.
              </li>
              <li>
                The revision notes were written from CAT 2019 to 2025 questions, one rule per idea, and reviewed
                for accuracy.
              </li>
              <li>
                The normalisation explainer follows the IIMs&rsquo; own notes on iimcat.ac.in. There is no
                official marks-to-percentile table, so any percentile figure from a model is labelled as an
                estimate.
              </li>
            </ul>
            <p>
              If an answer or explanation looks wrong, report it and it will be checked against the IIM&rsquo;s
              final answer key for that paper.
            </p>
          </LegalSection>

          <LegalSection heading="Contact">
            <p>
              Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>, raise an issue on{" "}
              <a href={GITHUB_ISSUES_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              , or write on{" "}
              <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer">
                Telegram
              </a>
              .
            </p>
          </LegalSection>
        </div>
      </main>

      <Footer />
    </div>
  );
}
