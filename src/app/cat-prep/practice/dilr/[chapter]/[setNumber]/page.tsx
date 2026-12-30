// page — one DILR practice set, prerendered per chapter/set number
import { notFound } from "next/navigation";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import type { Metadata } from "next";
import { fetchDilrSet, fetchDilrSetNumbersByChapter } from "@/lib/practiceQueries";
import { PRACTICE_SUBJECTS } from "@/constants/practiceChapters";
import { CONTENT_DATES } from "@/constants/contentDates";
import { JsonLd } from "@/app/components/JsonLd";
import { ENV } from "@/config/env";
import { buildBreadcrumbSchema, buildLearningResourceSchema, buildQuizSchema, practiceCrumbs } from "@/lib/structuredData";
import DilrPlayer from "./DilrPlayer";
import PracticeHead from "@/app/cat-prep/practice/PracticeHead";
import PracticeQuestionList, { setListItems } from "@/app/cat-prep/practice/PracticeQuestionList";
import { DILR_NODE_ID } from "@/app/cat-prep/practice/sectionNodes";
import { dilrSetHeading, dilrSetTitle } from "@/app/cat-prep/practice/practiceCopy";

type Props = { params: Promise<{ chapter: string; setNumber: string }> };

// Every set that has data, not just set 1 — 18 of 20 sets used to render on demand.
export async function generateStaticParams() {
  const dilrSubject = PRACTICE_SUBJECTS.find((s) => s.section === "DILR");
  if (!dilrSubject) return [];
  const setsByChapter = await fetchDilrSetNumbersByChapter();
  return dilrSubject.topics.flatMap((t) =>
    t.chapters.flatMap((chapter) =>
      (setsByChapter.get(chapter.name) ?? []).map((setNumber) => ({
        chapter: chapter.slug,
        setNumber: String(setNumber),
      }))
    )
  );
}

function resolveChapterName(slug: string): string | undefined {
  const subject = PRACTICE_SUBJECTS.find((s) => s.section === "DILR");
  const chapter = subject?.topics.flatMap((t) => t.chapters).find((c) => c.slug === slug);
  return chapter?.name;
}

// Shared by the metadata and the JSON-LD. The sets store no subject line of their own, so the
// chapter and set number are all a title can honestly name.
function setDescription(chapterName: string, setNumber: number | string): string {
  return `Solve CAT DILR ${chapterName.toLowerCase()} practice set ${setNumber}, a CAT-level set with full reasoning and step-by-step solutions. Free, no sign-up needed.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { chapter, setNumber } = await params;
  const chapterName = resolveChapterName(chapter) ?? chapter;
  // Leads with "CAT DILR" — the old title buried the only searched term at the end.
  const title = dilrSetTitle(chapterName, setNumber);
  const description = setDescription(chapterName, setNumber);
  return {
    title,
    description,
    alternates: { canonical: `${ENV.SITE_URL}/cat-prep/practice/dilr/${chapter}/${setNumber}` },
    openGraph: { title, description },
    twitter: { title, description },
  };
}

export default async function DilrSetPage({ params }: Props) {
  const { chapter: chapterSlug, setNumber } = await params;

  const chapterName = resolveChapterName(chapterSlug);
  if (!chapterName) notFound();

  const num = parseInt(setNumber, 10);
  if (isNaN(num) || num < 1) notFound();

  // Only the count is needed here. fetchDilrSets loaded every set's passage, questions and
  // SVG blobs to produce it — tolerable when 2 pages were prerendered, wasteful now that
  // all 20 are. The aggregation this route already uses for generateStaticParams returns
  // the same number from one $group.
  const [set, setsByChapter] = await Promise.all([
    fetchDilrSet(chapterName, num),
    fetchDilrSetNumbersByChapter(),
  ]);
  const totalSets = setsByChapter.get(chapterName)?.length ?? 0;

  if (!set) notFound();

  const pageUrl = `${ENV.SITE_URL}/cat-prep/practice/dilr/${chapterSlug}/${num}`;
  const schemaPage = {
    siteUrl: ENV.SITE_URL,
    name: dilrSetTitle(chapterName, num),
    description: setDescription(chapterName, num),
    url: pageUrl,
    teaches: chapterName,
    dates: CONTENT_DATES.practice,
  };
  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...practiceCrumbs(ENV.SITE_URL),
      { name: `DILR: ${chapterName} Set ${num}`, url: pageUrl },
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
        crumbs={[{ label: "DILR" }, { label: chapterName }, { label: `Set ${num}` }]}
        title={dilrSetHeading(chapterName, num)}
        meta={`Set ${num} of ${totalSets}, ${set.questions.length} questions on one set, ${set.level.toLowerCase()} difficulty`}
        subjectId={DILR_NODE_ID}
      />

      <div className="np-shell">
        <DilrPlayer
          set={set}
          chapterSlug={chapterSlug}
          totalSets={totalSets}
          storageKey={`dilr-${chapterSlug}-${num}`}
        />
      </div>
      <PracticeQuestionList
        heading={`All ${set.questions.length} questions on this set`}
        items={setListItems(set.questions)}
      />
    </div>
      <Footer />
    </>
  );
}
