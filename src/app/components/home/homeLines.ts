// homeLines — the CAT syllabus as three transit lines, read from data.json for the home diagram
import data from "@/app/cat-prep/data.json";
import type { Node } from "@/app/cat-prep/models/node";
import { buildTree } from "@/app/cat-prep/lib/buildTree";
import { toSlug } from "@/app/cat-prep/lib/nodeMetadata";
import { SUBJECT_LINE, SUBJECT_META, type SubjectLine } from "@/app/cat-prep/lib/subjectMeta";

/** buildTree types only the root as having children, so a recursive walk needs its own type. */
type TreeNode = Node & { children?: TreeNode[] };

export type HomeStation = {
  id: number;
  name: string;
  href: string;
  subtopics: number;
};

export type HomeLine = {
  subjectId: number;
  line: SubjectLine;
  name: string;
  stations: HomeStation[];
};

/** buildTree pushes children in data.json array order, which is not order_index order —
 *  node 52 "Averages" was appended late with order_index 1. The roadmap sorts before
 *  rendering, so the diagram must too, or it contradicts the page it links to. */
function ordered(node: TreeNode): TreeNode[] {
  return [...(node.children ?? [])].sort((a, b) => a.order_index - b.order_index);
}

function buildLines(): HomeLine[] {
  const tree = buildTree(data as Node[]) as TreeNode[];
  // Root (id 1, "CAT Preparation") is itself a SUBJECT; its children are the exam sections.
  const sections = tree[0] ? ordered(tree[0]) : [];
  return sections.flatMap((section) => {
    const line = SUBJECT_LINE[section.id];
    if (!line) return [];
    return [
      {
        subjectId: section.id,
        line,
        name: SUBJECT_META[section.id]?.label ?? section.title,
        stations: ordered(section).map((topic) => ({
          id: topic.id,
          name: topic.title,
          href: `/cat-prep/${toSlug(topic.title)}`,
          subtopics: ordered(topic).length,
        })),
      },
    ];
  });
}

export const HOME_LINES: HomeLine[] = buildLines();

export function subtopicLabel(n: number): string {
  return `${n} ${n === 1 ? "subtopic" : "subtopics"}`;
}
