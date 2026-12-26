// mockScope — pure: a past-paper mock is the whole paper or one of its sections; this names each attempt and its URLs
import type { PyqSection } from "@/app/cat-prep/models/pyq";
import { PYQ_INDEX, pyqPaperApiPath } from "@/constants/routes";

export const SECTION_PARAM = "section";
const PYQ_SECTIONS: readonly PyqSection[] = ["VARC", "DILR", "QA"];

export type MockScope = { paperSlug: string; section: PyqSection | null };

/** A section named in a URL, or null for the whole paper; anything else is not a section. */
export function parseSectionParam(raw: string | string[] | null | undefined): PyqSection | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return PYQ_SECTIONS.find((s) => s === value) ?? null;
}

/** The key a scope's draft, local result and test id are stored under; a whole paper keeps its old key. */
export const scopeKey = (scope: MockScope) => (scope.section ? `${scope.paperSlug}--${scope.section}` : scope.paperSlug);

const sectionQuery = (section: PyqSection | null) => (section ? `?${SECTION_PARAM}=${section}` : "");

export const mockPageHref = (scope: MockScope) => `${PYQ_INDEX}/${scope.paperSlug}/mock${sectionQuery(scope.section)}`;

export const mockApiPath = (scope: MockScope, action: "result" | "submit") =>
  `${pyqPaperApiPath(scope.paperSlug, action)}${sectionQuery(scope.section)}`;
