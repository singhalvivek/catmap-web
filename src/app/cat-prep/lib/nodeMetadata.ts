// nodeMetadata — slug helpers and SEO title/description builders for syllabus nodes
import data from "../data.json";
import descriptions from "../description.json";
import type { Node } from "../models/node";
import type { Description } from "../models/description";
import { SUBJECT_META } from "./subjectMeta";
import { LEARN_INDEX } from "@/constants/routes";

const allNodes = data as Node[];
const allDescs = descriptions as Description[];

export function toSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function findNodeById(id: number): Node | undefined {
  return allNodes.find((n) => n.id === id);
}

/** The page of a topic or subtopic node, or undefined for an id that is neither. */
export function syllabusNodeHref(id: number): string | undefined {
  const node = findNodeById(id);
  if (!node) return undefined;
  if (node.type === "TOPIC") return `${LEARN_INDEX}/${toSlug(node.title)}`;
  if (node.type !== "SUBTOPIC" || node.parent_id === null) return undefined;
  const parent = findNodeById(node.parent_id);
  return parent ? `${LEARN_INDEX}/${toSlug(parent.title)}/${toSlug(node.title)}` : undefined;
}

export function findTopicBySlug(slug: string): Node | undefined {
  return allNodes.find((n) => n.type === "TOPIC" && toSlug(n.title) === slug);
}

export function findSubtopicBySlug(topicId: number, slug: string): Node | undefined {
  return allNodes.find(
    (n) => n.type === "SUBTOPIC" && n.parent_id === topicId && toSlug(n.title) === slug
  );
}

export type NodePageMeta = { title: string; description: string };

/** A topic or subtopic page's h1, and the start of its title: "Distance, Time and Speed for CAT". */
export function nodeHeading(node: Node): string {
  return `${node.title} for CAT`;
}

// Google renders roughly 60 characters of a title, and the layout template ("%s | StudyNaksha")
// appends this suffix to whatever is returned here.
const TITLE_SUFFIX = " | StudyNaksha";
const TITLE_BUDGET = 60 - TITLE_SUFFIX.length;

// Google shows about 155 to 160 characters of a description. The old builder cut the text at 130
// and added "...", which ended most descriptions mid-word ("the distance cov...").
const DESCRIPTION_BUDGET = 160;
const DESCRIPTION_TAIL = "Free CAT prep resources on StudyNaksha.";
const ELLIPSIS = "…";

/**
 * Adds each sentence after the first only if it still fits, so the description ends on a whole
 * sentence. A first sentence longer than the budget is cut at the last word that fits.
 */
function fitSentences([first, ...rest]: string[]): string {
  if (first.length > DESCRIPTION_BUDGET) {
    const cut = first.slice(0, DESCRIPTION_BUDGET - ELLIPSIS.length);
    return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}${ELLIPSIS}`;
  }
  return rest.reduce((text, next) => {
    const joined = `${text} ${next}`;
    return joined.length <= DESCRIPTION_BUDGET ? joined : text;
  }, first);
}

/** Where the node sits, as one short sentence: the subtopic's topic and section, or the topic's size. */
function contextSentence(node: Node, parent: Node | undefined): string | null {
  if (node.type === "TOPIC") {
    const count = allNodes.filter((n) => n.type === "SUBTOPIC" && n.parent_id === node.id).length;
    return `${count} ${count === 1 ? "subtopic" : "subtopics"}, in the order to study them.`;
  }
  const section = parent?.parent_id != null ? SUBJECT_META[parent.parent_id]?.abbr : undefined;
  return parent && section ? `Part of ${parent.title} in CAT ${section}.` : null;
}

/** The browser tab title a node's own page gets, for when the roadmap shows it without a page load. */
export function nodeDocumentTitle(nodeId: number): string | null {
  const meta = buildNodePageMeta(nodeId);
  return meta ? `${meta.title}${TITLE_SUFFIX}` : null;
}

export function buildNodePageMeta(nodeId: number): NodePageMeta | null {
  const node = findNodeById(nodeId);
  if (!node || node.type === "SUBJECT") return null;

  const parent = node.parent_id != null ? findNodeById(node.parent_id) : undefined;

  // The subject name used to be interpolated into every subtopic title, producing
  // titles up to 137 characters — "… — Critical Reasoning (Verbal Ability and Reading
  // Comprehension) for CAT | StudyNaksha" — of which a searcher saw the first 60.
  // The node's own name is the part that distinguishes the page, so it leads, and the
  // parent is added only when it still fits.
  const base = nodeHeading(node);
  const withParent = parent ? `${node.title} — ${parent.title} for CAT` : base;
  const title =
    node.type === "SUBTOPIC" && withParent.length <= TITLE_BUDGET ? withParent : base;

  const lead =
    allDescs.find((d) => d.parent_id === nodeId)?.text ??
    `Study ${node.title} for CAT, with revision notes and the related topics.`;
  const context = contextSentence(node, parent);
  const description = fitSentences(context ? [lead, context, DESCRIPTION_TAIL] : [lead, DESCRIPTION_TAIL]);

  return { title, description };
}
