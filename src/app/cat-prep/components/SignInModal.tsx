// SignInModal — reusable Google sign-in prompt modal
"use client";

import { useId } from "react";
import { useDialog } from "../lib/useDialog";
import { useSignInAction } from "../lib/useSignInAction";
import { InAppBrowserError } from "../lib/inAppBrowser";
import { SIGN_IN_LOCATION, type SignInLocation } from "@/constants/analyticsEvents";

export default function SignInModal({
  message,
  onClose,
  onSuccess,
  triggerLocation = SIGN_IN_LOCATION.practiceGate,
}: {
  message: string;
  onClose: () => void;
  onSuccess?: () => void;
  triggerLocation?: SignInLocation;
}) {
  const { error, signing, signIn } = useSignInAction(triggerLocation);
  const titleId = useId();
  const dialogRef = useDialog(onClose);

  async function handleSignIn() {
    const outcome = await signIn();
    if (outcome.ok) {
      onClose();
      onSuccess?.();
      return;
    }
    // The open-in-browser prompt replaces this one; any other failure leaves it open to retry.
    if (outcome.error instanceof InAppBrowserError) onClose();
  }

  return (
    <>
      <div
        className="fixed inset-0 z-[201] bg-black/50"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed z-[202] top-1/2 left-1/2 sign-in-modal"
      >
        <p id={titleId} className="display sign-in-modal__title">
          Sign in to practice
        </p>
        <p className="sign-in-modal__body">{message}</p>
        {error && (
          <p className="ed-notice sign-in-modal__error" data-state="wrong" role="alert">
            {error}
          </p>
        )}
        <button
          onClick={handleSignIn}
          disabled={signing}
          aria-busy={signing}
          className="ed-btn"
          data-weight="primary"
          style={{ width: "100%" }}
        >
          {signing ? "Signing in…" : "Sign in with Google"}
        </button>
        <button
          onClick={onClose}
          className="ed-btn"
          data-weight="quiet"
          style={{ width: "100%", marginTop: 8 }}
        >
          Cancel
        </button>
      </div>
    </>
  );
}
