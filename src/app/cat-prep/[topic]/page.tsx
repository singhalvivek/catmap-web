// page — /cat-prep/[topic]: one syllabus topic, prerendered per topic slug
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import data from "../data.json";
import descriptions from "../description.json";
import faqs from "../faq.json";
import { buildTree } from "../lib/buildTree";
import { ALL_RESOURCES } from "../lib/allResources";
import { findTopicBySlug, buildNodePageMeta, toSlug } from "../lib/nodeMetadata";
import { Node } from "../models/node";
import { Description } from "../models/description";
import type { Faq as FaqType } from "../models/faq";
import { ProgressProvider } from "../lib/ProgressContext";
import RoadmapContent from "../components/RoadmapContent";
import NodeContent from "../components/NodeContent";
import { JsonLd } from "@/app/components/JsonLd";
import CitationAnchor from "@/app/components/CitationAnchor";
import { buildTopicAnchor } from "@/lib/citationAnchor";
import { buildBreadcrumbSchema, buildLearningResourceSchema, catPrepCrumbs } from "@/lib/structuredData";
import { ENV } from "@/config/env";
import { CONTENT_DATES } from "@/constants/contentDates";

type Props = { params: Promise<{ topic: string }> };

export function generateStaticParams() {
  return (data as Node[])
    .filter((n) => n.type === "TOPIC")
    .map((n) => ({ topic: toSlug(n.title) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  const node = findTopicBySlug(topic);
  if (!node) return { title: "CAT Prep" };
  const meta = buildNodePageMeta(node.id);
  if (!meta) return { title: "CAT Prep" };
  const canonical = `${ENV.SITE_URL}/cat-prep/${toSlug(node.title)}`;
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical },
    openGraph: { title: meta.title, description: meta.description },
    twitter: { title: meta.title, description: meta.description },
  };
}

export default async function TopicPage({ params }: Props) {
  const { topic } = await params;
  const node = findTopicBySlug(topic);
  if (!node) notFound();

  const tree = buildTree(data as Node[]);
  const subjects = tree[0]?.children ?? [];

  const meta = buildNodePageMeta(node.id);
  const canonical = `${ENV.SITE_URL}/cat-prep/${toSlug(node.title)}`;

  const jsonLd = [
    buildBreadcrumbSchema(ENV.SITE_URL, [
      ...catPrepCrumbs(ENV.SITE_URL),
      { name: node.title, url: canonical },
    ]),
    ...(meta
      ? [
          buildLearningResourceSchema({
            siteUrl: ENV.SITE_URL,
            name: meta.title,
            description: meta.description,
            url: canonical,
            dates: CONTENT_DATES.roadmap,
            teaches: node.title,
          }),
        ]
      : []),
  ];

  // A topic page opens no DetailsPanel — nothing here passes initialNode — so this is the
  // only place the topic's own description and resources reach the HTML, and the subtopic
  // links double as the internal linking these pages have always lacked.
  const allNodes = data as Node[];
  const children = allNodes.filter((n) => n.type === "SUBTOPIC" && n.parent_id === node.id);

  return (
    <>
      <JsonLd data={jsonLd} />
      <ProgressProvider>
        <RoadmapContent
          subjects={subjects}
          allDescriptions={descriptions as Description[]}
          allResources={ALL_RESOURCES}
          allFaqs={faqs as FaqType[]}
          updated={CONTENT_DATES.roadmap}
          initialExpandedTopicId={node.id}
          overview={<CitationAnchor content={buildTopicAnchor(node)} />}
          beforeFooter={
            <NodeContent
              node={node}
              showDetails
              description={(descriptions as Description[]).find((d) => d.parent_id === node.id)?.text}
              resources={ALL_RESOURCES.filter((r) => r.parent_id === node.id)}
              related={children}
              relatedTopicSlug={toSlug(node.title)}
              relatedHeading={`${node.title} topics`}
            />
          }
        />
      </ProgressProvider>
    </>
  );
}
