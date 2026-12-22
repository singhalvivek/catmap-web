// googleIdentity — Google Identity Services token popup: a Google sign-in that doesn't need apis.google.com, which ad blockers often stop
import { ENV, GOOGLE_OAUTH_CLIENT_ID } from "@/config/env";

const GSI_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
const SCOPES = "openid email profile";
// GIS error types and token errors that mean the user chose not to go on, not that anything broke.
const GIS_POPUP_CLOSED = "popup_closed";
// The OAuth client's Authorized JavaScript origins, besides the site itself: local dev.
const LOCAL_DEV_ORIGIN = "http://localhost:3000";
const GIS_ACCESS_DENIED = "access_denied";

// The slice of the GIS API used here; Google ships no types and the repo adds no dependency for them.
type TokenResponse = { access_token?: string; error?: string };
type TokenClientError = { type: string };
type TokenClient = { requestAccessToken: (overrides?: { prompt?: string }) => void };
type GoogleOAuth2 = {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback: (error: TokenClientError) => void;
  }) => TokenClient;
};
declare global {
  interface Window {
    google?: { accounts?: { oauth2?: GoogleOAuth2 } };
  }
}

/** The GIS outcomes a caller acts on: the window could not open, or the user closed it or said no. */
export const GIS_FAILURE = {
  popupBlocked: "popup_failed_to_open",
  dismissed: "dismissed",
  failed: "failed",
} as const;
export type GisFailureKind = (typeof GIS_FAILURE)[keyof typeof GIS_FAILURE];

export class GoogleIdentityError extends Error {
  constructor(readonly kind: GisFailureKind, readonly detail: string) {
    super(`Google Identity Services: ${detail}`);
    this.name = "GoogleIdentityError";
  }
}

let started = false;
let client: TokenClient | null = null;
let pending: { resolve: (token: string) => void; reject: (error: GoogleIdentityError) => void } | null = null;

function settle(outcome: { token: string } | { error: GoogleIdentityError }) {
  const waiting = pending;
  pending = null;
  if (!waiting) return;
  if ("token" in outcome) waiting.resolve(outcome.token);
  else waiting.reject(outcome.error);
}

function createClient(clientId: string, oauth2: GoogleOAuth2): TokenClient {
  return oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: (response) => {
      if (response.access_token) {
        settle({ token: response.access_token });
        return;
      }
      const detail = response.error ?? "no_token";
      // Anything but a refusal (invalid_scope, unauthorized_client…) is a setup fault to report.
      const kind = detail === GIS_ACCESS_DENIED ? GIS_FAILURE.dismissed : GIS_FAILURE.failed;
      settle({ error: new GoogleIdentityError(kind, detail) });
    },
    error_callback: (error) => {
      const kind =
        error.type === GIS_FAILURE.popupBlocked
          ? GIS_FAILURE.popupBlocked
          : error.type === GIS_POPUP_CLOSED
            ? GIS_FAILURE.dismissed
            : GIS_FAILURE.failed;
      settle({ error: new GoogleIdentityError(kind, error.type) });
    },
  });
}

/**
 * Loads the GIS script ahead of time. The popup has to open inside the click that asked for
 * it, or the browser blocks it, so the script can't be fetched after the click. Safe to call
 * repeatedly: it loads once, and does nothing without a client ID. A failed load leaves GIS
 * unavailable and sign-in on Firebase's own popup.
 */
export function preloadGoogleIdentity(): void {
  const clientId = GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId || started || typeof document === "undefined") return;
  // Only these origins are on the OAuth client. Elsewhere (Vercel previews, *.vercel.app
  // aliases) Google would show origin_mismatch inside the popup, so Firebase's popup is kept.
  const origin = window.location.origin;
  if (origin !== new URL(ENV.SITE_URL).origin && origin !== LOCAL_DEV_ORIGIN) return;
  started = true;
  const script = document.createElement("script");
  script.src = GSI_SCRIPT_SRC;
  script.async = true;
  script.onload = () => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (oauth2) client = createClient(clientId, oauth2);
  };
  document.head.appendChild(script);
}

export function isGoogleIdentityReady(): boolean {
  return client !== null;
}

/**
 * Opens Google's account chooser in a popup and resolves with an access token. Call it
 * synchronously from the click handler (no await before it). A second call while one is
 * open replaces it, as Firebase does with its own popup.
 */
export function requestGoogleAccessToken(): Promise<string> {
  const tokenClient = client;
  if (!tokenClient) return Promise.reject(new GoogleIdentityError(GIS_FAILURE.failed, "not_loaded"));
  settle({ error: new GoogleIdentityError(GIS_FAILURE.dismissed, "superseded") });
  const result = new Promise<string>((resolve, reject) => {
    pending = { resolve, reject };
  });
  try {
    tokenClient.requestAccessToken({ prompt: "select_account" });
  } catch (error) {
    settle({ error: new GoogleIdentityError(GIS_FAILURE.failed, error instanceof Error ? error.message : "request_failed") });
  }
  return result;
}
