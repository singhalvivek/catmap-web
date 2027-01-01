// page — /cat-prep/pyq: the CAT past-papers index; XAT's is /cat-prep/xat-pyq
import type { Metadata } from "next";
import { ENV } from "@/config/env";
import { PYQ_EARLIEST_YEAR, PYQ_LATEST_YEAR } from "@/constants/pyqPapers";
import { PYQ_INDEX } from "@/constants/routes";
import PyqHubPage from "../components/PyqHubPage";

export const metadata: Metadata = {
  title: `CAT Previous Year Question Papers (PYQ) ${PYQ_EARLIEST_YEAR}–${PYQ_LATEST_YEAR}`,
  description:
    `Free CAT previous year question papers from ${PYQ_EARLIEST_YEAR} to ${PYQ_LATEST_YEAR} with detailed solutions. Practice question by question or attempt a full timed mock test. Covers VARC, DILR and Quant sections.`,
  alternates: { canonical: `${ENV.SITE_URL}${PYQ_INDEX}` },
};

export default function PyqIndexPage() {
  return <PyqHubPage exam="CAT" />;
}
