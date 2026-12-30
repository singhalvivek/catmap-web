// page — one VARC reading-comprehension passage and its questions
import { notFound } from "next/navigation";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import type { Metadata } from "next";
import { fetchRcPassage } from "@/lib/practiceQueries";
import { getDb } from "@/lib/mongodb";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { buildBreadcrumbSchema, buildLearningResourceSchema, buildQuizSchema, practiceCrumbs } from "@/lib/structuredData";
import RcPlayer from "./RcPlayer";
import PracticeHead from "@/app/cat-prep/practice/PracticeHead";
import PracticeQuestionList, { setListItems } from "@/app/cat-prep/practice/PracticeQuestionList";
import { VARC_NODE_ID } from "@/app/cat-prep/practice/sectionNodes";

type Props = { params: Promise<{ rcNumber: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { rcNumber } = await params;
  // The old title never contained "CAT", so it competed for "reading comprehension 12".
  const title = `CAT Reading Comprehension Practice: Passage ${rcNumber}`;
  const description = `Practise CAT VARC reading comprehension with passage ${rcNumber} and its questions. Detailed solutions, free, no sign-up needed.`;
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}/cat-prep/practice/varc/reading-comprehensions/${rcNumber}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

async function getTotalRcCount(): Promise<number> {
  const db = await getDb();
  return db.collection("percentyl_rcs").countDocuments();
}

export default async function RcPage({ params }: Props) {
  const { rcNumber } = await params;
  const num = parseInt(rcNumber, 10);
  if (isNaN(num) || num < 1) notFound();

  const [passage, total] = await Promise.all([fetchRcPassage(num), getTotalRcCount()]);
  if (!passage) notFound();

  const pageUrl = `${ENV.SITE_URL}/cat-prep/practice/varc/reading-comprehensions/${rcNumber}`;
  const schemaPage = {
    siteUrl: ENV.SITE_URL,
    name: `Reading Comprehension ${rcNumber} — VARC Practice`,
    description: `Practise CAT Reading Comprehension passage ${rcNumber}. Timed RC practice with detailed solutions — free on StudyNaksha.`,
    url: pageUrl,
    teaches: "Reading Comprehension",
  };
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...practiceCrumbs(ENV.SITE_URL),
      { name: `Reading Comprehension: Passage ${rcNumber}`, url: pageUrl },
    ]),
    buildLearningResourceSchema(schemaPage),
    buildQuizSchema(schemaPage),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <div style={{ minHeight: "100vh", background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <Header />
      <PracticeHead
        crumbs={[{ label: "VARC" }, { label: "Reading Comprehension" }, { label: `Passage ${num}` }]}
        title="Reading Comprehension"
        meta={`Passage ${num} of ${total}, ${passage.questions.length} questions, ${passage.level.toLowerCase()} difficulty`}
        subjectId={VARC_NODE_ID}
      />

      <div className="np-shell">
        <RcPlayer passage={passage} totalPassages={total} storageKey={`varc-rc-${num}`} />
      </div>
      <PracticeQuestionList
        heading={`All ${passage.questions.length} questions on this passage`}
        items={setListItems(passage.questions)}
      />
    </div>
      <Footer />
    </>
  );
}
