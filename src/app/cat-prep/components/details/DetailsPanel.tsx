// DetailsPanel — the lesson reader around one subtopic: the page itself on desktop (U010), a bottom sheet on phones
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDialog } from "../../lib/useDialog";
import { Node } from "../../models/node";
import { Description } from "../../models/description";
import { Resource } from "../../models/resource";
import type { SubtopicRevisionView } from "../../models/revision";
import { ProgressStatus } from "../../models/progress";
import { useProgressContext } from "../../lib/ProgressContext";
import { calculateNodeProgress } from "../../lib/progressCalculator";
import { findNodeById } from "../../lib/nodeMetadata";
import { SUBJECT_LINE } from "../../lib/subjectMeta";

import NodeHeader from "./NodeHeader";
import ProgressPicker from "./ProgressPicker";
import NodeDescription from "./NodeDescription";
import ResourceList from "./ResourceList";
import FeedbackForm from "./FeedbackForm";
import ResourceViewer from "./ResourceViewer";
import ReaderRevisionNotes from "../revision/ReaderRevisionNotes";
import ReaderStudyLinks from "./ReaderStudyLinks";
import ReaderPager from "./ReaderPager";
import { subtopicStudy } from "../../lib/subtopicStudy";
import SignInDialog from "../signin/SignInDialog";
import { SIGN_IN_PROMPT } from "../signin/signInScreen";
import { trackEvent } from "@/app/components/analytics";
import { READER_ANCHOR, REVISION_NOTES_ANCHOR } from "@/constants/revision";
import { useRevisionNotes } from "../../lib/useRevisionNotes";
import { notesPreviewStats } from "../../lib/revisionPresentation";

