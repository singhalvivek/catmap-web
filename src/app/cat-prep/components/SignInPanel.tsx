// SignInPanel — the one sign-in gate body: what is behind it, one Google button, a way back
import Link from "next/link";
import type { ReactNode } from "react";

export default function SignInPanel({
  title,
  reason,
  children,
  error,
  onSignIn,
  backHref,
  backLabel,
}: {
  title: string;
  /** What the account unlocks here, in one or two sentences. */
  reason: string;
  /** Optional summary of what is behind the gate, such as a test's sections. */
  children?: ReactNode;
  error?: string | null;
  onSignIn: () => void;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div className="gate">
      <h1 className="display gate__title">{title}</h1>
      <p className="gate__reason">{reason}</p>

      {children}

      {error && (
        <p className="ed-notice" data-state="wrong" role="alert">
          {error}
        </p>
      )}

      <div className="gate__actions">
        <button type="button" onClick={onSignIn} className="ed-btn" data-weight="primary">
          Sign in with Google
        </button>
        <Link href={backHref} className="ed-btn" data-weight="quiet">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
