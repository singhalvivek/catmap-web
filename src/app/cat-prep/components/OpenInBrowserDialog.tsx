// OpenInBrowserDialog — shown when Sign in is tapped inside an app's built-in browser: open this page in Chrome or Safari instead
"use client";

import { useId, useState } from "react";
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

export default function OpenInBrowserDialog() {
  const browser = useInBrowserPrompt();
  if (!browser) return null;
  return <Prompt browser={browser} />;
}

function Prompt({ browser }: { browser: InAppBrowser }) {
  const titleId = useId();
  const dialogRef = useDialog(closeInBrowserPrompt);
  const [copied, setCopied] = useState(false);
  const href = window.location.href;
  const platform = devicePlatform(navigator.userAgent);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(href);
      setCopied(true);
    } catch {
      // Some in-app browsers refuse the clipboard; the link stays visible to copy by hand.
      setCopied(false);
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
          <a href={chromeIntentUrl(href)} className="ed-btn" data-weight="primary" style={{ width: "100%" }}>
            Open in Chrome
          </a>
        )}
        {platform === "ios" && (
          <>
            <a href={safariUrl(href)} className="ed-btn" data-weight="primary" style={{ width: "100%" }}>
              Open in Safari
            </a>
            <p className="in-app-steps__lead">If Safari doesn&rsquo;t open:</p>
            <ol className="in-app-steps">
              <li>{IOS_MENU_STEP[browser]}</li>
              <li>Tap Sign in again there.</li>
            </ol>
          </>
        )}

        <button
          type="button"
          onClick={copyLink}
          className="ed-btn"
          data-weight={platform === "other" ? "primary" : "secondary"}
          style={{ width: "100%", marginTop: 8 }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
        <p className="in-app-link" aria-live="polite">
          {copied ? "Paste it into Chrome or Safari." : href}
        </p>
        <button
          type="button"
          onClick={closeInBrowserPrompt}
          className="ed-btn"
          data-weight="quiet"
          style={{ width: "100%", marginTop: 4 }}
        >
          Not now
        </button>
      </div>
    </>
  );
}
