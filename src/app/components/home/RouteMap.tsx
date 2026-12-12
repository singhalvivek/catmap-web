// RouteMap — the CAT syllabus drawn as a route map, built from data.json at render time
import Link from "next/link";
import data from "@/app/cat-prep/data.json";
import type { Node } from "@/app/cat-prep/models/node";
import { buildTree } from "@/app/cat-prep/lib/buildTree";
import { toSlug } from "@/app/cat-prep/lib/nodeMetadata";
import { SUBJECT_META } from "@/app/cat-prep/lib/subjectMeta";
import { HOME_COUNTS, NEWEST_PYQ, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";

/** buildTree types only the root as having children, so a recursive walk needs its own type. */
type TreeNode = Node & { children?: TreeNode[] };

/** buildTree pushes children in data.json array order, which is not order_index order —
 *  node 52 "Averages" was appended late with order_index 1. The roadmap sorts before
 *  rendering, so the map must too, or it contradicts the page it links to. */
function ordered(node: TreeNode): TreeNode[] {
  return [...(node.children ?? [])].sort((a, b) => a.order_index - b.order_index);
}

export default function RouteMap() {
  const tree = buildTree(data as Node[]) as TreeNode[];
  // Root (id 1, "CAT Preparation") is itself a SUBJECT; its children are the exam sections.
  const sections = tree[0] ? ordered(tree[0]) : [];
  if (sections.length === 0) return null;

  return (
    <figure className="nk-map" aria-labelledby="nk-map-title">
      <div className="nk-map__head">
        <p className="nk-map__title" id="nk-map-title">
          The syllabus, in the order to study it
        </p>
        <p className="nk-map__hint">Read from the roadmap itself. Open any station</p>
      </div>

      <div className="nk-map__grid">
        {sections.map((section, i) => {
          const abbr = SUBJECT_META[section.id]?.abbr ?? section.title;
          const topics = ordered(section);
          return (
            <div key={section.id} className="nk-map__line" data-line={i}>
              <span className="nk-map__bullet" aria-hidden="true">
                {abbr}
              </span>
              <ol className="nk-map__track" aria-label={`${section.title}, ${topics.length} topics`}>
                {topics.map((topic) => {
                  const subtopics = ordered(topic).length;
                  return (
                    <li key={topic.id} className="nk-map__stop">
                      <Link href={`/cat-prep/${toSlug(topic.title)}`} className="nk-map__station">
                        <span className="nk-map__dot" aria-hidden="true" />
                        <span className="nk-map__label">
                          <span className="nk-map__name">{topic.title}</span>
                          <span className="nk-map__count">
                            {subtopics} {subtopics === 1 ? "subtopic" : "subtopics"}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}

        {NEWEST_PYQ && (
          <div className="nk-map__terminus">
            <span className="nk-map__terminus-label">Last stop, past papers</span>
            <Link href={NEWEST_PYQ.href} className="nk-map__terminus-name">
              {NEWEST_PYQ.label}
            </Link>
            <span className="nk-map__count">
              {HOME_COUNTS.pyqPapers} papers, {PYQ_YEAR_RANGE}
            </span>
          </div>
        )}
      </div>

      {/* The counts the old figures band showed live here now, so the section keeps its
          analytics id: a reader who reaches this line has seen the same numbers. */}
      <figcaption className="nk-map__legend" data-section="figures">
        {sections.map((section, i) => (
          <span key={section.id} className="nk-map__key" data-line={i}>
            {section.title}
          </span>
        ))}
        <span className="nk-map__totals">
          {HOME_COUNTS.subtopics} subtopics · {HOME_COUNTS.resourceLinks} lesson links ·{" "}
          {HOME_COUNTS.practiceQuestions}+ questions
        </span>
      </figcaption>
    </figure>
  );
}
