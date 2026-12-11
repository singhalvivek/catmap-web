# C002 — GA4 page views

## Goal
GA4 (property 526951563, stream G-6CFXLK87WW) records no page views: the property shows "Views: 0" and every landing page as "(not set)". Sessions do appear, but only through custom events. So we can't tell which pages people land on, or which Telegram, Instagram or Reddit link sent them. Two defects in `GoogleAnalytics.tsx` cause this:

1. The init script calls `gtag('config', id, { send_page_view: false })`. In GA4, parameters set by `config` persist for that measurement ID, so the later per-route `gtag('config', id, { page_path })` calls inherit `send_page_view: false` and send nothing. (`page_path` is also a Universal Analytics parameter that GA4 ignores.)
2. The route effect runs at hydration, before the `afterInteractive` init script has defined `window.gtag`, so even a working call would skip the landing page. That is the page that carries the UTM tags.

3. On `/cat-prep` and its topic URLs, `RoadmapContent` calls `history.replaceState(null, "", url)` on mount to show the selected topic's path. That drops the query string, so `?utm_*` is gone before any analytics code reads the URL. Child effects run before the layout's, so even a correct page view would have reported the bare path. Every campaign link we post points at `/cat-prep`.

Fix: the replaceState keeps `window.location.search`. The gtag init (stub, `js`, `config` with `send_page_view: false`) moves to `strategy="beforeInteractive"`, so `gtag` exists before the first route effect. It stays an inline snippet, because the stub has to push the `arguments` object, which gtag.js requires and which ESLint's `prefer-rest-params` rejects in TS source. Each route change then sends an explicit GA4 `page_view` with `page_location` (the full URL, UTM included), `page_path` and `page_title`.

## Files Affected
- `src/app/components/GoogleAnalytics.tsx`: the init script becomes `beforeInteractive`; `sendPageView` sends a GA4 `page_view` event.
- `src/app/cat-prep/components/RoadmapContent.tsx`: the learn-mode `replaceState` keeps the query string.
- `planning/00-index.md`: new row C002.

## Acceptance Criteria
- [ ] The first load of any page sends exactly one `page_view` with `page_location` set to the full URL, including `?utm_*`.
- [ ] Every client-side route change sends one more `page_view`.
- [ ] Custom events (`trackEvent`) still arrive, with no duplicate `config`.
- [ ] GA4 Realtime shows views by page title and path within a minute; after a day, "Landing page" stops being "(not set)".

## Review follow-ups
- Route metadata streams in after the pathname commits, so the `page_view` waits up to 1 s for `<title>` to change. A URL-only change, such as opening a roadmap topic, keeps its title and goes out after the wait.
- Opening a topic on the roadmap changes the URL through `replaceState`, so it counts as a page view (a virtual page), which shows which topics get opened. The query is kept only while the path is unchanged, so `utm_*` stays on the landing view only.
- In development, StrictMode runs the mount effect twice; a last-path ref keeps it to one view.
- `sendPageView` goes through `trackEvent`. `page_path` is dropped: GA4 ignores it.

## Test Plan
- `npm run dev`, open `/cat-prep?utm_source=test&utm_medium=test&utm_campaign=c002`. DevTools → Network, filter `collect`: one request with `en=page_view` and `dl=` holding the full URL with the UTM.
- Click to `/cat-prep/practice`: one more `en=page_view`, with the new `dl`.
- Click a subtopic: a `subtopic_clicked` event still goes out.
- `npm run lint` and `npm run build` pass.
- After deploy: GA4 → Realtime shows the views, and the `c002` campaign appears under traffic acquisition.
