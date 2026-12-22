// env — validates and exports all required environment variables at startup
import { required } from "./requireEnv";

export const ENV = {
  SITE_URL: required("NEXT_PUBLIC_SITE_URL", process.env.NEXT_PUBLIC_SITE_URL),
  FIREBASE_API_KEY: required(
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  ),
  FIREBASE_AUTH_DOMAIN: required(
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
  ),
  FIREBASE_PROJECT_ID: required(
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  ),
  FIREBASE_STORAGE_BUCKET: required(
    "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
  ),
  FIREBASE_MESSAGING_SENDER_ID: required(
    "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
  ),
  FIREBASE_APP_ID: required(
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  ),
  FIREBASE_MEASUREMENT_ID: required(
    "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
  ),
};

// Optional — if set, playlist item lists are shown inside the resource viewer
export const YOUTUBE_API_KEY: string | null =
  process.env.NEXT_PUBLIC_YOUTUBE_API_KEY ?? null;

// Optional — the OAuth web client Firebase created for Google sign-in. If set, desktop sign-in
// goes through Google Identity Services, which still works when an ad blocker stops
// apis.google.com. Its "Authorized JavaScript origins" must list the site's origin.
export const GOOGLE_OAUTH_CLIENT_ID: string | null =
  process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID ?? null;
