// DetailsPanel — the lesson reader: a right drawer on desktop, a bottom sheet on phones, around one subtopic
"use client";

import { useMemo, useRef, useState } from "react";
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
import SignInDialog from "../signin/SignInDialog";
import { SIGN_IN_PROMPT } from "../signin/signInScreen";
import { trackEvent } from "@/app/components/analytics";
import { REVISION_NOTES_ANCHOR } from "@/constants/revision";
import { useRevisionNotes } from "../../lib/useRevisionNotes";
import { notesPreviewStats } from "../../lib/revisionPresentation";

export default function DetailsPanel({
  selected,
  descriptions,
  resources,
  initialNotes = null,
  onClose,
}: {
  selected: Node;
  descriptions: Description[];
  resources: Resource[];
  /** The notes of the subtopic the page was opened on; any other subtopic's are fetched. */
  initialNotes?: SubtopicRevisionView | null;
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
  const touchStartY = useRef(0);
  const touchDeltaY = useRef(0);
  // Escape, focus trap and focus restoration — the panel had none of the three.
  const dialogRef = useDialog(onClose);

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

  return (
    <>
      {/* Backdrop — click outside to close */}
      <div className="fixed inset-0 z-[199] nk-reader__scrim" onClick={onClose} aria-hidden />

      {/* Panel
          Mobile + Tablet (< lg) : bottom sheet, full width, 82vh, slide from bottom
          Desktop (lg+)          : right drawer, 1/3 width, top-0 to bottom, slide from right
      */}
      <div
        ref={(node) => {
          panelRef.current = node;
          dialogRef.current = node;
        }}
        role="dialog"
        aria-modal="true"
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
          <ResourceViewer
            resource={viewingResource}
            onBack={() => setViewingResource(null)}
          />
        ) : (
          <>
            <NodeHeader
              selected={selected}
              topicTitle={topic?.title ?? null}
              sectionId={sectionId}
              onClose={onClose}
            />

            <div className="nk-reader__body">
              <ProgressPicker
                status={status}
                isLoggedIn={isLoggedIn}
                saving={savingProgress}
                error={progressError}
                onStatusChange={handleStatusChange}
                onNeedSignIn={() => setShowSignInModal(true)}
              />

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
                  <ResourceList
                    originalResources={originalResources}
                    shortNotes={shortNotes}
                    onOpenShortNotes={openShortNotes}
                    onOpen={(resource) => {
                      // An article whose site refuses framing opened in a new tab; only record it.
                      if (resource.type !== "ARTICLE" || resource.embeddable !== false) {
                        setViewingResource(resource);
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
            </div>
            <FeedbackForm topicTitle={selected.title} />
          </>
        )}
      </div>

      {showSignInModal && (
        <SignInDialog prompt={SIGN_IN_PROMPT.topicMarking} onClose={() => setShowSignInModal(false)} />
      )}
    </>
  );
}
