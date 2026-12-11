// OpenDetailsForHash — opens a closed <details> when the URL's #fragment points inside it, on load and on hash change
"use client";

import { useEffect } from "react";

// Chrome opens a closed <details> for a link to something inside it; Safari and older Firefox don't, so a link to
// /cat-prep/pyq#year-1999 would land on nothing. This does it everywhere, then scrolls to the target.
export default function OpenDetailsForHash({ detailsId }: { detailsId: string }) {
  useEffect(() => {
    const open = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const details = document.getElementById(detailsId);
      const target = id ? document.getElementById(id) : null;
      if (!(details instanceof HTMLDetailsElement) || !target || !details.contains(target) || details.open) return;
      details.open = true;
      target.scrollIntoView();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [detailsId]);
  return null;
}
