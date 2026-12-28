// pyqAnalysisPayload — one paper's mock analysis and the trend across mocks, as loaded for the analysis page and kept for its next visit (P013)
import { ANALYSIS_VERSION } from "@/constants/analysis";
import { PYQ_MOCK_TREND_API_PATH, pyqPaperApiPath } from "@/constants/routes";
import type { AttemptAnalysis, MockTrendPoint } from "../models/analysis";
import { USER_CACHE } from "@/constants/userCache";
import { authedFetch } from "./authedFetch";
import { readUserCache } from "./userDataCache";

/** `analysis` is null when the paper has no mock attempt (the API answers 200 with null). */
export type AnalysisPayload = { analysis: AttemptAnalysis | null; trend: MockTrendPoint[] };

/** Only the current analysis version, so a copy kept before a shape change is never rendered. */
export function isAnalysisPayload(value: unknown): value is AnalysisPayload {
  if (typeof value !== "object" || value === null) return false;
  const { analysis, trend } = value as Record<string, unknown>;
  if (!Array.isArray(trend)) return false;
  if (analysis === null) return true;
  if (typeof analysis !== "object") return false;
  const a = analysis as Record<string, unknown>;
  return a.version === ANALYSIS_VERSION && typeof a.paperSlug === "string";
}

/**
 * A failed analysis request throws, so useSignedInData keeps the copy it has rather than keeping
 * a server error as "no attempt". A failed trend alone does not hide a good analysis: it falls
 * back to the kept trend (or none), so an empty one is never kept over a good one.
 */
export async function loadPyqAnalysis(paperSlug: string, uid: string): Promise<AnalysisPayload> {
  const analysisPath = pyqPaperApiPath(paperSlug, "analysis");
  const [res, trendRes] = await Promise.all([authedFetch(analysisPath), authedFetch(PYQ_MOCK_TREND_API_PATH)]);
  if (!res.ok) throw new Error(`GET ${analysisPath} ${res.status}`);
  const trend = trendRes.ok
    ? ((await trendRes.json()) as MockTrendPoint[])
    : readUserCache(USER_CACHE.pyqAnalysis, uid, isAnalysisPayload, paperSlug)?.trend ?? [];
  return { analysis: (await res.json()) as AttemptAnalysis | null, trend };
}
