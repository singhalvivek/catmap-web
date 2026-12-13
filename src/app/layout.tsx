// layout — root layout: fonts, site-wide metadata, analytics and MathJax
import type { Metadata, Viewport } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import Script from "next/script";
import { ENV } from "@/config/env";
import { GoogleAnalytics } from "@/app/components/GoogleAnalytics";
import { JsonLd } from "@/app/components/JsonLd";
import ThemeScript from "@/app/components/ThemeScript";
import "./globals.css";
import "./naksha.css";
import "./naksha-home.css";
import "./naksha-learn.css";
import "./naksha-guide.css";
import "./naksha-practice.css";
import "./naksha-papers.css";
import "./naksha-daily.css";

// U006 transit faces, site-wide since U006-D: `.nk` sits on <body>, so every route reads them.
// Archivo is the signage grotesk for all text and is on the critical path of every page, so it
// is preloaded; the mono carries figures only and can arrive late.
// Loaded as the variable font: listing static weights makes Turbopack's build fail on
// this family ("next/font/google queries have exactly one entry").
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-nk-sans",
  preload: true,
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-nk-mono",
  preload: false,
});

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "StudyNaksha",
  url: ENV.SITE_URL,
  description:
    "A free, structured route through the CAT: the whole syllabus in order, official past papers with solutions, and practice questions for every chapter. No sign-up needed.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1012" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "StudyNaksha — Free CAT Preparation",
    template: "%s | StudyNaksha",
  },
  description:
    "A free, structured route through the CAT: the whole syllabus in order, official past papers with solutions, and practice questions for every chapter. No sign-up needed.",
  metadataBase: new URL(ENV.SITE_URL),
  openGraph: {
    type: "website",
    siteName: "StudyNaksha",
    locale: "en_IN",
    title: {
      default: "StudyNaksha — Free CAT Preparation",
      template: "%s | StudyNaksha",
    },
    description:
      "A free, structured route through the CAT: the whole syllabus in order, official past papers with solutions, and practice questions for every chapter. No sign-up needed.",
  },
  twitter: {
    card: "summary_large_image",
    title: {
      default: "StudyNaksha — Free CAT Preparation",
      template: "%s | StudyNaksha",
    },
    description:
      "A free, structured route through the CAT: the whole syllabus in order, official past papers with solutions, and practice questions for every chapter. No sign-up needed.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: ThemeScript sets data-theme on this element before React
    // hydrates, so the server markup and the live DOM differ by design on this one node.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body
        className={`nk ${archivo.variable} ${plexMono.variable} antialiased`}
      >
        {children}
        <JsonLd data={websiteSchema} />
        <GoogleAnalytics />
        {/* MathJax config must be set before the lib loads. $$ listed before $ so
            cracku's PYQ content (which uses $$..$$ inline, not display math) matches
            before the single-dollar percentyl delimiter does. */}
        <Script id="mathjax-config" strategy="beforeInteractive">
          {`window.MathJax={tex:{inlineMath:[['$$','$$'],['$','$']],processEscapes:true}};`}
        </Script>
        <Script
          src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js"
          strategy="lazyOnload"
        />
      </body>
    </html>
  );
}
