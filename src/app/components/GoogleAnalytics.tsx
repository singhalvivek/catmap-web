// GoogleAnalytics — loads GA4 and sends a page_view on first load and on every route change
"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ENV } from "@/config/env";
import { trackEvent } from "@/app/components/analytics";

declare global {
  interface Window {
    gtag: (...args: unknown[]) => void;
    dataLayer: unknown[];
  }
}

const PAGE_VIEW_EVENT = "page_view";
const TITLE_WAIT_MS = 1000;

// Route metadata streams in after the new pathname commits, so document.title can still be the previous
// page's when the effect runs. Wait for it to change, or give up after TITLE_WAIT_MS (a URL-only change such
// as opening a roadmap topic keeps its title). The returned cleanup sends a pending view rather than drop it,
// for when the route changes again within the wait.
function whenTitleSettles(previousTitle: string | null, send: () => void) {
  if (previousTitle === null || document.title !== previousTitle) {
    send();
    return () => {};
  }
  let sent = false;
  const done = () => {
    if (sent) return;
    sent = true;
    observer.disconnect();
    clearTimeout(timer);
    send();
  };
  const observer = new MutationObserver(() => {
    if (document.title !== previousTitle) done();
  });
  observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  const timer = setTimeout(done, TITLE_WAIT_MS);
  return done;
}

export function GoogleAnalytics() {
  const pathname = usePathname();
  const id = ENV.FIREBASE_MEASUREMENT_ID;
  // StrictMode runs the mount effect twice in development; one path is one view.
  const lastPath = useRef<string | null>(null);
  const lastTitle = useRef<string | null>(null);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    return whenTitleSettles(lastTitle.current, () => {
      lastTitle.current = document.title;
      trackEvent(PAGE_VIEW_EVENT, {
        send_to: id,
        page_location: window.location.href,
        page_title: document.title,
      });
    });
  }, [pathname, id]);

  // The init runs beforeInteractive so gtag exists before the first route effect: with afterInteractive the
  // landing page_view (the one carrying the UTM tags) was dropped. send_page_view stays false because config
  // parameters persist in GA4; page views are sent explicitly above.
  return (
    <>
      <Script id="ga-init" strategy="beforeInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${id}', { send_page_view: false });
        `}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${id}`}
        strategy="afterInteractive"
      />
    </>
  );
}
