// page — /cat-prep/daily-dose: the Daily Dose hub
import type { Metadata } from "next";
import data from "../data.json";
import descriptions from "../description.json";
import faqs from "../faq.json";

import { buildTree } from "../lib/buildTree";
import { ALL_RESOURCES } from "../lib/allResources";
import { Node } from "../models/node";
import { Description } from "../models/description";
import type { Faq as FaqType } from "../models/faq";

import { ProgressProvider } from "../lib/ProgressContext";
import RoadmapContent from "../components/RoadmapContent";
import { ENV } from "@/config/env";
import { DAILY_DOSE_PATH } from "@/constants/routes";

const TITLE = "Daily Dose — Daily Challenge";
const DESCRIPTION =
  "Your daily CAT habit: a short timed Daily Challenge to keep problem-solving and pacing warm. Build a streak and stay exam-warm.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${ENV.SITE_URL}${DAILY_DOSE_PATH}` },
  openGraph: { title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default function DailyDosePage() {
  const tree = buildTree(data as Node[]);
  const subjects = tree[0]?.children ?? [];

  return (
    <ProgressProvider>
      <RoadmapContent
        subjects={subjects}
        allDescriptions={descriptions as Description[]}
        allResources={ALL_RESOURCES}
        allFaqs={faqs as FaqType[]}
        initialMode="daily-dose"
      />
    </ProgressProvider>
  );
}
