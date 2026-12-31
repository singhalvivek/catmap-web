// NodeContent — server-rendered description, resource list and sibling links for one roadmap node
import Link from "next/link";
import type { Node } from "../models/node";
import type { Resource } from "../models/resource";
import { toSlug } from "../lib/nodeMetadata";
import { RELATED_TOPICS_ID } from "@/constants/pageAnchors";

// Subtopic pages pass initialNode to RoadmapContent, which server-renders DetailsPanel —
// and that already emits the node's description and resource list. Rendering them again
// here duplicated both on all 61 subtopic pages, so `showDetails` is false there and the
// block contributes only the related-node links. Topic pages open no panel, so they get
// the full block, which is why their similarity to one another dropped sharply.
type Props = {
  node: Node;
  /** Absent for a topic; the parent topic for a subtopic. */
  parent?: Node;
  description?: string;
  resources: Resource[];
  /** False when DetailsPanel is already rendering this node's description and resources. */
  showDetails: boolean;
  /** Sibling subtopics for a subtopic page, child subtopics for a topic page. */
  related: Node[];
  relatedTopicSlug: string;
  relatedHeading: string;
};

const RESOURCE_LABEL: Record<Resource["type"], string> = {
  VIDEO: "Video",
  ARTICLE: "Article",
  SERIES: "Video series",
};

export default function NodeContent({
  node,
  parent,
  description,
  resources,
  showDetails,
  related,
  relatedTopicSlug,
  relatedHeading,
}: Props) {
  const context = parent ? `${parent.title}, CAT syllabus` : "CAT syllabus";
  if (!showDetails && related.length === 0) return null;

  return (
    <section className="nk-node">
      <div className="nk-node__inner">
        <h2 className="nk-node__title">{node.title} for CAT</h2>
        <p className="nk-node__context">{context}</p>

        {showDetails && description && <p className="nk-node__desc">{description}</p>}

        {showDetails && resources.length > 0 && (
          <>
            <h3 className="nk-node__heading">Free resources for {node.title}</h3>
            <ul className="nk-node__resources">
              {resources.map((r) => (
                <li key={r.id}>
                  <a href={r.link} target="_blank" rel="noopener noreferrer nofollow">
                    {r.title}
                  </a>
                  <span className="nk-node__meta">
                    {RESOURCE_LABEL[r.type]}
                    {r.instructor ? `, ${r.instructor}` : ""}
                    {r.items?.length ? `, ${r.items.length} videos` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {related.length > 0 && (
          <>
            <h3 id={RELATED_TOPICS_ID} className="nk-node__heading">{relatedHeading}</h3>
            <ul className="nk-node__related">
              {related.map((n) => (
                <li key={n.id}>
                  <Link href={`/cat-prep/${relatedTopicSlug}/${toSlug(n.title)}`} className="ed-chip">
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
