// RoadmapContent — client-side roadmap UI; receives pre-built tree data from server page
"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Node } from "../models/node";
import { Description } from "../models/description";
import { Resource } from "../models/resource";
import type { Faq as FaqType } from "../models/faq";
import { ProgressStatus } from "../models/progress";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";

import { nodeHeading, toSlug } from "../lib/nodeMetadata";
import type { ContentDates } from "@/constants/contentDates";
import Header from "./Header";
import Footer from "./Footer";
import { trackEvent } from "@/app/components/analytics";
import { TELEGRAM_URL } from "@/constants/social";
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
import type { SubtopicRevisionView } from "../models/revision";
import type { Mode } from "../models/mode";
import RoadmapHero from "./RoadmapHero";
import CitationAnchor from "@/app/components/CitationAnchor";
import { buildSubtopicAnchor, buildTopicAnchor } from "@/lib/citationAnchor";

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
  overview = null,
  initialNotes = null,
  updated = null,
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
  /** Server-rendered overview and FAQ of the landing page, placed below the roadmap. */
  overview?: ReactNode;
  /** initialNode's revision notes, so the reader server-renders them; other subtopics fetch theirs. */
  initialNotes?: SubtopicRevisionView | null;
  /** The page group's content dates, for the hero's "Updated" line. */
  updated?: ContentDates | null;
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

  // The path the map shows for what is open: the subtopic in the reader, else the active topic.
  const route = useMemo((): { path: string; topic: Node | null; subtopic: Node | null } => {
    if (selected?.type === "SUBTOPIC" && selected.parent_id != null) {
      const parent = allTopics.find((t) => t.id === selected.parent_id);
      if (parent) {
        return { path: `/cat-prep/${toSlug(parent.title)}/${toSlug(selected.title)}`, topic: parent, subtopic: selected };
      }
    } else if (selected?.type === "TOPIC") {
      return { path: `/cat-prep/${toSlug(selected.title)}`, topic: selected, subtopic: null };
    } else if (activeTopicId != null) {
      const topic = allTopics.find((t) => t.id === activeTopicId);
      if (topic) return { path: `/cat-prep/${toSlug(topic.title)}`, topic, subtopic: null };
    }
    return { path: "/cat-prep", topic: null, subtopic: null };
  }, [selected, activeTopicId, allTopics]);
  const routePath = route.path;
  // The h1 follows the route like the URL does. Prerender starts from initialNode and
  // initialExpandedTopicId, so the server HTML already carries the landing page's own heading.
  const routeNode = route.subtopic ?? route.topic;
  const heading = isLearn && routeNode ? nodeHeading(routeNode) : null;
  // overview and beforeFooter are server-rendered for the page landed on, and browsing the map
  // only rewrites the URL. Off that path the overview is rebuilt for what the map shows (without
  // its JSON-LD, which belongs to the landing URL) and the landing page's links are hidden.
  const [landingPath] = useState(routePath);
  const onLandingPage = routePath === landingPath;
  const routeOverview = useMemo(() => {
    if (onLandingPage || overview === null || route.topic === null) return null;
    return route.subtopic ? buildSubtopicAnchor(route.subtopic, route.topic) : buildTopicAnchor(route.topic);
  }, [onLandingPage, overview, route]);

  useEffect(() => {
    if (mode !== "learn") return;
    const url = routePath;
    // Keep the query while the path is unchanged: this runs on mount, and dropping it there erased ?utm_*
    // before analytics recorded the landing page. Once the reader opens a topic, the campaign tags go.
    // The #fragment stays too, so a link to one revision rule (#rule-…) still points there.
    const query = url === window.location.pathname ? window.location.search + window.location.hash : "";
    window.history.replaceState(null, "", url + query);
  }, [mode, routePath]);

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
        heading={heading}
        updated={updated}
      />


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
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ed-btn roadmap-feedback__cta"
          >
            Join on Telegram →
          </a>
        </div>

        {/* FAQ: native <details> so the answers are in the HTML and no glyph sits in the heading text. */}
        <section className="roadmap-faq" aria-labelledby="roadmap-faq-title">
          <h2 id="roadmap-faq-title" className="display" style={{ fontSize: 24, color: "var(--ink)", margin: "0 0 20px" }}>
            Questions about CAT preparation
          </h2>
          <div>
            {faqSlice.map((faq) => (
              <details key={faq.id} className="guide-faq">
                <summary className="guide-faq__q">
                  <span>{faq.question}</span>
                  <span className="guide-faq__mark" aria-hidden="true" />
                </summary>
                <p className="guide-faq__a">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>

      {/* Page-specific content, above the footer. Server-rendered by the route and passed
          through as a slot — this component owns <Footer />, so anything a page renders
          as a sibling of <RoadmapContent> lands below it. */}
      {isLearn && (onLandingPage ? overview : routeOverview && <CitationAnchor content={routeOverview} structuredData={false} />)}
      {onLandingPage && beforeFooter}

      <Footer />

      {/* Details panel */}
      {selected && (
        <DetailsPanel
          selected={selected}
          descriptions={allDescriptions}
          resources={allResources}
          initialNotes={initialNotes}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
