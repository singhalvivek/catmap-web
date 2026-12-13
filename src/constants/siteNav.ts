// siteNav — the five study surfaces, in one list for the mode nav and the mobile menu

export const SITE_SURFACES = [
  { key: "learn", label: "Learn", href: "/cat-prep" },
  { key: "practice", label: "Practice", href: "/cat-prep/practice" },
  { key: "daily-dose", label: "Daily Dose", href: "/cat-prep/daily-dose" },
  { key: "pyq", label: "Past papers", href: "/cat-prep/pyq" },
  { key: "how-to-prepare", label: "How to prepare", href: "/cat-prep/how-to-prepare" },
] as const;

export type SiteSurfaceKey = (typeof SITE_SURFACES)[number]["key"];

/** The surface a path belongs to, so a player or paper page still marks its section. */
export function activeSurface(pathname: string): SiteSurfaceKey | null {
  if (pathname !== "/cat-prep" && !pathname.startsWith("/cat-prep/")) return null;
  if (pathname === "/cat-prep/pyq" || pathname.startsWith("/cat-prep/pyq/")) return "pyq";
  if (pathname === "/cat-prep/practice" || pathname.startsWith("/cat-prep/practice/")) return "practice";
  if (pathname === "/cat-prep/daily-dose" || pathname.startsWith("/cat-prep/daily-dose/")) return "daily-dose";
  if (pathname === "/cat-prep/how-to-prepare") return "how-to-prepare";
  return "learn";
}
