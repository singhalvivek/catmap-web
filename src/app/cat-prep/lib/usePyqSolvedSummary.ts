// usePyqSolvedSummary — PYQ questions solved (browse + mock, max per paper), per paper and in total; the kept mock counts show before Firebase answers (P013)
"use client";

import { useEffect, useState } from "react";
import { ALL_PYQ_PAPERS } from "@/constants/pyqPapers";
import { PYQ_PROGRESS_API_PATH } from "@/constants/routes";
import { USER_CACHE } from "@/constants/userCache";
import { authedFetch } from "./authedFetch";
import { loadLocalProgress, subscribePracticeProgress } from "./practiceProgressStore";
import { useSignedInData } from "./useSignedInData";

// 20 official CAT questions is treated as sufficient hands-on exposure to the real format.
const PYQ_SOLVED_TARGET = 20;

export type PyqSolvedSummary = {
  solved: number;
  target: number;
  /** Questions answered per paper slug. The index renders this; it used to be discarded. */
  byPaper: Record<string, number>;
};

const EMPTY: PyqSolvedSummary = { solved: 0, target: PYQ_SOLVED_TARGET, byPaper: {} };

type MockCounts = Record<string, number>;

export async function loadMockCounts(): Promise<MockCounts> {
  const res = await authedFetch(PYQ_PROGRESS_API_PATH);
  if (!res.ok) throw new Error(`GET ${PYQ_PROGRESS_API_PATH} ${res.status}`);
  return (await res.json()) as MockCounts;
}

export function isMockCounts(value: unknown): value is MockCounts {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((count) => typeof count === "number")
  );
}

export function usePyqSolvedSummary(enabled = true): PyqSolvedSummary {
  const [summary, setSummary] = useState<PyqSolvedSummary>(EMPTY);
  // The kept counts for the remembered user at once, fresh ones once Firebase answers; none
  // when signed out or when the API fails, which leaves the browse-only count, as before.
  const { data: mockCounts } = useSignedInData({
    cache: USER_CACHE.pyqMockCounts,
    load: loadMockCounts,
    isValid: isMockCounts,
    enabled,
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const counts = mockCounts ?? {};

    function publish() {
      const browseCounts: Record<string, number> = {};
      for (const paper of ALL_PYQ_PAPERS) {
        const progress = loadLocalProgress(paper.slug);
        browseCounts[paper.slug] = progress ? Object.keys(progress.answers).length : 0;
      }

      /*
       * max() per paper, not a plain sum, so attempting the same paper via both browse and
       * mock does not double-count the overlap. The per-paper figures are kept now rather
       * than collapsed: the index was computing "have I started this paper" for all 39 and
       * then throwing it away, while every row showed nothing at all.
       */
      const byPaper: Record<string, number> = {};
      let total = 0;
      for (const paper of ALL_PYQ_PAPERS) {
        const count = Math.max(browseCounts[paper.slug] ?? 0, counts[paper.slug] ?? 0);
        byPaper[paper.slug] = count;
        total += count;
      }

      if (!cancelled) setSummary({ solved: total, target: PYQ_SOLVED_TARGET, byPaper });
    }

    publish();
    // Answers pulled from the account after sign-in land in localStorage after the first
    // publish above, so the figures have to follow the store rather than be read once.
    const unsubscribeProgress = subscribePracticeProgress(publish);
    return () => {
      cancelled = true;
      unsubscribeProgress();
    };
  }, [enabled, mockCounts]);

  return summary;
}
