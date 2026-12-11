// DetailsPanel — fixed side-panel orchestrator; composes NodeHeader, ProgressPicker, NodeDescription, ResourceList, FeedbackForm, ResourceViewer (read-only; suggestions go via WhatsApp/Telegram)
"use client";

import { useMemo, useRef, useState } from "react";
import { useDialog } from "../../lib/useDialog";
import { Node } from "../../models/node";
import { Description } from "../../models/description";
import { Resource } from "../../models/resource";
import { ProgressStatus } from "../../models/progress";
import { useProgressContext } from "../../lib/ProgressContext";
import { calculateNodeProgress } from "../../lib/progressCalculator";

import NodeHeader from "./NodeHeader";
import ProgressPicker from "./ProgressPicker";
import NodeDescription from "./NodeDescription";
import ResourceList from "./ResourceList";
import FeedbackForm from "./FeedbackForm";
import ResourceViewer from "./ResourceViewer";
import SignInModal from "../SignInModal";
import { trackEvent } from "@/app/components/analytics";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";

export default function DetailsPanel({
  selected,
  descriptions,
  resources,
  onClose,
}: {
  selected: Node;
  descriptions: Description[];
  resources: Resource[];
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

  async function handleStatusChange(newStatus: ProgressStatus) {
    setProgressError(null);
    setSavingProgress(true);
    const updated = await updateProgress(selected.id, newStatus);
    if (updated) {
      trackEvent("progress_status_changed", {
        subtopic_id: String(selected.id),
        subtopic_name: selected.title,
        new_status: newStatus,
      });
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
      <div className="fixed inset-0 z-[199] bg-black/40" onClick={onClose} aria-hidden />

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
        className={[
          "details-panel",
          "fixed z-[200] flex flex-col",
          // Mobile + Tablet: bottom sheet
          "bottom-0 left-0 right-0 h-[82vh] rounded-t-3xl",
          // Desktop: right panel from very top
          "lg:top-0 lg:right-0 lg:left-auto lg:bottom-0 lg:w-1/3 lg:h-auto lg:rounded-none",
        ].join(" ")}
        style={{ background: "var(--paper)" }}
      >
        {/* Drag handle — mobile + tablet only */}
        <div
          className="flex justify-center items-center flex-shrink-0 lg:hidden"
          style={{ paddingTop: 12, paddingBottom: 6, touchAction: "none", cursor: "grab" }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-hidden
        >
          <div style={{ width: 40, height: 4, background: "var(--ink-faint)" }} />
        </div>

        {viewingResource ? (
          <ResourceViewer
            resource={viewingResource}
            onBack={() => setViewingResource(null)}
          />
        ) : (
          <>
            <NodeHeader selected={selected} onClose={onClose} />

            <div className="flex-1 overflow-y-auto" style={{ padding: 20 }}>
              <ProgressPicker
                status={status}
                isLoggedIn={isLoggedIn}
                saving={savingProgress}
                error={progressError}
                onStatusChange={handleStatusChange}
                onNeedSignIn={() => setShowSignInModal(true)}
              />

              {isLocked ? (
                <div
                  style={{
                    border: "1.5px solid var(--rule)",
                    background: "var(--paper-sunk)",
                    padding: "20px 16px",
                    textAlign: "center",
                  }}
                >
                  <p className="font-semibold mb-1" style={{ fontSize: 14 }}>
                    Revision &amp; Sectional Test Locked
                  </p>
                  <p style={{ fontSize: 13, color: "var(--ink-soft)", marginBottom: 6 }}>
                    Complete 70% of subtopics to unlock.
                  </p>
                  <p className="font-medium" style={{ fontSize: 13, color: "var(--accent)" }}>
                    {percent}% complete
                  </p>
                </div>
              ) : (
                <>
                  <NodeDescription originalDesc={originalDesc} />
                  <ResourceList
                    originalResources={originalResources}
                    onOpen={(resource) => {
                      setViewingResource(resource);
                      trackEvent("resource_clicked", {
                        resource_type: resource.type,
                        resource_title: resource.title,
                        subtopic_id: String(selected.id),
                        subtopic_name: selected.title,
                      });
                    }}
                  />
                </>
              )}
            </div>
            <FeedbackForm topicTitle={selected.title} />
          </>
        )}
      </div>

      {showSignInModal && (
        <SignInModal
          message="Save your progress across all devices with Google Sign-In. It's free."
          triggerLocation={SIGN_IN_LOCATION.catPrepGate}
          onClose={() => setShowSignInModal(false)}
        />
      )}
    </>
  );
}
