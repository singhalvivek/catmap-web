// demoMotion — reduced-motion preference, whether the tab is visible, and the step counter that drives a slide's demo (P018)
"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";

export type DemoProps = {
  /** True while the demo's slide is showing and motion is allowed; otherwise it shows its finished state. */
  playing: boolean;
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const prefersReducedMotion = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;

/** The server cannot know the preference, so it renders motion and the client corrects it after hydration. */
const serverPrefersReducedMotion = () => false;

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, serverPrefersReducedMotion);
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

const pageHidden = () => document.hidden;

const serverPageHidden = () => false;

export function usePageHidden(): boolean {
  return useSyncExternalStore(subscribeVisibility, pageHidden, serverPageHidden);
}

/**
 * Counts from 0 to `steps`, one step every `stepMs`, while playing. A demo is remounted each
 * time its slide is shown, so the count starts again from 0.
 */
export function useDemoStep(playing: boolean, steps: number, stepMs: number): number {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!playing || step >= steps) return;
    const timer = setTimeout(() => setStep(step + 1), stepMs);
    return () => clearTimeout(timer);
  }, [playing, step, steps, stepMs]);

  return playing ? step : steps;
}

/** Hands a demo's step length to its CSS, so staggered animations keep time with the count. */
export function stepStyle(stepMs: number): CSSProperties {
  return { "--fs-step": `${stepMs}ms` } as CSSProperties;
}
