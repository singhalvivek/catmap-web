// inAppBrowser — spots the in-app browsers Google blocks sign-in in, and holds the "open in your browser" prompt's state
import { useSyncExternalStore } from "react";

export const IN_APP_BROWSER = {
  instagram: "instagram",
  facebook: "facebook",
  linkedin: "linkedin",
  telegram: "telegram",
  webview: "webview",
} as const;
export type InAppBrowser = (typeof IN_APP_BROWSER)[keyof typeof IN_APP_BROWSER];

export type DevicePlatform = "android" | "ios" | "other";

/**
 * Google answers sign-in from an embedded WebView (Android) or WKWebView (iOS) with
 * "403 disallowed_useragent". Chrome Custom Tabs and SFSafariViewController report the
 * browser's own user agent and are allowed, so they come back as null here.
 */
export function detectInAppBrowser(ua: string): InAppBrowser | null {
  if (/Instagram/i.test(ua)) return IN_APP_BROWSER.instagram;
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return IN_APP_BROWSER.facebook;
  if (/LinkedInApp/i.test(ua)) return IN_APP_BROWSER.linkedin;
  const embedded =
    (/Android/i.test(ua) && /; wv\)/.test(ua)) ||
    (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua));
  if (!embedded) return null;
  return /Telegram/i.test(ua) ? IN_APP_BROWSER.telegram : IN_APP_BROWSER.webview;
}

export function devicePlatform(ua: string): DevicePlatform {
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "other";
}

/** Opens the same page in Chrome; Android falls back to the URL itself if Chrome isn't there. */
export function chromeIntentUrl(href: string): string {
  const url = new URL(href);
  return (
    `intent://${url.host}${url.pathname}${url.search}` +
    `#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`
  );
}

/** iOS 17+ opens x-safari-https:// links in Safari, including from most in-app browsers. */
export function safariUrl(href: string): string {
  return href.replace(/^https:\/\//, "x-safari-https://");
}

export class InAppBrowserError extends Error {
  constructor(readonly browser: InAppBrowser) {
    super(`Sign-in is blocked inside the ${browser} in-app browser`);
    this.name = "InAppBrowserError";
  }
}

// One prompt for the page, opened by whichever sign-in button was tapped and shown by the
// header, so none of the buttons needs its own copy of the dialog.
let openFor: InAppBrowser | null = null;
const listeners = new Set<() => void>();

function setPrompt(next: InAppBrowser | null) {
  openFor = next;
  listeners.forEach((listener) => listener());
}

export const openInBrowserPrompt = (browser: InAppBrowser) => setPrompt(browser);
export const closeInBrowserPrompt = () => setPrompt(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useInBrowserPrompt(): InAppBrowser | null {
  return useSyncExternalStore(subscribe, () => openFor, () => null);
}
