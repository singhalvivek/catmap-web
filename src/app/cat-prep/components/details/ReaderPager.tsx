// ReaderPager — the previous and next subtopic in syllabus order, at the foot of the lesson reader
"use client";

import type { Node } from "../../models/node";
import { syllabusNodeHref } from "../../lib/nodeMetadata";
import { isPlainClick } from "../../lib/plainClick";

function PagerLink({ node, rel, onNavigate }: { node: Node; rel: "prev" | "next"; onNavigate: (node: Node) => void }) {
  return (
    // A real link, so the route is in the HTML; a plain click swaps the reader in place, a modified one opens a tab.
    <a
      href={syllabusNodeHref(node.id)}
      rel={rel}
      className="nk-pager__link"
      data-rel={rel}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onNavigate(node);
      }}
    >
      <span className="nk-pager__dir">{rel === "prev" ? "← Previous" : "Next →"}</span>
      <span className="nk-pager__title">{node.title}</span>
    </a>
  );
}

export default function ReaderPager({
  prev,
  next,
  onNavigate,
}: {
  prev: Node | null;
  next: Node | null;
  onNavigate: (node: Node) => void;
}) {
  if (!prev && !next) return null;
  return (
    <nav className="nk-pager" aria-label="Previous and next subtopic">
      {prev ? <PagerLink node={prev} rel="prev" onNavigate={onNavigate} /> : <span />}
      {next && <PagerLink node={next} rel="next" onNavigate={onNavigate} />}
    </nav>
  );
}
