// page — one PYQ paper laid out for printing or saving as a PDF: every question, its options, answer and explanation, a page per section; not indexed
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { fetchPyqPaperSolutions } from "@/lib/pyqQueries";
import { PYQ_PAPERS, PYQ_SECTION_PAGES, pyqPaperTitle } from "@/constants/pyqPapers";
import { pyqPaperPath } from "@/constants/routes";
import type { PyqSolvedQuestion } from "@/app/cat-prep/models/pyq";
import { buildComprehensionGroups, letterFromIndex, pyqAnswerKey } from "@/lib/pyqPresentation";
import PyqInlineContent, { PyqPassage } from "@/app/cat-prep/components/PyqInlineContent";
import PyqPaperFacts from "../PyqPaperFacts";
import PyqPrintButton from "./PyqPrintButton";

type Props = { params: Promise<{ paperSlug: string }> };

const NO_KEY = "not in the source";

export function generateStaticParams() {
  return PYQ_PAPERS.map((p) => ({ paperSlug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { paperSlug } = await params;
  const paper = await fetchPyqPaperSolutions(paperSlug);
  if (!paper) return { title: "PYQ Paper" };
  // The paper page is the one to rank; this copy of it would only compete with it.
  return { title: `${pyqPaperTitle(paper)} (PDF)`, robots: { index: false, follow: true } };
}

function PrintQuestion({ question }: { question: PyqSolvedQuestion }) {
  return (
    <article className="nk-print__q">
      <h4 className="nk-pq__num">Question {question.questionNumber}</h4>
      <PyqInlineContent
        text={question.text}
        imageUrls={question.imageUrls}
        imagePositions={question.imagePositions}
        textClass="nk-pq__text"
        eager
      />
      {question.type === "mcq" && question.options ? (
        <ol className="nk-print__options">
          {question.options.map((opt) => (
            <li key={opt.index}>
              <span className="nk-print__letter">{letterFromIndex(opt.index)}.</span>
              <div>
                <PyqInlineContent text={opt.text} imageUrls={opt.imageUrls} textClass="nk-print__opt" eager />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="nk-print__tita">Type in the answer (TITA).</p>
      )}
      <div className="nk-pq__explain">
        <p className="nk-pq__answer">
          Answer: <span className="nk-pq__key">{pyqAnswerKey(question) ?? NO_KEY}</span>
        </p>
        {question.explanation.text || question.explanation.imageUrls.length > 0 ? (
          <PyqInlineContent
            text={question.explanation.text}
            imageUrls={question.explanation.imageUrls}
            imagePositions={question.explanation.imagePositions}
            textClass="nk-pq__para"
            eager
          />
        ) : (
          <p className="nk-pq__para">No explanation is available for this question.</p>
        )}
      </div>
    </article>
  );
}

export default async function PyqPaperPrintPage({ params }: Props) {
  const { paperSlug } = await params;
  const paper = await fetchPyqPaperSolutions(paperSlug);
  if (!paper) notFound();

  const sections = paper.sections.filter((s) => s.questions.length > 0);

  return (
    <main className="nk-print">
      <div className="nk-print__bar">
        <Link href={pyqPaperPath(paperSlug)} className="nk-print__back">
          ← Back to the paper
        </Link>
        <PyqPrintButton paperSlug={paperSlug} />
      </div>

      <h1 className="display nk-print__title">{pyqPaperTitle(paper)}</h1>
      <PyqPaperFacts paper={paper} linkSections={false} />

      {sections.map((section) => (
        <section key={section.name} className="nk-print__section">
          <h2 className="nk-print__section-title">
            {PYQ_SECTION_PAGES[section.name].name}: {section.questions.length} questions
          </h2>
          {buildComprehensionGroups(section.questions).map((group) => (
            <div key={group.questions[0].id} className="nk-print__group">
              <PyqPassage group={group} eager />
              {group.questions.map((q) => (
                <PrintQuestion key={q.id} question={q} />
              ))}
            </div>
          ))}
        </section>
      ))}
    </main>
  );
}
