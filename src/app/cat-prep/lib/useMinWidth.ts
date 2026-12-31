// useMinWidth — whether the viewport is at least a given width; null until mounted, so the server and hydration renders agree
"use client";

import { useCallback, useSyncExternalStore } from "react";

/** The width where the lesson reader stops being a bottom sheet and becomes the page (matches the CSS). */
export const DESKTOP_MIN_WIDTH = 1024;

export function useMinWidth(px: number): boolean | null {
  const query = `(min-width: ${px}px)`;
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia(query).matches,
    () => null
  );
}
