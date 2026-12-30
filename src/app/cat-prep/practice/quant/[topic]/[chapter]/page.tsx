// page — one Quant practice chapter, prerendered per topic/chapter slug
import { Suspense } from "react";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchPracticeQuestions } from "@/lib/practiceQueries";
import { PRACTICE_SUBJECTS, practiceTopicLabel, type PracticeChapter, type PracticeTopic } from "@/constants/practiceChapters";
import { CONTENT_DATES } from "@/constants/contentDates";
import { QA_NODE_ID } from "@/app/cat-prep/practice/sectionNodes";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { buildBreadcrumbSchema, buildLearningResourceSchema, buildQuizSchema, practiceCrumbs } from "@/lib/structuredData";
import QuestionPlayer from "./QuestionPlayer";
import PracticeHead from "@/app/cat-prep/practice/PracticeHead";
import PracticeQuestionList, { practiceListItems } from "@/app/cat-prep/practice/PracticeQuestionList";
import { PRACTICE_FEATURE } from "@/constants/analyticsEvents";
import { practiceChapterHeading, practiceChapterTitle } from "@/app/cat-prep/practice/practiceCopy";

type Props = { params: Promise<{ topic: string; chapter: string }> };

export function generateStaticParams() {
  const quantSubject = PRACTICE_SUBJECTS.find((s) => s.section === "Quant");
  if (!quantSubject) return [];
  return quantSubject.topics.flatMap((topic) =>
    topic.chapters.map((chapter) => ({ topic: topic.slug, chapter: chapter.slug }))
  );
}

function resolveChapterMeta(topicSlug: string, chapterSlug: string) {
  const subject = PRACTICE_SUBJECTS.find((s) => s.section === "Quant");
  const topic = subject?.topics.find((t) => t.slug === topicSlug);
  const chapter = topic?.chapters.find((c) => c.slug === chapterSlug);
  return { topic, chapter };
}

// Shared by the metadata and the JSON-LD, so the two cannot describe the chapter differently.
function chapterCopy(topic: PracticeTopic, chapter: PracticeChapter) {
  return {
    title: practiceChapterTitle(chapter.name),
    description: `Practise ${chapter.questionCount}+ CAT-level ${chapter.name} questions from ${practiceTopicLabel(topic)}, each with a worked solution. Free and self-paced, no sign-up needed.`,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic, chapter } = await params;
  const meta = resolveChapterMeta(topic, chapter);
  if (!meta.chapter || !meta.topic) return { title: "Practice Questions" };
  const { title, description } = chapterCopy(meta.topic, meta.chapter);
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}/cat-prep/practice/quant/${topic}/${chapter}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function QuantChapterPage({ params }: Props) {
  const { topic: topicSlug, chapter: chapterSlug } = await params;
  const { topic, chapter } = resolveChapterMeta(topicSlug, chapterSlug);

  if (!topic || !chapter) notFound();

  // topic.name and chapter.name match the MongoDB field values exactly
  const questions = await fetchPracticeQuestions("Quant", topic.name, chapter.name);
  if (!questions.length) notFound();

  const pageUrl = `${ENV.SITE_URL}/cat-prep/practice/quant/${topicSlug}/${chapterSlug}`;
  const { title, description } = chapterCopy(topic, chapter);
  const topicLabel = practiceTopicLabel(topic);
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
      { name: `Quant: ${chapter.name}`, url: pageUrl },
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
        crumbs={[{ label: "QA" }, { label: topicLabel }, { label: chapter.name }]}
        title={practiceChapterHeading(chapter.name)}
        meta={`${topicLabel}, ${questions.length} questions, each with a worked answer`}
        subjectId={QA_NODE_ID}
      />

      {/* Player — owns its own max-width and layout */}
      <Suspense>
        <QuestionPlayer
          questions={questions}
          storageKey={`quant-${topicSlug}-${chapterSlug}`}
          feature={PRACTICE_FEATURE.quant}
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
