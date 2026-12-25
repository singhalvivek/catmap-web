// siteNav — the study surfaces (the personal plan first): the mode nav, the mobile menu and the masthead links
import { MY_PLAN_PATH, PROFILE_PATH } from "./routes";

export const SITE_SURFACES = [
  { key: "plan", label: "My plan", href: MY_PLAN_PATH },
  { key: "learn", label: "Learn", href: "/cat-prep" },
  { key: "practice", label: "Practice", href: "/cat-prep/practice" },
  { key: "daily-dose", label: "Daily Dose", href: "/cat-prep/daily-dose" },
  { key: "pyq", label: "Past papers", href: "/cat-prep/pyq" },
  { key: "how-to-prepare", label: "How to prepare", href: "/cat-prep/how-to-prepare" },
] as const;

export type SiteSurfaceKey = (typeof SITE_SURFACES)[number]["key"];

const NO_SURFACE_PATHS = [PROFILE_PATH, "/cat-prep/analysis-preview"];

/** The surface a path belongs to, so a player or paper page still marks its section. */
export function activeSurface(pathname: string): SiteSurfaceKey | null {
  if (pathname !== "/cat-prep" && !pathname.startsWith("/cat-prep/")) return null;
  if (pathname === MY_PLAN_PATH) return "plan";
  if (pathname === "/cat-prep/pyq" || pathname.startsWith("/cat-prep/pyq/")) return "pyq";
  if (pathname === "/cat-prep/practice" || pathname.startsWith("/cat-prep/practice/")) return "practice";
  if (pathname === "/cat-prep/daily-dose" || pathname.startsWith("/cat-prep/daily-dose/")) return "daily-dose";
  if (pathname === "/cat-prep/how-to-prepare") return "how-to-prepare";
  // Account and sample pages live under /cat-prep without being part of any surface.
  if (NO_SURFACE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  return "learn";
}

/** The surfaces the masthead links to on wide screens, in reading order; the Menu lists them
 *  all. Learn is called by what it is to a stranger: the syllabus. */
const MASTHEAD_KEYS: readonly SiteSurfaceKey[] = ["plan", "pyq", "practice", "learn"];
const MASTHEAD_LABEL: Partial<Record<SiteSurfaceKey, string>> = { learn: "Syllabus" };

export const MASTHEAD_LINKS = MASTHEAD_KEYS.flatMap((key) =>
  SITE_SURFACES.filter((s) => s.key === key).map((s) => ({
    key: s.key,
    href: s.href,
    label: MASTHEAD_LABEL[s.key] ?? s.label,
  }))
);
