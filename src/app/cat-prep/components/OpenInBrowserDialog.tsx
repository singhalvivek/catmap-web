// OpenInBrowserDialog — shown when Sign in is tapped inside an app's built-in browser: open this page in Chrome or Safari instead
"use client";

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "../lib/useDialog";
import {
  IN_APP_BROWSER,
  chromeIntentUrl,
  closeInBrowserPrompt,
  devicePlatform,
  safariUrl,
  useInBrowserPrompt,
  type InAppBrowser,
} from "../lib/inAppBrowser";

const APP_NAME: Record<InAppBrowser, string> = {
  [IN_APP_BROWSER.instagram]: "Instagram's",
  [IN_APP_BROWSER.facebook]: "Facebook's",
  [IN_APP_BROWSER.linkedin]: "LinkedIn's",
  [IN_APP_BROWSER.telegram]: "Telegram's",
  [IN_APP_BROWSER.webview]: "this app's",
};

// Instagram's menu wording is stable; the others move between releases, so they get the
// general form that matches all of them.
const IOS_MENU_STEP: Record<InAppBrowser, string> = {
  [IN_APP_BROWSER.instagram]: "Tap ⋯ at the top right, then Open in external browser.",
  [IN_APP_BROWSER.facebook]: "Tap ⋯ at the top right, then Open in external browser.",
  [IN_APP_BROWSER.linkedin]: "Tap ⋯ at the top right, then Open in Safari.",
  [IN_APP_BROWSER.telegram]: "Tap ⋯ or the compass icon, then Open in Safari.",
  [IN_APP_BROWSER.webview]: "Tap ⋯ or the share icon, then Open in browser or Open in Safari.",
};
const ANDROID_MENU_STEP = "Tap ⋮ at the top right, then Open in Chrome or Open in browser.";

type CopyState = "idle" | "copied" | "failed";

export default function OpenInBrowserDialog() {
  const browser = useInBrowserPrompt();
  if (!browser) return null;
  // On <body>: the sticky header is its own stacking layer, which would put this dialog
  // underneath a sign-in modal that is open on the page.
  return createPortal(<Prompt browser={browser} />, document.body);
}

function Prompt({ browser }: { browser: InAppBrowser }) {
  const titleId = useId();
  const dialogRef = useDialog(closeInBrowserPrompt);
  const [copy, setCopy] = useState<CopyState>("idle");
  const href = window.location.href;
  const platform = devicePlatform(navigator.userAgent, navigator.maxTouchPoints);
  const menuStep = platform === "ios" ? IOS_MENU_STEP[browser] : ANDROID_MENU_STEP;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(href);
      setCopy("copied");
    } catch {
      // Some in-app browsers refuse the clipboard; the link below can be selected by hand.
      setCopy("failed");
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-[301] bg-black/50" onClick={closeInBrowserPrompt} aria-hidden />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fixed z-[302] top-1/2 left-1/2 sign-in-modal"
      >
        <p id={titleId} className="display sign-in-modal__title">
          Open this page in your browser to sign in
        </p>
        <p className="sign-in-modal__body">
          Google doesn&rsquo;t allow sign-in inside {APP_NAME[browser]} built-in browser. Reading and
          practice work here as they are; only sign-in needs your browser.
        </p>

        {platform === "android" && (
          <a href={chromeIntentUrl(href)} className="ed-btn in-app-btn" data-weight="primary">
            Open in Chrome
          </a>
        )}
        {platform === "ios" && (
          <a href={safariUrl(href)} className="ed-btn in-app-btn" data-weight="primary">
            Open in Safari
          </a>
        )}
        {platform !== "other" && (
          <>
            <p className="in-app-steps__lead">
              If {platform === "ios" ? "Safari" : "Chrome"} doesn&rsquo;t open:
            </p>
            <ol className="in-app-steps">
              <li>{menuStep}</li>
              <li>Tap Sign in again there.</li>
            </ol>
          </>
        )}

        <button
          type="button"
          onClick={copyLink}
          className="ed-btn in-app-btn"
          data-weight={platform === "other" ? "primary" : "secondary"}
        >
          {copy === "copied" ? "Link copied" : "Copy link"}
        </button>
        <p className="in-app-link" aria-live="polite">
          {copy === "copied" && "Paste it into Chrome or Safari."}
          {copy === "failed" && "Couldn't copy. Press and hold the link below to copy it."}
        </p>
        <p className="in-app-link in-app-link--url">{href}</p>
        <button
          type="button"
          onClick={closeInBrowserPrompt}
          className="ed-btn in-app-btn"
          data-weight="quiet"
        >
          Not now
        </button>
      </div>
    </>
  );
}
