// analytics — thin wrapper over gtag for custom events, client errors and the signed-in user
import { ANALYTICS_EVENT, type ClientErrorKind } from "@/constants/analyticsEvents";

export function trackEvent(name: string, params?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", name, params);
}

// user_id is the Firebase uid, a random ID with no name or email in it. With it GA4 counts one
// person on phone and laptop once, and signed_in lets reports split signed-in from signed-out use.
export function setAnalyticsUser(uid: string | null) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("set", { user_id: uid });
  window.gtag("set", "user_properties", { signed_in: uid ? "yes" : "no" });
}

// A broken feature should show up in GA4 as errors, not as a silent drop in use. Capped per
// page load so one error thrown in a loop can't flood the property.
const MAX_ERRORS_PER_PAGE = 5;
const ERROR_MESSAGE_CHARS = 100;
let errorsSent = 0;

export function trackClientError(kind: ClientErrorKind, message: string) {
  if (errorsSent >= MAX_ERRORS_PER_PAGE) return;
  errorsSent++;
  trackEvent(ANALYTICS_EVENT.clientError, {
    kind,
    message: message.slice(0, ERROR_MESSAGE_CHARS),
    page: window.location.pathname,
  });
}
