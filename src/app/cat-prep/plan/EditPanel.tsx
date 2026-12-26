// EditPanel — a dialog over the plan for changing the target or the way to prepare, so the plan stays in place behind it
"use client";

import { useId, type ReactNode } from "react";
import { useDialog } from "@/app/cat-prep/lib/useDialog";

export default function EditPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const titleId = useId();
  const dialogRef = useDialog(onClose);
  return (
    <>
      <div className="fixed inset-0 z-[201] bg-black/50" onClick={onClose} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed z-[202] top-1/2 left-1/2 sign-in-modal pform-modal pl-panel"
      >
        <p id={titleId} className="display sign-in-modal__title">{title}</p>
        {children}
      </div>
    </>
  );
}
