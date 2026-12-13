// RoadmapContent — client-side roadmap UI; receives pre-built tree data from server page
"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Node } from "../models/node";
import { Description } from "../models/description";
import { Resource } from "../models/resource";
import type { Faq as FaqType } from "../models/faq";
import { ProgressStatus } from "../models/progress";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";

import { toSlug } from "../lib/nodeMetadata";
import Header from "./Header";
import Footer from "./Footer";
import { trackEvent } from "@/app/components/analytics";
import { auth } from "@/lib/firebase";
import ErrorBoundary from "./ErrorBoundary";
import TopicRow from "./TopicRow";
import LineSelector from "./LineSelector";
import StripMap from "./StripMap";
import DailyDoseSection from "./DailyDoseSection";
import PracticeSurface from "./PracticeSurface";
import PyqSurface from "./PyqSurface";
import ContinueLearning from "./ContinueLearning";
import DetailsPanel from "./details/DetailsPanel";

import { useProgressContext } from "../lib/ProgressContext";
import { useTopicExpandState } from "../lib/useTopicExpandState";
import { usePracticeMasterySummary } from "../lib/usePracticeMasterySummary";
import { usePyqSolvedSummary } from "../lib/usePyqSolvedSummary";
import { lineProgress, topicAnchorId } from "../lib/lineProgress";
import type { PyqPaperSummary } from "../models/pyq";
import type { Mode } from "../models/mode";
import RoadmapHero from "./RoadmapHero";

export type { Mode };

// Module scope, not a ref: every roadmap route mounts its own RoadmapContent, so a ref
// sent "landed" again on each client navigation. This sends it once per page load.
let catPrepLandedSent = false;

