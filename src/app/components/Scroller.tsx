// Scroller — a horizontal scroll row that shows, by a fade and an arrow, which edge has more
"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type More = "none" | "start" | "end" | "both";

/** Pixels of slack before an edge counts as reached, so sub-pixel widths do not flicker. */
const EDGE_SLACK = 4;

export default function Scroller({
  children,
  className,
  activeSelector,
  role,
}: {
  children: ReactNode;
  /** Extra class for the scroll row itself (layout of its children). */
  className?: string;
  /** Scrolled into view on mount, so the current tab or station is never off screen. */
  activeSelector?: string;
  /** ARIA role for the row itself, such as "tablist" when its children are tabs. */
  role?: string;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState<More>("none");

  const measure = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const start = row.scrollLeft > EDGE_SLACK;
    const end = row.scrollLeft + row.clientWidth < row.scrollWidth - EDGE_SLACK;
    setMore(start && end ? "both" : start ? "start" : end ? "end" : "none");
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    if (activeSelector) {
      const active = row.querySelector<HTMLElement>(activeSelector);
      if (active) row.scrollLeft = active.offsetLeft - row.clientWidth / 2 + active.offsetWidth / 2;
    }
    // ResizeObserver reports once on observe, which also takes the first measurement.
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, [activeSelector, measure]);

  const nudge = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: direction * row.clientWidth * 0.7, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="nk-scroll" data-more={more}>
      <div ref={rowRef} className={`nk-scroller${className ? ` ${className}` : ""}`} data-more={more} role={role}>
        {children}
      </div>
      {/* Pointer conveniences only: keyboard and screen-reader users reach every item in the
          row itself, so the arrows stay out of the tab order and the accessibility tree. */}
      <button
        type="button"
        className="nk-scroll__cue"
        data-edge="start"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => nudge(-1)}
      >
        ‹
      </button>
      <button
        type="button"
        className="nk-scroll__cue"
        data-edge="end"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => nudge(1)}
      >
        ›
      </button>
    </div>
  );
}
