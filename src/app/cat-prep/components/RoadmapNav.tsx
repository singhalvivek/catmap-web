// RoadmapNav — surface switcher on every roadmap page, in a row that shows when it scrolls
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Scroller from "@/app/components/Scroller";
import { SITE_SURFACES, activeSurface } from "@/constants/siteNav";

export default function RoadmapNav() {
  const pathname = usePathname();
  const active = activeSurface(pathname);

  return (
    // Spacing belongs to the caller, not the nav — it used to carry marginBottom: 20 of its
    // own, which meant every surface inherited a gap it could not adjust.
    <nav aria-label="CAT surfaces">
      <Scroller className="roadmap-nav" activeSelector='[aria-current="page"]'>
        {SITE_SURFACES.map((item) => {
          const isActive = active === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              className="roadmap-nav__item"
              /*
               * aria-current is the whole point of this attribute and the repo had zero uses
               * of it anywhere: the active surface was conveyed by colour alone, so a screen
               * reader announced five identical links.
               */
              aria-current={isActive ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </Scroller>
    </nav>
  );
}
