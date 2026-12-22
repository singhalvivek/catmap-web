// keepAnswersPrompt.test — the "keep your answers" strip shows at 5 checked answers, again at 20 after a "Not now", and never after the last stage is dismissed; the count spans every practice surface
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase", () => ({ auth: {}, db: {} }));
vi.mock("firebase/auth", () => ({ onAuthStateChanged: vi.fn() }));
vi.mock("firebase/firestore", () => ({}));

const { keepAnswersStage } = await import("../app/cat-prep/lib/keepAnswersPrompt");
const { countCheckedAnswers, PROGRESS_PREFIX } = await import("../app/cat-prep/lib/practiceProgressStore");

describe("keepAnswersStage", () => {
  it("waits for 5 checked answers", () => {
    expect(keepAnswersStage(0, 0)).toBeNull();
    expect(keepAnswersStage(4, 0)).toBeNull();
    expect(keepAnswersStage(5, 0)).toBe(5);
  });

  it("stays away after Not now until 20, then for good", () => {
    expect(keepAnswersStage(12, 5)).toBeNull();
    expect(keepAnswersStage(20, 5)).toBe(20);
    expect(keepAnswersStage(80, 20)).toBeNull();
  });

  it("skips straight to the later stage for someone who reached it before ever seeing the strip", () => {
    expect(keepAnswersStage(25, 0)).toBe(20);
  });
});

describe("countCheckedAnswers", () => {
  it("adds up checked questions across chapters and ignores other keys", () => {
    const storage = new Map<string, string>([
      [PROGRESS_PREFIX + "quant-a", JSON.stringify({ answers: { 1: "A", 2: "B" }, correctAnswers: { 1: "A" } })],
      [PROGRESS_PREFIX + "dilr-b", JSON.stringify({ answers: { 1: "C" }, correctAnswers: { 1: "C", 2: "D" } })],
      ["sn_theme", "dark"],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => storage.get(k) ?? null,
      key: (i: number) => [...storage.keys()][i] ?? null,
      get length() {
        return storage.size;
      },
    });
    expect(countCheckedAnswers()).toBe(3);
    vi.unstubAllGlobals();
  });
});
