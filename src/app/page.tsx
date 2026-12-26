// page — the StudyNaksha home page: the syllabus as a metro diagram, and the five things on it
import type { Metadata } from "next";

import Header from "@/app/cat-prep/components/Header";
import Hero from "@/app/components/home/Hero";
import SurfaceList from "@/app/components/home/SurfaceList";
import WhyItWorks from "@/app/components/home/WhyItWorks";
import StartHere from "@/app/components/home/StartHere";
import FaqAccordion from "@/app/components/home/FaqAccordion";
import SectionTracker from "@/app/components/home/SectionTracker";
import Footer from "@/app/cat-prep/components/Footer";
import PlanNudge from "@/app/cat-prep/components/PlanNudge";
import { JsonLd } from "@/app/components/JsonLd";
import { HOME_COUNTS, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";
import { HOME_FAQS } from "@/constants/homeFaqs";
import { ENV } from "@/config/env";

/**
 * Carried over from the previous home page so the GA4 funnel stays continuous across the
 * redesign — a new id here would read as the landing page losing all its traffic.
 */
const PAGE_ID = "landing";

// `absolute` on all three: the layout appends "| StudyNaksha" via its title, openGraph and
// twitter templates, and TITLE already carries the brand. Without absolute on the social
// ones they render "… | StudyNaksha | StudyNaksha".
//
// Deliberately different from /cat-prep, which targets the syllabus queries. This page sells
// the whole site, so the title names the three things a visitor actually searches for, and
// the counts come from homeCounts rather than being written down and left to rot.
const TITLE = "Free CAT Preparation: Syllabus, Past Papers and Practice | StudyNaksha";
const DESCRIPTION = `A free, self-paced route through the CAT: the full syllabus in order, ${HOME_COUNTS.pyqPapers} official past papers with solutions (${PYQ_YEAR_RANGE}), and ${HOME_COUNTS.practiceQuestions}+ practice questions. No sign-up needed.`;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: ENV.SITE_URL },
  openGraph: { title: { absolute: TITLE }, description: DESCRIPTION },
  twitter: { title: { absolute: TITLE }, description: DESCRIPTION },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HOME_FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

export default function Page() {
  return (
    <div className="nk-home">
      <JsonLd data={faqSchema} />
      <SectionTracker page={PAGE_ID} />
      {/* The site's own header, so the home page has sign-in and the account menu too, and the profile window after sign-in. */}
      <Header wordmark="md" />

      <main>
        <PlanNudge />
        <Hero />

        <SurfaceList />
        <StartHere />
        <WhyItWorks />

        <section data-section="faq" className="nk-section nk-wrap nk-faq">
          <h2 className="display nk-h2">Questions</h2>
          <FaqAccordion page={PAGE_ID} />
        </section>
      </main>

      <Footer />
    </div>
  );
}
