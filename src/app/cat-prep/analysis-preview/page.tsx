// page — preview of the mock-analysis UI on sample data, with no attempt or sign-in required.
// Runs the real deriveAttemptAnalysis engine on a representative attempt and renders AnalysisView,
// so this is genuine engine + component output. The per-paper, per-user analysis built from a real
// stored attempt reuses the same AnalysisView.
import type { Metadata } from "next";
import { deriveAttemptAnalysis } from "@/lib/analysis";
import { buildSampleAnalysisInput, SAMPLE_PAPER_SLUG } from "@/constants/analysisSample";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import AnalysisView from "@/app/cat-prep/daily-dose/challenge/components/AnalysisView";
import Header from "@/app/cat-prep/components/Header";

export const metadata: Metadata = {
  title: "Mock Analysis — Preview",
  robots: { index: false, follow: false },
};

export default function AnalysisPreviewPage() {
  const analysis = deriveAttemptAnalysis(buildSampleAnalysisInput());
  const meta = getPyqPaper(SAMPLE_PAPER_SLUG);
  const label = meta ? pyqPaperLabel(meta) : "CAT 2024 — Slot 1";
  return (
    <>
      <Header />
      <AnalysisView analysis={analysis} paperLabel={label} isSample backHref="/cat-prep/pyq" />
    </>
  );
}
