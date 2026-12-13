// SiteLinks — the masthead's links into the surfaces on wide screens; the Menu takes over below 720px
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MASTHEAD_LINKS, activeSurface } from "@/constants/siteNav";

export default function SiteLinks() {
  const current = activeSurface(usePathname());

  return (
    <nav className="nk-site-links" aria-label="Site">
      {MASTHEAD_LINKS.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          className="nk-site-link"
          aria-current={current === item.key ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
