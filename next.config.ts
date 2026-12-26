// next.config — Next.js config: compiler, e2e build folder, image hosts, redirects (with the tagged short links), indexing headers and the Firebase auth proxy
import type { NextConfig } from "next";
import { ENV } from "./src/config/env";
import { shortLinkRedirects } from "./src/constants/shortLinks";

const FIREBASE_HOST = `https://${ENV.FIREBASE_PROJECT_ID}.firebaseapp.com`;
const SITE_URL = new URL(ENV.SITE_URL);
const APEX_HOSTNAME = SITE_URL.hostname.replace(/^www\./, "");
// Next matches `has` host values as regular expressions, so dots must be escaped.
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const APEX_PATTERN = escapeRegex(APEX_HOSTNAME);

const NOINDEX_HEADER = { key: "X-Robots-Tag", value: "noindex, nofollow" };

// VERCEL_ENV is unset locally, so only real preview/development deployments are noindexed.
const VERCEL_ENV = process.env.VERCEL_ENV;
const IS_NON_PRODUCTION_DEPLOY = VERCEL_ENV !== undefined && VERCEL_ENV !== "production";

// A local e2e server (scripts/e2e/dev.mjs) runs beside the everyday dev server, so it builds
// into its own folder instead of fighting over .next.
const E2E_DIST_DIR = ".next-e2e";
const IS_E2E_SERVER = Boolean(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST);

const nextConfig: NextConfig = {
  reactCompiler: true,
  ...(IS_E2E_SERVER ? { distDir: E2E_DIST_DIR } : {}),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
  async headers() {
    return [
      // Production aliases such as catmap-web.vercel.app share VERCEL_ENV=production, so any
      // host other than the apex is noindexed by name as well.
      {
        source: "/:path*",
        has: [{ type: "host", value: `(?!${APEX_PATTERN}$).*` }],
        headers: [NOINDEX_HEADER],
      },
      ...(IS_NON_PRODUCTION_DEPLOY ? [{ source: "/:path*", headers: [NOINDEX_HEADER] }] : []),
    ];
  },
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: `www\\.${APEX_PATTERN}` }], destination: `${SITE_URL.origin}/:path*`, statusCode: 301 },
      // After the www rule, which keeps the query, so www.studynaksha.com/ig works too.
      ...shortLinkRedirects(),
      // The Daily Essay was removed (U005); its old and current URLs land on Daily Dose.
      { source: "/cat-prep/daily-essay", destination: "/cat-prep/daily-dose", permanent: true },
      { source: "/cat-prep/daily-essay/:path*", destination: "/cat-prep/daily-dose", permanent: true },
      { source: "/cat-prep/daily-dose/essay", destination: "/cat-prep/daily-dose", permanent: true },
      { source: "/cat-prep/daily-dose/essay/:path*", destination: "/cat-prep/daily-dose", permanent: true },
      // Daily Challenge moved under the Daily Dose section
      {
        source: "/cat-prep/daily-challenge",
        destination: "/cat-prep/daily-dose/challenge",
        permanent: true,
      },
      {
        source: "/cat-prep/daily-challenge/:path*",
        destination: "/cat-prep/daily-dose/challenge/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      // Serves Firebase's sign-in helper from our own domain, so with authDomain
      // set to studynaksha.com Google's account chooser names us, not firebaseapp.com
      {
        source: "/__/auth/:path*",
        destination: `${FIREBASE_HOST}/__/auth/:path*`,
      },
      {
        source: "/__/firebase/:path*",
        destination: `${FIREBASE_HOST}/__/firebase/:path*`,
      },
    ];
  },
};

export default nextConfig;
