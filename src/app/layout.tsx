// layout — root layout: fonts, site-wide metadata, analytics and MathJax
import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Instrument_Serif,
  Archivo,
  IBM_Plex_Mono,
} from "next/font/google";
import Script from "next/script";
import { ENV } from "@/config/env";
import { GoogleAnalytics } from "@/app/components/GoogleAnalytics";
import { JsonLd } from "@/app/components/JsonLd";
import ThemeScript from "@/app/components/ThemeScript";
import "./globals.css";
import "./naksha.css";
import "./naksha-home.css";
import "./naksha-learn.css";

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

// Display face for editorial headings. Google serves this family at weight 400 only —
// there is no bold cut, which suits large display setting and is why `.display` in
// globals.css pins font-weight to 400.
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  // Preloaded: the home page paints display type above the fold, so the font is on the
  // critical path for the site's most-linked route.
  preload: true,
});

// U006-C transit faces. Read only inside `.nk` (the home page and the Learn roadmap), so they
// are not preloaded: every other route declares the variables and never fetches the files.
// Archivo is the signage grotesk for every line of text there; the mono is for figures only.
// Loaded as the variable font: listing static weights makes Turbopack's build fail on
// this family ("next/font/google queries have exactly one entry").
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-nk-sans",
  preload: false,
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
    { media: "(prefers-color-scheme: light)", color: "#fcf9f2" },
    { media: "(prefers-color-scheme: dark)", color: "#111823" },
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
        className={`${jakartaSans.variable} ${instrumentSerif.variable} ${archivo.variable} ${plexMono.variable} antialiased`}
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