export default function RoadmapContent({
  subjects,
  allDescriptions,
  allResources,
  allFaqs,
  initialNode = null,
  initialExpandedTopicId = null,
  initialMode = "learn",
  initialPapers = null,
  beforeFooter = null,
  aboveSurface = null,
}: {
  subjects: Node[];
  allDescriptions: Description[];
  allResources: Resource[];
  allFaqs: FaqType[];
  initialNode?: Node | null;
  initialExpandedTopicId?: number | null;
  initialMode?: Mode;
  initialPapers?: PyqPaperSummary[] | null;
  /** Server-rendered page content placed just above the footer. */
  beforeFooter?: ReactNode;
  /** Server-rendered block placed between the hero and the roadmap. */
  aboveSurface?: ReactNode;
}) {
  const allTopics = useMemo(() => subjects.flatMap((s) => s.children ?? []), [subjects]);

  const [activeSubjectId, setActiveSubjectId] = useState<number>(() => {
    const anchorId = initialExpandedTopicId ?? initialNode?.id;
    if (anchorId != null) {
      const subject = subjects.find((s) =>
        s.children?.some(
          (t) => t.id === anchorId || t.children?.some((st) => st.id === anchorId)
        )
      );
      if (subject) return subject.id;
    }
    return subjects[0]?.id ?? 2;
  });
  const [selected, setSelected] = useState<Node | null>(initialNode);
  // tracks the "URL-active" topic for replaceState when no subtopic panel is open
  const [activeTopicId, setActiveTopicId] = useState<number | null>(initialExpandedTopicId);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  // Never setState-d: this is a per-route constant, not state.
  const mode = initialMode;
  /** Learn has its own line selector, strip map and route; the other modes render a surface. */
  const isLearn = mode === "learn";
  /*
   * Papers are server-rendered. There used to be a client fetch of /api/pyq/papers behind a
   * ref guard, but the only route that renders this mode awaits the papers and passes them,
   * so the guard was always true and the fetch never ran. The "Loading papers" branch and
   * its catch were unreachable with it.
   */
  const pyqPapers = initialPapers ?? [];

  const { progress } = useProgressContext();
  const { isOpen, toggle } = useTopicExpandState(subjects, initialExpandedTopicId);
  const practiceMastery = usePracticeMasterySummary();
  const pyqSolved = usePyqSolvedSummary(mode === "pyq");

  const handleSelectNode = useCallback(
    (node: Node) => {
      setSelected(node);
      if (node.type === "SUBTOPIC" && node.parent_id != null) {
        setActiveTopicId(node.parent_id);
      } else if (node.type === "TOPIC") {
        setActiveTopicId(node.id);
      }
    },
    []
  );
  const selectSubject = useCallback((subject: Node) => {
    setActiveSubjectId(subject.id);
    setSelected(null);
    setActiveTopicId(null);
    trackEvent("subject_tab_changed", { subject: SUBJECT_META[subject.id]?.abbr ?? "" });
  }, []);

  /** Opens or closes a topic on the route, from its own row. */
  const toggleTopic = useCallback(
    (topic: Node) => {
      const willOpen = !isOpen(topic.id);
      if (willOpen) {
        trackEvent("topic_expanded", { topic_id: String(topic.id), topic_name: topic.title });
      }
      toggle(topic.id);
      if (willOpen) {
        setActiveTopicId(topic.id);
      } else if (activeTopicId === topic.id) {
        setActiveTopicId(null);
      }
      setSelected(null);
    },
    [isOpen, toggle, activeTopicId]
  );

  /** A station on the strip map: open that topic if it is closed, then bring it into view. */
  const goToTopic = useCallback(
    (topic: Node) => {
      if (!isOpen(topic.id)) toggleTopic(topic);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => {
        const row = document.getElementById(topicAnchorId(topic.id));
        row?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        // Keyboard and screen-reader users follow the jump instead of staying on the strip map.
        row?.querySelector<HTMLElement>(".nk-topic__head")?.focus({ preventScroll: true });
      });
    },
    [isOpen, toggleTopic]
  );

  useEffect(() => {
    if (catPrepLandedSent) return;
    catPrepLandedSent = true;
    // At mount Firebase has not restored a saved sign-in yet, so reading the user then
    // reported almost every signed-in visitor as signed out.
    void auth.authStateReady().then(() => {
      trackEvent("cat_prep_landed", { auth_state: auth.currentUser ? "signed_in" : "signed_out" });
    });
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (mode !== "learn") return;
    let url = "/cat-prep";
    if (selected?.type === "SUBTOPIC" && selected.parent_id != null) {
      const parent = allTopics.find((t) => t.id === selected.parent_id);
      if (parent) url = `/cat-prep/${toSlug(parent.title)}/${toSlug(selected.title)}`;
    } else if (selected?.type === "TOPIC") {
      url = `/cat-prep/${toSlug(selected.title)}`;
    } else if (activeTopicId != null) {
      const topic = allTopics.find((t) => t.id === activeTopicId);
      if (topic) url = `/cat-prep/${toSlug(topic.title)}`;
    }
    // Keep the query while the path is unchanged: this runs on mount, and dropping it there erased ?utm_*
    // before analytics recorded the landing page. Once the reader opens a topic, the campaign tags go.
    const query = url === window.location.pathname ? window.location.search : "";
    window.history.replaceState(null, "", url + query);
  }, [mode, selected, activeTopicId, allTopics]);

  const activeSubject = subjects.find((s) => s.id === activeSubjectId);
  const meta = SUBJECT_META[activeSubjectId];

  const { totalSubs, doneSubs } = useMemo(() => {
    const allSubs = subjects.flatMap((s) => (s.children ?? []).flatMap((t) => t.children ?? []));
    const done = allSubs.filter(
      (s) => (progress[s.id] ?? ProgressStatus.NOT_STARTED) === ProgressStatus.COMPLETED
    ).length;
    return { totalSubs: allSubs.length, doneSubs: done };
  }, [subjects, progress]);

  // Each section as a line: its stations, read counts and next unread stop. Learn only.
  const lines = useMemo(
    () => (isLearn ? subjects.map((subject) => lineProgress(subject, progress)) : []),
    [isLearn, subjects, progress]
  );
  const activeLine = lines[subjects.findIndex((s) => s.id === activeSubjectId)];

  const lessonCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const r of allResources) {
      counts[r.parent_id] = (counts[r.parent_id] ?? 0) + (r.items?.length ?? 1);
    }
    return counts;
  }, [allResources]);

  const faqSlice = allFaqs.slice(0, 3);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "var(--paper)" }}
    >
      <Header />

      <RoadmapHero
        mode={mode}
        showNav={Boolean(meta && activeSubject)}
        learn={{ done: doneSubs, total: totalSubs }}
        practice={{ done: practiceMastery.done, total: practiceMastery.total }}
        pyq={{ solved: pyqSolved.solved, target: pyqSolved.target }}
      />

      {isLearn && aboveSurface}

      {/* Main content */}
      <div className="flex-1 nk-surface">
        {/* Continue Learning strip */}
        {mode === "learn" && (
          <ContinueLearning subjects={subjects} progress={progress} onSelectNode={handleSelectNode} />
        )}

        {isLearn && (
          <LineSelector
            subjects={subjects}
            lines={lines}
            activeId={activeSubjectId}
            onSelect={selectSubject}
          />
        )}

        {isLearn && activeLine && (
          <StripMap
            subjectId={activeSubjectId}
            line={activeLine}
            lessonCounts={lessonCounts}
            onStation={goToTopic}
            onNext={handleSelectNode}
          />
        )}

        {/* Main content area — switches on mode */}
        <ErrorBoundary>
          {mode === "daily-dose" ? (
            <DailyDoseSection />
          ) : mode === "pyq" ? (
            <PyqSurface papers={pyqPapers} solvedByPaper={pyqSolved.byPaper} />
          ) : mode === "learn" ? (
            activeLine && (
              <div
                className="nk-route"
                data-line={SUBJECT_LINE[activeSubjectId]}
                key={activeSubjectId}
              >
                {activeLine.stations.map((station, si) => {
                  const reachedIndex = activeLine.next?.station ?? activeLine.stations.length;
                  return (
                    <TopicRow
                      key={station.topic.id}
                      station={station}
                      reached={si <= reachedIndex}
                      travelled={si < reachedIndex}
                      isNext={si === activeLine.next?.station}
                      lessonCounts={lessonCounts}
                      isOpen={isOpen(station.topic.id)}
                      onToggle={() => toggleTopic(station.topic)}
                      onSelectNode={(node) => {
                        handleSelectNode(node);
                        trackEvent("subtopic_clicked", {
                          subtopic_id: String(node.id),
                          subtopic_name: node.title,
                          topic_id: String(station.topic.id),
                          subject: meta?.abbr ?? "",
                        });
                      }}
                      selectedId={selected?.id ?? null}
                      progress={progress}
                    />
                  );
                })}
              </div>
            )
          ) : (
            <PracticeSurface
              subjects={subjects}
              activeSubjectId={activeSubjectId}
              onSelectSubject={selectSubject}
              mastery={practiceMastery}
            />
          )}
        </ErrorBoundary>

        {/* Community feedback */}
        <div className="ed-invert roadmap-feedback">
          <div>
            <p className="display roadmap-feedback__title">Got feedback or found an issue?</p>
            <p className="roadmap-feedback__sub">
              Share what&apos;s working, what&apos;s broken, or what you wish existed.
            </p>
          </div>
          <a
            href="https://t.me/studynaksha"
            target="_blank"
            rel="noopener noreferrer"
            className="ed-btn roadmap-feedback__cta"
          >
            Join on Telegram →
          </a>
        </div>

        {/* FAQ */}
        <div className="roadmap-faq">
          <h3 className="display" style={{ fontSize: 24, color: "var(--ink)", margin: "0 0 20px" }}>
            Questions about CAT preparation
          </h3>
          <div>
            {faqSlice.map((faq, i) => {
              const isOpen = openFaq === i;
              return (
                <div key={faq.id} className="ed-row">
                  <h4 style={{ margin: 0 }}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      aria-expanded={isOpen}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "baseline",
                        justifyContent: "space-between",
                        gap: 14,
                        padding: "16px 4px",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        textAlign: "left",
                        fontSize: 16,
                        fontWeight: 500,
                        color: "var(--ink)",
                      }}
                    >
                      <span>{faq.question}</span>
                      <span
                        aria-hidden="true"
                        style={{
                          flexShrink: 0,
                          fontSize: 19,
                          lineHeight: 1,
                          fontWeight: 400,
                          color: "var(--ink-faint)",
                        }}
                      >
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                  </h4>
                  {/* Grid collapse: the old max-height 200px cap clipped longer answers. */}
                  <div className="ed-collapse" data-open={isOpen}>
                    <div>
                      <p
                        style={{
                          padding: "0 4px 18px",
                          fontSize: 15,
                          color: "var(--ink-soft)",
                          lineHeight: 1.7,
                          margin: 0,
                          maxWidth: "68ch",
                        }}
                      >
                        {faq.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Page-specific content, above the footer. Server-rendered by the route and passed
          through as a slot — this component owns <Footer />, so anything a page renders
          as a sibling of <RoadmapContent> lands below it. */}
      {beforeFooter}

      <Footer />

      {/* Details panel */}
      {selected && (
        <DetailsPanel
          selected={selected}
          descriptions={allDescriptions}
          resources={allResources}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
