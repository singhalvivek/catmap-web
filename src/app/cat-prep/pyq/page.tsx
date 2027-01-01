// page — /cat-prep/pyq: the past-papers index, CAT and XAT
import type { Metadata } from "next";
import { ENV } from "@/config/env";
import data from "../data.json";
import descriptions from "../description.json";
import faqs from "../faq.json";

import { buildTree } from "../lib/buildTree";
import { ALL_RESOURCES } from "../lib/allResources";
import { Node } from "../models/node";
import { Description } from "../models/description";
import type { Faq as FaqType } from "../models/faq";

import { fetchPyqPapersIndex } from "@/lib/pyqQueries";
import { PYQ_EARLIEST_YEAR, PYQ_LATEST_YEAR, XAT_EARLIEST_YEAR, XAT_LATEST_YEAR } from "@/constants/pyqPapers";
import { ProgressProvider } from "../lib/ProgressContext";
import RoadmapContent from "../components/RoadmapContent";
import PyqFormatHistory from "../components/PyqFormatHistory";

export const metadata: Metadata = {
  title: "CAT & XAT Previous Year Question Papers with Solutions",
  description:
    `Free CAT previous year question papers from ${PYQ_EARLIEST_YEAR} to ${PYQ_LATEST_YEAR} with detailed solutions, practised question by question or as a full timed mock, and XAT papers from ${XAT_EARLIEST_YEAR} to ${XAT_LATEST_YEAR} with answer keys. Covers VARC, DILR and Quant, and XAT's VALR, Decision Making and QADI.`,
  alternates: { canonical: `${ENV.SITE_URL}/cat-prep/pyq` },
};

export default async function PyqIndexPage() {
  const tree = buildTree(data as Node[]);
  const subjects = tree[0]?.children ?? [];
  const papers = await fetchPyqPapersIndex();

  return (
    <ProgressProvider>
      <RoadmapContent
        subjects={subjects}
        allDescriptions={descriptions as Description[]}
        allResources={ALL_RESOURCES}
        allFaqs={faqs as FaqType[]}
        initialMode="pyq"
        initialPapers={papers}
        pyqCatAppendix={<PyqFormatHistory />}
      />
    </ProgressProvider>
  );
}
