// page — /cat-prep/practice/varc/[chapter]; Para Jumbles, Para Summary and Odd One Out practice
import { Suspense } from "react";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import PracticeHead from "@/app/cat-prep/practice/PracticeHead";
import PracticeQuestionList, { practiceListItems } from "@/app/cat-prep/practice/PracticeQuestionList";
import { VARC_NODE_ID } from "@/app/cat-prep/practice/sectionNodes";
import { fetchPracticeQuestions } from "@/lib/practiceQueries";
import { PRACTICE_SUBJECTS, RC_CHAPTER_SLUG, type PracticeChapter } from "@/constants/practiceChapters";
import { CONTENT_DATES } from "@/constants/contentDates";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { buildBreadcrumbSchema, buildLearningResourceSchema, buildQuizSchema, practiceCrumbs } from "@/lib/structuredData";
import QuestionPlayer from "@/app/cat-prep/practice/quant/[topic]/[chapter]/QuestionPlayer";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import { practiceChapterHeading, practiceChapterTitle } from "@/app/cat-prep/practice/practiceCopy";

type Props = { params: Promise<{ chapter: string }> };

// Reading Comprehension has its own route a level deeper, so it is excluded here and
// redirected instead of 404ing when someone lands on the bare chapter URL.
function varcChapters() {
  const subject = PRACTICE_SUBJECTS.find((s) => s.section === "VARC");
  return (subject?.topics.flatMap((t) => t.chapters) ?? []).filter((c) => c.slug !== RC_CHAPTER_SLUG);
}

export function generateStaticParams() {
  return varcChapters().map((c) => ({ chapter: c.slug }));
}

function resolveChapter(slug: string) {
  return varcChapters().find((c) => c.slug === slug);
}

// Shared by the metadata and the JSON-LD, so the two cannot describe the chapter differently.
function chapterCopy(chapter: PracticeChapter) {
  return {
    title: practiceChapterTitle(chapter.name),
    description: `Practise ${chapter.questionCount} CAT-level ${chapter.name.toLowerCase()} questions for VARC, each with a detailed explanation. Free, no sign-up needed.`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { chapter: slug } = await params;
  const chapter = resolveChapter(slug);
  if (!chapter) return { title: "VARC Practice" };
  const { title, description } = chapterCopy(chapter);
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}/cat-prep/practice/varc/${slug}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function VarcChapterPage({ params }: Props) {
  const { chapter: slug } = await params;

  if (slug === RC_CHAPTER_SLUG) redirect(`/cat-prep/practice/varc/${RC_CHAPTER_SLUG}/1`);

  const chapter = resolveChapter(slug);
  if (!chapter) notFound();

  // These chapters are stored with topic equal to chapter — unlike Quant, where the
  // topic is a real grouping — so the chapter name is passed for both.
  const questions = await fetchPracticeQuestions("VARC", chapter.name, chapter.name);
  if (!questions.length) notFound();

  const pageUrl = `${ENV.SITE_URL}/cat-prep/practice/varc/${slug}`;
  const { title, description } = chapterCopy(chapter);
  const schemaPage = {
    siteUrl: ENV.SITE_URL,
    name: title,
    description,
    url: pageUrl,
    teaches: chapter.name,
    dates: CONTENT_DATES.practice,
  };
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...practiceCrumbs(ENV.SITE_URL),
      { name: `${chapter.name} Practice`, url: pageUrl },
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
          crumbs={[{ label: "VARC" }, { label: chapter.name }]}
          title={practiceChapterHeading(chapter.name)}
          meta={`${questions.length} questions, each with an explanation`}
          subjectId={VARC_NODE_ID}
        />

        <Suspense>
          <QuestionPlayer
            questions={questions}
            storageKey={`varc-${slug}`}
            feature={PRACTICE_FEATURE.varc}
          />
        </Suspense>
        <PracticeQuestionList
          heading={`All ${questions.length} ${chapter.name} questions in this set`}
          items={practiceListItems(questions)}
        />
      </div>
      <Footer />
    </>
  );
}
