// SectionTracker — section-view and scroll-depth analytics, plus the reading-progress bar
"use client";

import { useEffect } from "react";
import { trackEvent } from "@/app/components/analytics";

const SCROLL_THRESHOLDS = [25, 50, 75, 100] as const;

type Props = {
  /** Identifies which home page fired the event, so preview traffic stays separable. */
  page: string;
};

/**
 * Renders nothing. It observes `[data-section]` elements that the server rendered, which is
 * why the content components no longer need to be client components to be measured.
 */
export default function SectionTracker({ page }: Props) {
  useEffect(() => {
    const fired = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.getAttribute("data-section");
          if (!id || fired.has(id)) return;
          fired.add(id);
          trackEvent("section_viewed", { section_id: id, page });
        });
      },
      { threshold: 0.5 }
    );

    document.querySelectorAll("[data-section]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [page]);

  useEffect(() => {
    const fired = new Set<number>();
    const root = document.documentElement;
    let frame = 0;

    function measure() {
      frame = 0;
      const total = root.scrollHeight;
      if (total <= 0) return;

      // Reading progress: how much of the page has passed the bottom of the viewport.
      const scrollable = total - window.innerHeight;
      const ratio = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 1;
      root.style.setProperty("--read-progress", ratio.toFixed(4));

      const pct = Math.round(((window.scrollY + window.innerHeight) / total) * 100);
      for (const threshold of SCROLL_THRESHOLDS) {
        if (pct >= threshold && !fired.has(threshold)) {
          fired.add(threshold);
          trackEvent("scroll_depth", { depth_percent: threshold, page });
        }
      }
    }

    // Coalesce to one measurement per frame — scroll fires far more often than that.
    function onScroll() {
      if (frame === 0) frame = requestAnimationFrame(measure);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    measure();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
      root.style.removeProperty("--read-progress");
    };
  }, [page]);

  return null;
}
