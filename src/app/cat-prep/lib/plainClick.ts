// plainClick — whether a click on a link is a plain left click, which the page may handle in place; modified clicks open a new tab as usual
import type { MouseEvent } from "react";

export function isPlainClick(e: MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}
