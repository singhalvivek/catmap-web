// page — /cat-prep/xat-pyq: the XAT past-papers index; the papers themselves live under /cat-prep/pyq
import type { Metadata } from "next";
import { ENV } from "@/config/env";
import { XAT_EARLIEST_YEAR, XAT_LATEST_YEAR } from "@/constants/pyqPapers";
import { XAT_PYQ_INDEX } from "@/constants/routes";
import PyqHubPage from "../components/PyqHubPage";

const title = `XAT Previous Year Question Papers with Solutions ${XAT_EARLIEST_YEAR}–${XAT_LATEST_YEAR}`;
const description = `Free XAT previous year question papers from ${XAT_EARLIEST_YEAR} to ${XAT_LATEST_YEAR}, with the answer and a worked explanation for every question. Practise question by question or take a paper as a timed mock on XAT's own clock and marking. Covers Verbal & Logical Ability, Decision Making and Quant & DI.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${ENV.SITE_URL}${XAT_PYQ_INDEX}` },
  openGraph: { title, description },
  twitter: { title, description },
};

export default function XatPyqIndexPage() {
  return <PyqHubPage exam="XAT" />;
}
