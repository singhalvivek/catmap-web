// page — a plan topic's worked example: one past-paper set, passage or few questions with the answer and full solution open from the start
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { LEARNER_TOPICS, getLearnerTopic } from "@/constants/learnerTopics";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { PYQ_TOPIC_YEARS } from "@/constants/pyqTopics";
import { LEARN_INDEX, MY_PLAN_PATH } from "@/constants/routes";
import { fetchPyqQuestionPlaces, fetchPyqSolvedQuestionsByIds } from "@/lib/pyqQueries";
import { PLAN_WEIGHT_YEARS } from "@/constants/plan";
import { pyqItemBody, pyqSolutionContent } from "@/lib/reviewQueries";
import { pickWorkedExample } from "@/lib/workedExample";
import { learnerTopicPyqHref } from "@/lib/learnerTopicMap";
import { pyqAnswerKey } from "@/lib/pyqPresentation";
import ReviewContentView from "../../review/ReviewContentView";
import WorkedQuestion from "./WorkedQuestion";

type Props = { params: Promise<{ topic: string }> };

// Segment config must be a literal. A day, as for the plan's other content facts: the choice only moves when papers are re-tagged.
export const revalidate = 86400;

export function generateStaticParams() {
  return LEARNER_TOPICS.map((t) => ({ topic: t.key }));
}

const exampleTitle = (topicName: string) => `Worked example: ${topicName}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = getLearnerTopic((await params).topic);
  return { title: topic ? exampleTitle(topic.name) : undefined, robots: { index: false, follow: false } };
}

function paperLabel(paperSlug: string): string {
  const paper = getPyqPaper(paperSlug);
  return paper ? pyqPaperLabel(paper) : paperSlug;
}

async function loadExample(topicKey: string) {
  const picked = pickWorkedExample(await fetchPyqQuestionPlaces(), topicKey, PLAN_WEIGHT_YEARS);
  const byId = new Map((await fetchPyqSolvedQuestionsByIds(picked.map((p) => p.id))).map((q) => [q.id, q]));
  return picked.flatMap((p) => {
    const q = byId.get(p.id);
    const body = q && pyqItemBody(q);
    return q && body ? [{ q, body, paper: paperLabel(p.paperSlug) }] : [];
  });
}

type ExampleItem = Awaited<ReturnType<typeof loadExample>>[number];
const solutionText = (item: ExampleItem | undefined) => item?.q.explanation?.text?.trim() || null;

/**
 * A DILR set's questions often carry the set's whole write-up as each one's explanation. A run of identical solutions
 * is shown once, under its last question; the others point there. Null when this question shows its own.
 */
function sharedSolutionAt(items: ExampleItem[], i: number): number | null {
  const text = solutionText(items[i]);
  if (!text || solutionText(items[i + 1]) !== text) return null;
  let last = i + 1;
  while (solutionText(items[last + 1]) === text) last += 1;
  return items[last].q.questionNumber;
}

export default async function WorkedExamplePage({ params }: Props) {
  const topic = getLearnerTopic((await params).topic);
  if (!topic) notFound();

  const items = await loadExample(topic.key);
  const material = items[0]?.body.material ?? null;
  const pyqHref = learnerTopicPyqHref(topic.key, PYQ_TOPIC_YEARS);
  const first = items[0]?.q.questionNumber;
  const last = items[items.length - 1]?.q.questionNumber;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <header className="nk-head">
        <div className="nk-head__inner">
          <ol className="nk-crumbs">
            <li><Link href={LEARN_INDEX}>Syllabus</Link></li>
            <li><Link href={MY_PLAN_PATH}>My plan</Link></li>
            <li aria-current="page">Worked example</li>
          </ol>
          <h1 className="display nk-head__title">{exampleTitle(topic.name)}</h1>
          <p className="nk-head__meta">Read how {items.length > 1 ? "these are" : "this one is"} solved, then try new ones yourself.</p>
        </div>
      </header>

      <main className="np-shell">
        <div className="np-player__main">
          {items.length === 0 ? (
            <div className="gate">
              <h2 className="display gate__title">No worked example for this topic yet</h2>
            </div>
          ) : (
            <>
              {material && (
                <section className="nk-pq-passage" aria-label={material.label}>
                  <h2 className="nk-pq-passage__title">{material.label}</h2>
                  <p className="pf-hint rv-when">
                    {items[0].paper}, questions {first} to {last}
                  </p>
                  <ReviewContentView content={material.content} textClass="nk-pq-passage__text" />
                </section>
              )}
              <div className="nk-pq-list">
                {items.map(({ q, body, paper }, i) => (
                  <WorkedQuestion
                    key={q.id}
                    heading={`Question ${q.questionNumber}`}
                    source={material ? null : paper}
                    question={body.question}
                    options={body.options}
                    answer={pyqAnswerKey(q)}
                    solution={pyqSolutionContent(q.explanation)}
                    sharedSolutionAt={sharedSolutionAt(items, i)}
                    inSet={material !== null}
                  />
                ))}
              </div>
            </>
          )}

          <div className="rv-next">
            {pyqHref && (
              <p className="pl-lede">
                <Link href={pyqHref} className="pf-link">All past-paper questions on {topic.name}</Link>
              </p>
            )}
            <Link href={MY_PLAN_PATH} className="ed-btn" data-weight="primary">
              Back to your plan
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
