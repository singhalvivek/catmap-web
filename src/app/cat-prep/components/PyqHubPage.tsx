// PyqHubPage — one exam's past-papers index, inside the roadmap shell with the Past papers tab open; CAT's on /cat-prep/pyq, XAT's on /cat-prep/xat-pyq
import type { PyqExam } from "../models/pyq";
import data from "../data.json";
import descriptions from "../description.json";
import faqs from "../faq.json";
import { buildTree } from "../lib/buildTree";
import { ALL_RESOURCES } from "../lib/allResources";
import type { Node } from "../models/node";
import type { Description } from "../models/description";
import type { Faq as FaqType } from "../models/faq";
import { fetchPyqPapersIndex } from "@/lib/pyqQueries";
import { ProgressProvider } from "../lib/ProgressContext";
import RoadmapContent from "./RoadmapContent";
import PyqFormatHistory from "./PyqFormatHistory";

export default async function PyqHubPage({ exam }: { exam: PyqExam }) {
  const tree = buildTree(data as Node[]);
  const subjects = tree[0]?.children ?? [];
  const papers = (await fetchPyqPapersIndex()).filter((p) => p.exam === exam);

  return (
    <ProgressProvider>
      <RoadmapContent
        subjects={subjects}
        allDescriptions={descriptions as Description[]}
        allResources={ALL_RESOURCES}
        allFaqs={faqs as FaqType[]}
        initialMode="pyq"
        initialPapers={papers}
        pyqExam={exam}
        pyqCatAppendix={exam === "CAT" ? <PyqFormatHistory /> : null}
      />
    </ProgressProvider>
  );
}
