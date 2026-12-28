// pyqAnalysisPayload.test — a kept analysis must be the current version, and a failed analysis throws instead of being kept as "no attempt", and a failed trend alone falls back to the kept one
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ responses: {} as Record<string, Response>, kept: null as unknown }));
vi.mock("../app/cat-prep/lib/userDataCache", () => ({ readUserCache: () => h.kept }));
vi.mock("../app/cat-prep/lib/authedFetch", () => ({
  authedFetch: async (path: string) => h.responses[path] ?? new Response("null", { status: 404 }),
}));

import { isAnalysisPayload, loadPyqAnalysis } from "../app/cat-prep/lib/pyqAnalysisPayload";
import { ANALYSIS_VERSION } from "../constants/analysis";
import { PYQ_MOCK_TREND_API_PATH, pyqPaperApiPath } from "../constants/routes";

const slug = "cat-2025-slot-1";
const analysis = { version: ANALYSIS_VERSION, paperSlug: slug };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  h.responses = {};
  h.kept = null;
});

describe("isAnalysisPayload", () => {
  it("accepts the current version, and no attempt", () => {
    expect(isAnalysisPayload({ analysis, trend: [] })).toBe(true);
    expect(isAnalysisPayload({ analysis: null, trend: [] })).toBe(true);
  });

  it("rejects an older version, a missing trend, or anything else", () => {
    expect(isAnalysisPayload({ analysis: { ...analysis, version: ANALYSIS_VERSION - 1 }, trend: [] })).toBe(false);
    expect(isAnalysisPayload({ analysis })).toBe(false);
    expect(isAnalysisPayload({ analysis: "x", trend: [] })).toBe(false);
    expect(isAnalysisPayload(null)).toBe(false);
  });
});

describe("loadPyqAnalysis", () => {
  it("returns the analysis and the trend, and null for no attempt", async () => {
    h.responses[pyqPaperApiPath(slug, "analysis")] = json(analysis);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json([{ paperSlug: slug }]);
    expect(await loadPyqAnalysis(slug, "u1")).toEqual({ analysis, trend: [{ paperSlug: slug }] });
    h.responses[pyqPaperApiPath(slug, "analysis")] = json(null);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json([]);
    expect(await loadPyqAnalysis(slug, "u1")).toEqual({ analysis: null, trend: [] });
  });

  it("throws when the analysis request fails", async () => {
    h.responses[pyqPaperApiPath(slug, "analysis")] = json({}, 500);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json([]);
    await expect(loadPyqAnalysis(slug, "u1")).rejects.toThrow("500");
  });

  it("keeps a good analysis when only the trend fails, with the kept trend or none", async () => {
    h.responses[pyqPaperApiPath(slug, "analysis")] = json(analysis);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json({}, 503);
    expect(await loadPyqAnalysis(slug, "u1")).toEqual({ analysis, trend: [] });
    h.responses[pyqPaperApiPath(slug, "analysis")] = json(analysis);
    h.responses[PYQ_MOCK_TREND_API_PATH] = json({}, 503);
    h.kept = { analysis, trend: [{ paperSlug: "older" }] };
    expect(await loadPyqAnalysis(slug, "u1")).toEqual({ analysis, trend: [{ paperSlug: "older" }] });
  });
});
