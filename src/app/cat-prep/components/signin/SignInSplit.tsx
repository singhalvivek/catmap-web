// SignInSplit — the split sign-in: heading, reason and Google button on one half, the feature slideshow on the other (a strip above on phones), as a dialog or on a page (P018)
"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT, SIGN_IN_SURFACE, type SignInSurface } from "@/constants/analyticsEvents";
import { PRIVACY_PATH, TERMS_PATH } from "@/constants/routes";
import FeatureSlideshow from "./FeatureSlideshow";
import { firstSlideFor } from "./featureSlides";
import type { SignInPrompt } from "./signInScreen";
import { registerPageSignIn } from "./pageSignIn";

/** Google's "G" in its own colours, as its sign-in branding asks. */
function GoogleMark() {
  return (
    <span className="signin-split__g" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="18" height="18" focusable="false">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    </span>
  );
}

export default function SignInSplit({
  prompt,
  surface,
  titleId,
  children,
  error,
  signing,
  onSignIn,
  secondary,
}: {
  prompt: SignInPrompt;
  surface: SignInSurface;
  /** For the dialog's aria-labelledby. */
  titleId?: string;
  /** Optional summary of what is behind the sign-in, such as a test's sections. */
  children?: ReactNode;
  error?: string | null;
  signing: boolean;
  onSignIn: () => void;
  /** Cancel in the dialog, the way back on a page. */
  secondary: ReactNode;
}) {
  const { location, title, reason } = prompt;
  const onPage = surface === SIGN_IN_SURFACE.page;
  // The page's own heading on a page; a dialog sits under the page's.
  const Heading = onPage ? "h1" : "h2";
  const shownReported = useRef(false);

  // Next to signin_clicked, so a funnel can tell how many who saw it went on to Google. Once
  // per showing: strict mode runs this effect twice on mount.
  useEffect(() => {
    if (shownReported.current) return;
    shownReported.current = true;
    trackEvent(ANALYTICS_EVENT.signinScreenShown, { trigger_location: location, surface });
  }, [location, surface]);

  return (
    <div className="signin-split" data-surface={surface}>
      <div className="signin-split__main">
        <Heading id={titleId} className="display signin-split__title">
          {title}
        </Heading>
        <p className="signin-split__reason">{reason}</p>

        {/* On phones it moves below the actions (CSS), so the Google button is not pushed below the fold. */}
        {children && <div className="signin-split__extra">{children}</div>}

        {error && (
          <p className="ed-notice signin-split__error" data-state="wrong" role="alert">
            {error}
          </p>
        )}

        <button
          ref={onPage ? registerPageSignIn : undefined}
          type="button"
          onClick={onSignIn}
          disabled={signing}
          aria-busy={signing}
          className="ed-btn signin-split__google"
          data-weight="primary"
        >
          <GoogleMark />
          {signing ? "Signing in…" : "Continue with Google"}
        </button>
        <div className="signin-split__secondary">{secondary}</div>

        <p className="signin-split__legal">
          By continuing you agree to the{" "}
          <Link href={TERMS_PATH} target="_blank" rel="noopener">
            Terms
          </Link>{" "}
          and{" "}
          <Link href={PRIVACY_PATH} target="_blank" rel="noopener">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <div className="signin-split__aside">
        <FeatureSlideshow first={firstSlideFor(location)} />
      </div>
    </div>
  );
}
