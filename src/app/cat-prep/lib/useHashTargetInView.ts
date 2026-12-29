// useHashTargetInView — keeps the element a #fragment names in view while the content around it settles
"use client";

import { useEffect } from "react";

// Long enough for MathJax to load and typeset on a slow phone; any scroll by the reader ends it sooner.
const SETTLE_MS = 6000;
const READER_INPUT_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/**
 * For a landing on `#<prefix>…` inside `containerRef`. The browser's own jump happens once, at
 * parse time; then the reader's dialog moves focus and MathJax re-typesets formulas, and each
 * layout shift moves the target. This scrolls it back after every resize of the container,
 * until the reader scrolls, presses a key or taps, or the content has had time to settle.
 */
export function useHashTargetInView(containerRef: React.RefObject<HTMLElement | null>, prefix: string) {
  useEffect(() => {
    const container = containerRef.current;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!container || !id.startsWith(prefix)) return;
    const target = document.getElementById(id);
    if (!target || !container.contains(target)) return;

    const scroll = () => target.scrollIntoView({ block: "start" });
    // A frame later, so the scroll lands after the dialog's focus move in its own mount effect.
    const frame = requestAnimationFrame(scroll);
    const observer = new ResizeObserver(scroll);
    observer.observe(container);

    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      for (const type of READER_INPUT_EVENTS) window.removeEventListener(type, stop);
    };
    const timer = window.setTimeout(stop, SETTLE_MS);
    for (const type of READER_INPUT_EVENTS) window.addEventListener(type, stop, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, [containerRef, prefix]);
}
