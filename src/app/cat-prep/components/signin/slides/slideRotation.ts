// slideRotation — the feature slideshow's rotation as pure state: where it starts, how it steps and wraps, and when it may advance (P018)
import type { FeatureSlideId } from "../featureSlides";

/** Time each slide stays up while the slideshow rotates on its own. */
export const SLIDE_ADVANCE_MS = 4500;

/** A touch has to travel this far sideways, and more sideways than down, to count as a swipe. */
export const SWIPE_MIN_PX = 40;

export type Rotation = {
  index: number;
  /** Times each slide has been shown; a slide's demo restarts when its count changes. */
  runs: readonly number[];
};

/**
 * No pause on hover: people rest the mouse on a slideshow to watch it, and it looked broken
 * standing still under the cursor (28 Dec 2026). The pause button is the way to stop it.
 */
export type PauseReasons = {
  /** Keyboard focus is inside (tabbing through the dots); a mouse click on a dot doesn't count. */
  keyboardFocus: boolean;
  /** The reader pressed the pause button. */
  stopped: boolean;
  /** The tab is in the background, so nobody is watching. */
  pageHidden: boolean;
  reducedMotion: boolean;
};

export type SlideStep = -1 | 0 | 1;

export function wrapIndex(index: number, count: number): number {
  return ((index % count) + count) % count;
}

/** Opens on `first`; an id missing from the order falls back to the first slide. */
export function startRotation(order: readonly FeatureSlideId[], first: FeatureSlideId): Rotation {
  return { index: Math.max(0, order.indexOf(first)), runs: order.map(() => 0) };
}

export function showSlide(rotation: Rotation, index: number): Rotation {
  const target = wrapIndex(index, rotation.runs.length);
  if (target === rotation.index) return rotation;
  return {
    index: target,
    runs: rotation.runs.map((run, i) => (i === target ? run + 1 : run)),
  };
}

export function stepSlide(rotation: Rotation, step: SlideStep): Rotation {
  return showSlide(rotation, rotation.index + step);
}

export function isRotating(reasons: PauseReasons): boolean {
  return !reasons.keyboardFocus && !reasons.stopped && !reasons.pageHidden && !reasons.reducedMotion;
}

/** Announcing every automatic change would talk over the sign-in; a paused one is the reader's doing. */
export function liveMode(rotating: boolean): "off" | "polite" {
  return rotating ? "off" : "polite";
}

/** A swipe left shows the next slide, a swipe right the previous one. */
export function swipeStep(dx: number, dy: number): SlideStep {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
