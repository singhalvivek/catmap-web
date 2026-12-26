// Header — sticky site nav for every page, home included; Google sign-in (finishing a redirect, preloading the desktop flow), the account menu, the first-sign-in profile prompt, the open-in-browser prompt and the plan trail
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  onAuthStateChanged,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import Wordmark from "@/app/components/Wordmark";
import ThemeToggle from "@/app/components/ThemeToggle";
import SiteMenu from "@/app/components/SiteMenu";
import SiteLinks from "@/app/components/SiteLinks";
import {
  completeRedirectSignIn,
  preloadSignIn,
  signInErrorMessage,
  signInWithGoogle,
  signOutOfGoogle,
} from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { MY_PLAN_PATH, PROFILE_PATH } from "@/constants/routes";
import { useProfileSetupPrompt } from "@/app/cat-prep/lib/useProfileSetupPrompt";
import { usePracticeProgressHydration } from "@/app/cat-prep/lib/usePracticeProgressHydration";
import ProfileSetupModal from "./ProfileSetupModal";
import OpenInBrowserDialog from "./OpenInBrowserDialog";
import PlanTrailBar from "./PlanTrailBar";

/** `wordmark`: the home page shows the name at full size; every other page uses the compact one. */
export default function Header({ wordmark = "sm" }: { wordmark?: "sm" | "md" } = {}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { showPrompt, dismissPrompt } = useProfileSetupPrompt(user);
  usePracticeProgressHydration(user);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Back from a redirect sign-in (phones): report it, and show why if Google refused.
  useEffect(() => {
    completeRedirectSignIn().catch((err) => setAuthError(signInErrorMessage(err)));
  }, []);

  // Signed out on a desktop: load Google Identity Services while the page is idle, so a
  // click on any Sign in button can open its popup straight away.
  useEffect(() => {
    if (loading || user) return;
    // Safari has no requestIdleCallback.
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(preloadSignIn);
    else setTimeout(preloadSignIn, 1500);
  }, [loading, user]);

  // The account menu closes on a click outside it, on Escape, and when the page scrolls (it was left hanging over phones).
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, { passive: true });
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close);
    };
  }, [menuOpen]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.header);
    } catch (err) {
      setAuthError(signInErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOutOfGoogle();
    } catch {
      setAuthError("Could not sign out. Please try again.");
    }
  };

  return (
    <>
    <header className="site-header site-header--app">
      <style>{`
.hdr-user{ position:relative; min-width:0; }
.hdr-trigger{ display:flex; align-items:center; gap:4px; max-width:100%; min-width:0; background:none; border:0; font:inherit; cursor:pointer; color:var(--ink-soft); font-size:13px; font-weight:600; }
.hdr-name{ max-width:150px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.hdr-menu{ display:none; position:absolute; right:0; top:100%; padding-top:8px; z-index:60; }
.hdr-user:hover .hdr-menu, .hdr-user.open .hdr-menu{ display:block; }
.hdr-menu-box{ background:var(--paper); border:1px solid var(--rule); border-radius:12px; box-shadow:0 8px 28px rgba(0,0,0,.14); min-width:160px; padding:6px; }
.hdr-item{ display:block; width:100%; text-align:left; padding:9px 12px; border-radius:8px; background:none; border:0; font:inherit; font-size:14px; font-weight:600; color:var(--ink); cursor:pointer; text-decoration:none; }
.hdr-item:hover{ background:var(--paper-sunk); }
@media (max-width:480px){ .hdr-name{ max-width:92px; } }
`}</style>
      {/* The button keeps its "Sign in" label while auth is checked (so the bar never changes width); this says why it is unavailable. */}
      <span role="status" className="ed-sr-only">
        {loading ? "Checking sign-in…" : ""}
      </span>
      <div className="ed-shell site-header__bar">
        <Wordmark size={wordmark} />

        <div className="flex items-center gap-3 site-header__tools">
          <SiteLinks />
          <SiteMenu />
          <ThemeToggle />
          {user ? (
            <div className={`hdr-user${menuOpen ? " open" : ""}`} ref={menuRef}>
              <button
                type="button"
                className="hdr-trigger"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <span className="hdr-name">{user.displayName ?? user.email ?? "Account"}</span>
                <span aria-hidden="true">▾</span>
              </button>
              <div className="hdr-menu" role="menu">
                <div className="hdr-menu-box">
                  <Link href={MY_PLAN_PATH} className="hdr-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                    My plan
                  </Link>
                  <Link href={PROFILE_PATH} className="hdr-item" role="menuitem" onClick={() => setMenuOpen(false)}>
                    Profile
                  </Link>
                  <button type="button" className="hdr-item" role="menuitem" onClick={() => { setMenuOpen(false); handleSignOut(); }}>
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              aria-busy={loading}
              className="site-header__auth"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {authError && (
        <p
          className="ed-shell"
          style={{ fontSize: 12, color: "#b91c1c", textAlign: "right", paddingBottom: 8 }}
        >
          {authError}
        </p>
      )}

      {user && showPrompt && <ProfileSetupModal user={user} onDone={dismissPrompt} />}
      {/* Every page with a sign-in button has this header, so this one copy serves all of them. */}
      <OpenInBrowserDialog />
    </header>
    {/* Outside the sticky header, so pages whose own bars stick under the header keep their offset. */}
    <PlanTrailBar />
    </>
  );
}
