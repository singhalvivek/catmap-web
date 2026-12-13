// lineProgress.test — stations, read counts and the next stop for one section's line
import { describe, it, expect } from "vitest";
import { lineProgress, stationState } from "../app/cat-prep/lib/lineProgress";
import type { Node } from "../app/cat-prep/models/node";
import { ProgressStatus } from "../app/cat-prep/models/progress";

const sub = (id: number, order: number): Node => ({
  id,
  parent_id: null,
  title: `Sub ${id}`,
  type: "SUBTOPIC",
  order_index: order,
});

// Children deliberately out of order_index order, as data.json has them.
const section: Node = {
  id: 2,
  parent_id: 1,
  title: "QA",
  type: "SUBJECT",
  order_index: 1,
  children: [
    { id: 20, parent_id: 2, title: "Second", type: "TOPIC", order_index: 2, children: [sub(21, 1)] },
    {
      id: 10,
      parent_id: 2,
      title: "First",
      type: "TOPIC",
      order_index: 1,
      children: [sub(12, 2), sub(11, 1)],
    },
  ],
};

describe("lineProgress", () => {
  it("orders stations and stops by order_index and starts at the first stop", () => {
    const line = lineProgress(section, {});
    expect(line.stations.map((s) => s.topic.id)).toEqual([10, 20]);
    expect(line.stations[0].subtopics.map((s) => s.id)).toEqual([11, 12]);
    expect(line.total).toBe(3);
    expect(line.done).toBe(0);
    expect(line.next).toEqual({ station: 0, subtopic: line.stations[0].subtopics[0] });
  });

  it("moves the next stop past completed subtopics, not in-progress ones", () => {
    const line = lineProgress(section, {
      11: ProgressStatus.COMPLETED,
      12: ProgressStatus.COMPLETED,
      21: ProgressStatus.IN_PROGRESS,
    });
    expect(line.done).toBe(2);
    expect(line.next?.station).toBe(1);
    expect(line.next?.subtopic.id).toBe(21);
    expect(stationState(line.stations[0])).toBe("done");
    expect(stationState(line.stations[1])).toBe("todo");
  });

  it("has no next stop once the whole line is read", () => {
    const line = lineProgress(section, {
      11: ProgressStatus.COMPLETED,
      12: ProgressStatus.COMPLETED,
      21: ProgressStatus.COMPLETED,
    });
    expect(line.next).toBeNull();
  });

  it("marks a station partial when some of its stops are read", () => {
    const line = lineProgress(section, { 11: ProgressStatus.COMPLETED });
    expect(stationState(line.stations[0])).toBe("partial");
  });
});
