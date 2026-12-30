// next.config — Next.js config: compiler, image hosts, revision-note file tracing, redirects (with the tagged short links and short past-paper slugs), indexing headers and the Firebase auth proxy
import type { NextConfig } from "next";
import { ENV } from "./src/config/env";
import { shortLinkRedirects } from "./src/constants/shortLinks";
import { pyqShortSlugRedirects } from "./src/constants/pyqPapers";
import { REVISION_FILES_GLOB } from "./src/constants/revision";
import { LEARN_INDEX } from "./src/constants/routes";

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

const nextConfig: NextConfig = {
  reactCompiler: true,
  // cat-prep/lib/revision reads these with fs, which tracing cannot follow. Pages rendered on
  // request (topic sets, mock and daily reviews) and the API routes that return explanations
  // (paper, result, submit, daily challenge) need them in their function bundle.
  outputFileTracingIncludes: {
    [`${LEARN_INDEX}/**`]: [REVISION_FILES_GLOB],
    "/api/**": [REVISION_FILES_GLOB],
  },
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
      // /cat-prep/pyq/cat-2024-slot-1 and the like, guessed without the slug's suffix.
      ...pyqShortSlugRedirects(),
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