export default function DetailsPanel({
  selected,
  descriptions,
  resources,
  initialNotes = null,
  isDesktop,
  position = null,
  prev = null,
  next = null,
  onNavigate,
  onClose,
}: {
  selected: Node;
  descriptions: Description[];
  resources: Resource[];
  /** The notes of the subtopic the page was opened on; any other subtopic's are fetched. */
  initialNotes?: SubtopicRevisionView | null;
  /**
   * From useMinWidth: true lays the reader out as the page, false as a modal sheet, null (before
   * mount) as neither, so hydration matches the server and no focus trap fires on a desktop load.
   * The layout itself is CSS, keyed on the width, so the first paint is right either way.
   */
  isDesktop: boolean | null;
  /** Where the subtopic sits in its topic, e.g. "subtopic 2 of 8". */
  position?: string | null;
  /** The subtopics before and after this one in syllabus order. */
  prev?: Node | null;
  next?: Node | null;
  onNavigate: (node: Node) => void;
  onClose: () => void;
}) {
  const originalDesc = useMemo(
    () => descriptions.find((d) => d.parent_id === selected.id)?.text ?? "",
    [descriptions, selected.id]
  );
  const originalResources = useMemo(
    () =>
      resources
        .filter((r) => r.parent_id === selected.id)
        .sort((a, b) => a.order_index - b.order_index),
    [resources, selected.id]
  );

  const [savingProgress, setSavingProgress]   = useState(false);
  const [progressError, setProgressError]     = useState<string | null>(null);
  const [viewingResource, setViewingResource] = useState<Resource | null>(null);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const [prevSelectedId, setPrevSelectedId]   = useState(selected.id);

  if (prevSelectedId !== selected.id) {
    setPrevSelectedId(selected.id);
    setProgressError(null);
    setViewingResource(null);
    setShowSignInModal(false);
  }

  // The notes also feed the "short notes" lesson's preview; the fetch is shared with the notes section.
  const isSubtopic = selected.type === "SUBTOPIC";
  const pageNotes = initialNotes?.subtopicId === selected.id ? initialNotes : undefined;
  const notesState = useRevisionNotes(isSubtopic ? selected.id : null, pageNotes);
  const shortNotes =
    !isSubtopic || notesState.status === "none"
      ? null
      : {
          title: selected.title,
          stats: notesState.status === "ready" ? notesPreviewStats(notesState.notes) : null,
        };

  const { progress, updateProgress, isLoggedIn } = useProgressContext();
  const status = progress[selected.id] ?? ProgressStatus.NOT_STARTED;

  // Touch tracking for swipe-to-close (mobile + tablet bottom sheet)
  const panelRef    = useRef<HTMLDivElement>(null);
  const bodyRef     = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);
  const touchDeltaY = useRef(0);
  // Escape, focus trap and focus restoration on the sheet; none of them where the reader is the page.
  const isModal = isDesktop === false;
  const dialogRef = useDialog(onClose, isModal);

  // The sheet scrolls inside itself: a subtopic opened from the pager starts at its top, not where the last one was left.
  const shownId = useRef(selected.id);
  useEffect(() => {
    if (shownId.current === selected.id) return;
    shownId.current = selected.id;
    bodyRef.current?.scrollTo({ top: 0 });
  }, [selected.id]);

  const { percent } = useMemo(
    () => calculateNodeProgress(selected, progress),
    [selected, progress]
  );
  const isLocked = selected.type === "TOPIC" && percent < 70;

  // A subtopic sits under a topic, which sits under its section; a topic sits under it directly.
  const topic =
    selected.type === "SUBTOPIC" && selected.parent_id != null
      ? findNodeById(selected.parent_id) ?? null
      : null;
  const sectionId = (topic ?? selected).parent_id;
  const study = useMemo(() => subtopicStudy(selected, topic), [selected, topic]);

  // The "short notes" lesson is the notes section further down the reader: scroll to it.
  function openShortNotes() {
    const section = document.getElementById(REVISION_NOTES_ANCHOR);
    if (!section) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    trackEvent("resource_clicked", {
      resource_type: "SHORT_NOTES",
      resource_title: `${selected.title}: short notes`,
      subtopic_id: String(selected.id),
      subtopic_name: selected.title,
    });
  }

  // A lesson replaces the reader's content; Back from it returns to the same place in the list.
  const returnScroll = useRef<number | null>(null);
  function openResource(resource: Resource) {
    returnScroll.current = isDesktop ? window.scrollY : (bodyRef.current?.scrollTop ?? 0);
    setViewingResource(resource);
    // On the page (desktop) the viewer starts at the reader's top, not wherever the lesson row was.
    if (isDesktop) {
      requestAnimationFrame(() => document.getElementById(READER_ANCHOR)?.scrollIntoView({ block: "start" }));
    }
  }
  function closeResource() {
    setViewingResource(null);
    const y = returnScroll.current;
    returnScroll.current = null;
    if (y === null) return;
    // Two frames: the reader's content is back in the DOM before the scroll is restored.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (isDesktop) window.scrollTo({ top: y });
        else bodyRef.current?.scrollTo({ top: y });
      })
    );
  }

  async function handleStatusChange(newStatus: ProgressStatus) {
    setProgressError(null);
    setSavingProgress(true);
    const saved = await updateProgress(selected.id, newStatus);
    if (saved === "saved") {
      trackEvent("progress_status_changed", {
        subtopic_id: String(selected.id),
        subtopic_name: selected.title,
        new_status: newStatus,
      });
    } else if (saved === "sign_in") {
      setShowSignInModal(true);
    } else {
      setProgressError("Could not save. Please try again.");
    }
    setSavingProgress(false);
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartY.current = e.touches[0].clientY;
    touchDeltaY.current = 0;
  }

  function handleTouchMove(e: React.TouchEvent) {
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0 && panelRef.current) {
      touchDeltaY.current = delta;
      panelRef.current.style.transform = `translateY(${delta}px)`;
      panelRef.current.style.transition = "none";
    }
  }

  function handleTouchEnd() {
    if (!panelRef.current) return;
    if (touchDeltaY.current > 100) {
      onClose();
    } else {
      panelRef.current.style.transform = "";
      panelRef.current.style.transition = "";
      touchDeltaY.current = 0;
    }
  }

  const progressPicker = (
    <ProgressPicker
      status={status}
      isLoggedIn={isLoggedIn}
      saving={savingProgress}
      error={progressError}
      onStatusChange={handleStatusChange}
      onNeedSignIn={() => setShowSignInModal(true)}
    />
  );

  return (
    <>
      {/* Backdrop — click outside to close. Hidden by CSS where the reader is the page. */}
      {isDesktop !== true && <div className="fixed inset-0 z-[199] nk-reader__scrim" onClick={onClose} aria-hidden />}

      {/* Panel
          Mobile + Tablet (< lg) : bottom sheet, full width, 82vh, slide from bottom
          Desktop (lg+)          : right drawer, 1/3 width, top-0 to bottom, slide from right
      */}
      <div
        ref={(node) => {
          panelRef.current = node;
          dialogRef.current = node;
        }}
        id={READER_ANCHOR}
        role={isModal ? "dialog" : undefined}
        aria-modal={isModal ? true : undefined}
        aria-label={selected ? `${selected.title} details` : "Subtopic details"}
        tabIndex={-1}
        className="details-panel nk-reader fixed z-[200] flex flex-col"
        data-line={sectionId != null ? SUBJECT_LINE[sectionId] : undefined}
      >
        {/* Drag handle — mobile + tablet only */}
        <div
          className="nk-reader__handle"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-hidden
        >
          <span />
        </div>

        {viewingResource ? (
          <ResourceViewer resource={viewingResource} onBack={closeResource} />
        ) : (
          <>
            <NodeHeader
              selected={selected}
              topicTitle={topic?.title ?? null}
              sectionId={sectionId}
              position={position}
              onClose={onClose}
            />

            <div className="nk-reader__body" ref={bodyRef}>
              {isLocked ? (
                <div className="nk-reader__locked">
                  <p className="nk-reader__locked-title">Revision and sectional test locked</p>
                  <p className="nk-reader__prose">
                    Mark 70% of this topic&apos;s subtopics done to open it.{" "}
                    <span className="nk-reader__count">{percent}% done</span>
                  </p>
                </div>
              ) : (
                <>
                  <NodeDescription originalDesc={originalDesc} />
                  <ReaderStudyLinks
                    study={study}
                    subtopicId={selected.id}
                    onOpenShortNotes={shortNotes ? openShortNotes : null}
                  />
                  {/* After what the subtopic is and where to start: progress is the reader's own note on it. */}
                  {progressPicker}
                  <ResourceList
                    originalResources={originalResources}
                    shortNotes={shortNotes}
                    onOpenShortNotes={openShortNotes}
                    onOpen={(resource) => {
                      // An article whose site refuses framing opened in a new tab; only record it.
                      if (resource.type !== "ARTICLE" || resource.embeddable !== false) {
                        openResource(resource);
                      }
                      trackEvent("resource_clicked", {
                        resource_type: resource.type,
                        resource_title: resource.title,
                        subtopic_id: String(selected.id),
                        subtopic_name: selected.title,
                      });
                    }}
                  />
                  {isSubtopic && (
                    <ReaderRevisionNotes
                      key={selected.id}
                      subtopicId={selected.id}
                      subtopicTitle={selected.title}
                      topicTitle={topic?.title ?? ""}
                      initial={pageNotes}
                    />
                  )}
                </>
              )}
              {isLocked && progressPicker}
              <ReaderPager prev={prev} next={next} onNavigate={onNavigate} />
              {/* Inside the scrolling body, not pinned under it: pinned, it took a sixth of a phone's sheet. */}
              <FeedbackForm topicTitle={selected.title} />
            </div>
          </>
        )}
      </div>

      {showSignInModal && (
        <SignInDialog prompt={SIGN_IN_PROMPT.topicMarking} onClose={() => setShowSignInModal(false)} />
      )}
    </>
  );
}
