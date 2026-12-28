// SignInPanel — the one sign-in page body: the split sign-in as a card on the page, with a way back (P018)
import Link from "next/link";
import type { ReactNode } from "react";
import { SIGN_IN_SURFACE, type SignInLocation } from "@/constants/analyticsEvents";
import SignInSplit from "./signin/SignInSplit";

export default function SignInPanel({
  location,
  title,
  reason,
  children,
  error,
  signing,
  onSignIn,
  backHref,
  backLabel,
}: {
  /** The page's sign-in location, the same one its useSignInAction reports. */
  location: SignInLocation;
  title: string;
  /** What the account unlocks here, in one or two sentences. */
  reason: string;
  /** Optional summary of what is behind the gate, such as a test's sections. */
  children?: ReactNode;
  error?: string | null;
  signing: boolean;
  onSignIn: () => void;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div className="signin-page">
      <SignInSplit
        prompt={{ location, title, reason }}
        surface={SIGN_IN_SURFACE.page}
        error={error}
        signing={signing}
        onSignIn={onSignIn}
        secondary={
          <Link href={backHref} className="ed-btn" data-weight="quiet">
            {backLabel}
          </Link>
        }
      >
        {children}
      </SignInSplit>
    </div>
  );
}
