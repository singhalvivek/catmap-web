// RoadmapContent — client-side roadmap UI; receives pre-built tree data from server page
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Node } from "../models/node";
import { Description } from "../models/description";
import { Resource } from "../models/resource";
import type { Faq as FaqType } from "../models/faq";
import { ProgressStatus } from "../models/progress";
import { SUBJECT_LINE, SUBJECT_META } from "../lib/subjectMeta";

import { nodeDocumentTitle, nodeHeading, toSlug } from "../lib/nodeMetadata";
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
import SyllabusOutline from "./SyllabusOutline";
import ReaderPageToc from "./details/ReaderPageToc";
import { useMinWidth, DESKTOP_MIN_WIDTH } from "../lib/useMinWidth";
import { SUBTOPIC_OPENED_FROM } from "@/constants/analyticsEvents";
import { READER_ANCHOR } from "@/constants/revision";
import { ROADMAP_FAQ_COUNT } from "@/constants/pageAnchors";

import { useProgressContext } from "../lib/ProgressContext";
import { useTopicExpandState } from "../lib/useTopicExpandState";
import { usePracticeMasterySummary } from "../lib/usePracticeMasterySummary";
import { usePyqSolvedSummary } from "../lib/usePyqSolvedSummary";
import { lineProgress, sortedChildren, topicAnchorId } from "../lib/lineProgress";
import type { PyqExam, PyqPaperSummary } from "../models/pyq";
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
  pyqAppendix = null,
  pyqExam = "CAT",
  pyqTopicPicker = null,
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
  /** Server-rendered content after the past papers' list: CAT's format history. */
  pyqAppendix?: ReactNode;
  /** Which exam's past papers the pyq surface lists: CAT and XAT have a page each. */
  pyqExam?: PyqExam;
  /** Server-rendered topic picker for the pyq surface, fed with the exam's counts. */
  pyqTopicPicker?: ReactNode;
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

  // Desktop shows the open subtopic as the page beside an outline (U010); below that it is a sheet.
  const isDesktop = useMinWidth(DESKTOP_MIN_WIDTH);
  const [outlineCollapsed, setOutlineCollapsed] = useState(false);
  // Escape on the sheet is useDialog's (DetailsPanel): it answers only when the sheet is the top dialog.

  // Landing on a topic URL: the map opens that topic, so bring it into view instead of the line's first topic.
  useEffect(() => {
    if (initialNode !== null || initialExpandedTopicId === null) return;
    requestAnimationFrame(() =>
      document.getElementById(topicAnchorId(initialExpandedTopicId))?.scrollIntoView({ block: "start" })
    );
  }, [initialNode, initialExpandedTopicId]);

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

  // The tab title the route was loaded with; other routes get their own page's title.
  const [landingTitle] = useState(() => (typeof document === "undefined" ? "" : document.title));
  const lastSelectedId = useRef<number | null | undefined>(undefined);
  const fromHistory = useRef(false);

  useEffect(() => {
    if (mode !== "learn") return;
    const url = routePath;
    const selectedId = selected?.id ?? null;
    const firstRun = lastSelectedId.current === undefined;
    const readerChanged = !firstRun && lastSelectedId.current !== selectedId;
    lastSelectedId.current = selectedId;
    document.title = onLandingPage || !routeNode ? landingTitle : (nodeDocumentTitle(routeNode.id) ?? landingTitle);
    // Back/Forward already moved the URL; the state was only catching up with it.
    if (fromHistory.current) {
      fromHistory.current = false;
      return;
    }
    if (readerChanged && url !== window.location.pathname) {
      // Opening or closing a subtopic is a step Back should undo, so it gets its own history entry.
      window.history.pushState(null, "", url);
      return;
    }
    // Keep the query while the path is unchanged: this runs on mount, and dropping it there erased ?utm_*
    // before analytics recorded the landing page. Once the reader opens a topic, the campaign tags go.
    // The #fragment stays too, so a link to one revision rule (#rule-…) still points there.
    const query = url === window.location.pathname ? window.location.search + window.location.hash : "";
    window.history.replaceState(null, "", url + query);
  }, [mode, routePath, selected, onLandingPage, routeNode, landingTitle]);

  // Back and Forward between the entries above: read the route from the URL and show it.
  useEffect(() => {
    if (mode !== "learn") return;
    const onPopState = () => {
      const [, , topicSlug, subtopicSlug] = window.location.pathname.split("/");
      const topic = topicSlug ? allTopics.find((t) => toSlug(t.title) === topicSlug) : undefined;
      const subtopic = topic && subtopicSlug ? topic.children?.find((st) => toSlug(st.title) === subtopicSlug) : undefined;
      fromHistory.current = true;
      setSelected(subtopic ?? null);
      setActiveTopicId(topic?.id ?? null);
      const subject = topic ? subjects.find((s) => s.id === topic.parent_id) : undefined;
      if (subject) setActiveSubjectId(subject.id);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [mode, allTopics, subjects]);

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

  // The syllabus in order_index order, as the map draws it, for the outline and the pager.
  const orderedSubjects = useMemo(
    () =>
      subjects.map((s) => ({
        ...s,
        children: sortedChildren(s).map((t) => ({ ...t, children: sortedChildren(t) })),
      })),
    [subjects]
  );
  // Every subtopic in that order, for the reader's place in its topic and its previous/next links.
  const subtopicOrder = useMemo(
    () => orderedSubjects.flatMap((s) => s.children.flatMap((t) => t.children)),
    [orderedSubjects]
  );
  const readerPlace = useMemo(() => {
    if (selected?.type !== "SUBTOPIC") return { position: null, prev: null, next: null };
    const siblings = orderedSubjects.flatMap((s) => s.children).find((t) => t.id === selected.parent_id)?.children ?? [];
    const inTopic = siblings.findIndex((n) => n.id === selected.id);
    const i = subtopicOrder.findIndex((n) => n.id === selected.id);
    return {
      position: inTopic >= 0 ? `subtopic ${inTopic + 1} of ${siblings.length}` : null,
      prev: i > 0 ? subtopicOrder[i - 1] : null,
      next: i >= 0 && i < subtopicOrder.length - 1 ? subtopicOrder[i + 1] : null,
    };
  }, [selected, orderedSubjects, subtopicOrder]);

  /** Opens a subtopic from the outline or the pager: the page swaps, so start it at the top. */
  const openFromPage = useCallback(
    (node: Node, from: string) => {
      handleSelectNode(node);
      trackEvent("subtopic_clicked", {
        subtopic_id: String(node.id),
        subtopic_name: node.title,
        topic_id: String(node.parent_id ?? ""),
        from,
      });
    },
    [handleSelectNode]
  );

  // On desktop a newly opened subtopic is a new page: start it at the top, wherever the map was
  // scrolled to, and move focus into it. Not on the first render, so a #rule- link on the landing
  // URL keeps its target.
  const scrolledFor = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    const id = selected?.id ?? null;
    // Only a change of subtopic counts: this also re-runs when the width check settles after mount.
    const changed = scrolledFor.current !== undefined && scrolledFor.current !== id;
    scrolledFor.current = id;
    if (!changed || id === null || !isDesktop) return;
    window.scrollTo({ top: 0 });
    document.getElementById(READER_ANCHOR)?.focus({ preventScroll: true });
  }, [selected, isDesktop]);

  /** Closes the reader and lands back on the map at the subtopic's topic, at every width. */
  const closeReader = useCallback(() => {
    const topicId = selected?.type === "SUBTOPIC" ? selected.parent_id : selected?.id ?? null;
    setSelected(null);
    if (topicId == null) return;
    requestAnimationFrame(() =>
      document.getElementById(topicAnchorId(topicId))?.scrollIntoView({ block: "start" })
    );
  }, [selected]);

  // A node open in Learn turns the desktop layout into outline + page (CSS keys on these attributes).
  const reading = isLearn && selected !== null;

  const faqSlice = allFaqs.slice(0, ROADMAP_FAQ_COUNT);

  return (
    <div
      className="min-h-screen flex flex-col nk-roadmap"
      style={{ background: "var(--paper)" }}
      data-reading={reading || undefined}
      data-outline={outlineCollapsed ? "collapsed" : undefined}
    >
      <Header />

      <RoadmapHero
        mode={mode}
        showNav={Boolean(meta && activeSubject)}
        learn={{ done: doneSubs, total: totalSubs }}
        practice={{ done: practiceMastery.done, total: practiceMastery.total }}
        pyq={{ solved: pyqSolved.solved, target: pyqSolved.target }}
        pyqExam={pyqExam}
        heading={heading}
        // While a node is open its title in the reader is the page's h1, at every width.
        headingAs={reading ? "p" : "h1"}
        updated={updated}
      />


      <div className="flex-1 nk-study">
        {/* Desktop only, while a subtopic is open: the syllabus as an outline beside the page. */}
        {reading && (
          <aside className="nk-outline">
            {/* Twenty-odd outline links sit before the page in tab order; this jumps them. */}
            <a href={`#${READER_ANCHOR}`} className="nk-skip">
              Skip to the subtopic
            </a>
            <SyllabusOutline
              subjects={orderedSubjects}
              selectedId={selected?.id ?? null}
              progress={progress}
              collapsed={outlineCollapsed}
              onToggleCollapsed={() => setOutlineCollapsed((c) => !c)}
              onSelect={(node) => openFromPage(node, SUBTOPIC_OPENED_FROM.outline)}
            />
          </aside>
        )}

      {/* Main content */}
      <div className="nk-surface">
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
            <PyqSurface
              exam={pyqExam}
              papers={pyqPapers}
              solvedByPaper={pyqSolved.byPaper}
              topicPicker={pyqTopicPicker}
              appendix={pyqAppendix}
            />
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
                          from: SUBTOPIC_OPENED_FROM.map,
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

        {/* FAQ: native <details> so the answers are in the HTML and no glyph sits in the heading text.
            The FAQs are CAT's, so a page that passes none (XAT's papers) has no block. */}
        {faqSlice.length > 0 && (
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
        )}
      </div>

        {/* The page column on desktop while reading: the reader, then the route's overview and links.
            Below desktop the reader is a fixed sheet, so only the overview and links take space here.
            Server-rendered by the route and passed through as slots — this component owns <Footer />,
            so anything a page renders as a sibling of <RoadmapContent> lands below it. */}
        <main className="nk-study__page">
          {selected && (
            <DetailsPanel
              selected={selected}
              descriptions={allDescriptions}
              resources={allResources}
              initialNotes={initialNotes}
              isDesktop={isDesktop}
              position={readerPlace.position}
              prev={readerPlace.prev}
              next={readerPlace.next}
              onNavigate={(node) => openFromPage(node, SUBTOPIC_OPENED_FROM.pager)}
              onClose={closeReader}
            />
          )}
          {isLearn && (onLandingPage ? overview : routeOverview && <CitationAnchor content={routeOverview} structuredData={false} />)}
          {onLandingPage && beforeFooter}
        </main>

        {/* Wide screens only: the page's own sections, beside it. */}
        {reading && <ReaderPageToc key={selected?.id} />}
      </div>

      <Footer />
    </div>
  );
}
