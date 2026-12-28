// SignInDialog — the split sign-in over the page, opened by a Sign in button: one sign-in, closed on success or when the open-in-browser prompt takes over (P018)
"use client";

import { useId } from "react";
import { createPortal } from "react-dom";
import { SIGN_IN_SURFACE } from "@/constants/analyticsEvents";
import { useDialog } from "../../lib/useDialog";
import { useSignInAction } from "../../lib/useSignInAction";
import SignInSplit from "./SignInSplit";
import { DIALOG_STEP, dialogStepAfter, type SignInPrompt } from "./signInScreen";

export default function SignInDialog({
  prompt,
  onClose,
  onSuccess,
}: {
  prompt: SignInPrompt;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const { error, signing, signIn } = useSignInAction(prompt.location);
  const titleId = useId();
  const dialogRef = useDialog(onClose);

  async function handleSignIn() {
    const step = dialogStepAfter(await signIn());
    if (step === DIALOG_STEP.stay) return;
    onClose();
    if (step === DIALOG_STEP.signedIn) onSuccess?.();
  }

  // On <body>: the sticky header, which opens this, is its own stacking layer.
  return createPortal(
    <>
      <div className="signin-dialog__scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="signin-dialog"
      >
        <SignInSplit
          prompt={prompt}
          surface={SIGN_IN_SURFACE.dialog}
          titleId={titleId}
          error={error}
          signing={signing}
          onSignIn={handleSignIn}
          secondary={
            <button type="button" onClick={onClose} className="ed-btn" data-weight="quiet">
              Cancel
            </button>
          }
        />
        {/* Last, so the dialog opens with focus on the Google button rather than on this. */}
        <button type="button" onClick={onClose} className="signin-dialog__close" aria-label="Close">
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </>,
    document.body
  );
}
