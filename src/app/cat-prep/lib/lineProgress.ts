// lineProgress — one CAT section as a transit line: its topics as stations, and the next unread stop
import type { Node } from "../models/node";
import { ProgressStatus } from "../models/progress";

export type LineStation = {
  topic: Node;
  /** In order_index order, the roadmap's own idea of the sequence. */
  subtopics: Node[];
  /** Subtopics marked complete. */
  done: number;
};

export type LineProgress = {
  stations: LineStation[];
  total: number;
  done: number;
  /** The first subtopic not yet marked complete, and the station it sits at. Null once the
   *  whole line is read. */
  next: { station: number; subtopic: Node } | null;
};

const byOrder = (a: Node, b: Node) => a.order_index - b.order_index;

/** A node's children in order_index order: the sequence the map, the outline and the pager all follow. */
export function sortedChildren(node: Node | undefined): Node[] {
  return [...(node?.children ?? [])].sort(byOrder);
}

export function lineProgress(
  section: Node | undefined,
  progress: Record<number, ProgressStatus>
): LineProgress {
  const isDone = (n: Node) =>
    (progress[n.id] ?? ProgressStatus.NOT_STARTED) === ProgressStatus.COMPLETED;

  let next: LineProgress["next"] = null;
  let total = 0;
  let done = 0;

  const stations = sortedChildren(section).map((topic, i) => {
    const subtopics = sortedChildren(topic);
    const read = subtopics.filter(isDone).length;
    total += subtopics.length;
    done += read;
    if (!next) {
      const unread = subtopics.find((s) => !isDone(s));
      if (unread) next = { station: i, subtopic: unread };
    }
    return { topic, subtopics, done: read };
  });

  return { stations, total, done, next };
}

/** How far along the line a station is, as the route and the strip map both draw it. */
export function stationState(station: LineStation): "done" | "partial" | "todo" {
  if (station.subtopics.length > 0 && station.done === station.subtopics.length) return "done";
  return station.done > 0 ? "partial" : "todo";
}

/** The DOM id a station's route row carries, so the strip map can scroll to it. */
export function topicAnchorId(topicId: number): string {
  return `topic-${topicId}`;
}
