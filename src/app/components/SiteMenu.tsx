// SiteMenu — the masthead's Menu button on small screens: every study surface in one sheet
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_SURFACES, activeSurface } from "@/constants/siteNav";

export default function SiteMenu() {
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // A link inside the sheet navigates without unmounting the masthead, so the sheet closes
  // whenever the path is no longer the one it was opened on.
  const isOpen = open && openedOn === pathname;

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  return (
    <div className="nk-menu" ref={rootRef}>
      <button
        type="button"
        className="nk-menu__button"
        aria-expanded={isOpen}
        aria-controls="nk-menu-sheet"
        onClick={() => {
          setOpenedOn(pathname);
          setOpen((o) => !(o && openedOn === pathname));
        }}
      >
        Menu
      </button>
      {isOpen && (
        <nav id="nk-menu-sheet" className="nk-menu__sheet" aria-label="Study surfaces">
          {SITE_SURFACES.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="nk-menu__item"
              aria-current={activeSurface(pathname) === item.key ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
