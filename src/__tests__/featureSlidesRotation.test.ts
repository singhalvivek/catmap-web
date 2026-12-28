// featureSlidesRotation.test — the sign-in slideshow starts on the asked-for slide, steps and wraps through the order, pauses for the right reasons, and its copy and sample data hold (P018)
import { describe, expect, it } from "vitest";
import { FEATURE_SLIDE, FEATURE_SLIDE_ORDER } from "../app/cat-prep/components/signin/featureSlides";
import {
  SWIPE_MIN_PX,
  isRotating,
  liveMode,
  showSlide,
  startRotation,
  stepSlide,
  swipeStep,
  wrapIndex,
  type PauseReasons,
} from "../app/cat-prep/components/signin/slides/slideRotation";
import { SLIDE_COPY, dotLabel, slideLabel } from "../app/cat-prep/components/signin/slides/slideCopy";
import { SAMPLE_ACTIVITY, SAMPLE_SYLLABUS } from "../app/cat-prep/components/signin/slides/sampleData";

const COUNT = FEATURE_SLIDE_ORDER.length;
const NONE: PauseReasons = { hovered: false, focused: false, stopped: false, pageHidden: false, reducedMotion: false };

describe("startRotation", () => {
  it.each(FEATURE_SLIDE_ORDER.map((id, i) => [id, i] as const))("opens on %s at index %i", (id, index) => {
    expect(startRotation(FEATURE_SLIDE_ORDER, id).index).toBe(index);
  });

  it("starts every slide with no runs", () => {
    expect(startRotation(FEATURE_SLIDE_ORDER, FEATURE_SLIDE.mock).runs).toEqual(FEATURE_SLIDE_ORDER.map(() => 0));
  });

  it("falls back to the first slide when the id is not in the order", () => {
    expect(startRotation([FEATURE_SLIDE.streak, FEATURE_SLIDE.mock], FEATURE_SLIDE.activity).index).toBe(0);
  });
});

describe("stepping", () => {
  it("wraps indexes both ways", () => {
    expect(wrapIndex(COUNT, COUNT)).toBe(0);
    expect(wrapIndex(-1, COUNT)).toBe(COUNT - 1);
    expect(wrapIndex(2, COUNT)).toBe(2);
  });

  it("follows the order from the first slide and wraps after the last", () => {
    let rotation = startRotation(FEATURE_SLIDE_ORDER, FEATURE_SLIDE.devices);
    const seen = [];
    for (let i = 0; i < COUNT; i++) {
      seen.push(FEATURE_SLIDE_ORDER[rotation.index]);
      rotation = stepSlide(rotation, 1);
    }
    expect(seen).toEqual([
      FEATURE_SLIDE.devices,
      FEATURE_SLIDE.activity,
      FEATURE_SLIDE.streak,
      FEATURE_SLIDE.mock,
      FEATURE_SLIDE.syllabus,
    ]);
    expect(FEATURE_SLIDE_ORDER[rotation.index]).toBe(FEATURE_SLIDE.devices);
  });

  it("steps back from the first slide to the last", () => {
    const rotation = stepSlide(startRotation(FEATURE_SLIDE_ORDER, FEATURE_SLIDE.streak), -1);
    expect(FEATURE_SLIDE_ORDER[rotation.index]).toBe(FEATURE_SLIDE.activity);
  });

  it("counts a run for the slide shown, so its demo restarts, and only for it", () => {
    const rotation = showSlide(startRotation(FEATURE_SLIDE_ORDER, FEATURE_SLIDE.streak), 2);
    expect(rotation.index).toBe(2);
    expect(rotation.runs).toEqual([0, 0, 1, 0, 0]);
    expect(showSlide(rotation, 0).runs).toEqual([1, 0, 1, 0, 0]);
  });

  it("leaves the rotation as it is when the shown slide is asked for again", () => {
    const rotation = startRotation(FEATURE_SLIDE_ORDER, FEATURE_SLIDE.mock);
    expect(showSlide(rotation, 1)).toBe(rotation);
    expect(stepSlide(rotation, 0)).toBe(rotation);
  });
});

describe("pausing", () => {
  it("rotates only when nothing holds it", () => {
    expect(isRotating(NONE)).toBe(true);
  });

  it.each(["hovered", "focused", "stopped", "pageHidden", "reducedMotion"] as const)("holds while %s", (reason) => {
    expect(isRotating({ ...NONE, [reason]: true })).toBe(false);
  });

  it("stays quiet while rotating and announces while paused", () => {
    expect(liveMode(true)).toBe("off");
    expect(liveMode(false)).toBe("polite");
  });
});

describe("swipeStep", () => {
  it("shows the next slide on a swipe left and the previous on a swipe right", () => {
    expect(swipeStep(-SWIPE_MIN_PX, 0)).toBe(1);
    expect(swipeStep(SWIPE_MIN_PX, 0)).toBe(-1);
  });

  it("ignores short moves and mostly vertical ones", () => {
    expect(swipeStep(SWIPE_MIN_PX - 1, 0)).toBe(0);
    expect(swipeStep(-60, 80)).toBe(0);
    expect(swipeStep(60, 60)).toBe(0);
  });
});

describe("slide copy", () => {
  it("labels slides and dots by their place in the order", () => {
    expect(slideLabel(0, COUNT)).toBe("1 of 5");
    expect(dotLabel(1, COUNT, FEATURE_SLIDE.mock)).toBe("Show slide 2 of 5: mock score");
  });

  it.each(FEATURE_SLIDE_ORDER)("gives %s a name, card label, title and sentence", (id) => {
    const copy = SLIDE_COPY[id];
    expect(copy.name).not.toBe("");
    expect(copy.card).not.toBe("");
    expect(copy.text).not.toBe("");
    // On phones the title shares one line of the demo card with the Example tag.
    expect(copy.title.length).toBeLessThanOrEqual(18);
  });
});

describe("sample data", () => {
  it("draws whole weeks", () => {
    expect(SAMPLE_ACTIVITY.every((week) => week.length === 7)).toBe(true);
  });

  it("only ever moves a syllabus line forward and within its total", () => {
    for (const line of SAMPLE_SYLLABUS) {
      expect(line.from).toBeLessThanOrEqual(line.to);
      expect(line.to).toBeLessThanOrEqual(line.total);
    }
  });
});
