// SignInDialog — the split sign-in over the page, opened by a Sign in button: one sign-in, the page held still behind it, closed once someone is signed in or when the open-in-browser prompt takes over (P018)
"use client";

import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { SIGN_IN_SURFACE } from "@/constants/analyticsEvents";
import { useAuthSession } from "../../lib/authSession";
import { useDialog } from "../../lib/useDialog";
import { useSignInAction } from "../../lib/useSignInAction";
import SignInSplit from "./SignInSplit";
import { dialogClosesAfter, type SignInPrompt } from "./signInScreen";

/** Stops the page scrolling behind the dialog; the scrollbar's width is padded back so nothing shifts. Returns the undo. */
function lockPageScroll(): () => void {
  const root = document.documentElement;
  const { overflow, paddingRight } = root.style;
  const scrollbar = window.innerWidth - root.clientWidth;
  root.style.overflow = "hidden";
  if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`;
  return () => {
    root.style.overflow = overflow;
    root.style.paddingRight = paddingRight;
  };
}

export default function SignInDialog({ prompt, onClose }: { prompt: SignInPrompt; onClose: () => void }) {
  const { error, signing, signIn } = useSignInAction(prompt.location);
  const signedIn = useAuthSession().user !== null;
  const titleId = useId();
  const dialogRef = useDialog(onClose);

  useEffect(lockPageScroll, []);

  // However the sign-in happened (this dialog, a redirect, another tab), there is nothing left
  // to ask; and the opener's open flag is cleared, so a later sign-out does not bring it back.
  useEffect(() => {
    if (signedIn) onClose();
  }, [signedIn, onClose]);

  async function handleSignIn() {
    if (dialogClosesAfter(await signIn())) onClose();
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
