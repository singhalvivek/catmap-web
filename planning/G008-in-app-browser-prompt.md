# G008 — "Open in your browser" when Sign in is tapped inside Instagram, Telegram or LinkedIn

## Goal
Google blocks sign-in inside an app's own browser (Android WebView, iOS WKWebView) with "403 disallowed_useragent". This week the Instagram bio, Telegram posts and a LinkedIn post all send people to the site, and a visitor who taps Sign in there gets Google's error page. Now the site spots those browsers first and offers to open the same page in Chrome or Safari. Proposal: P0-3 in [GROW-W52-site-proposals.md](./GROW-W52-site-proposals.md).

## Behaviour
- **Only when Sign in is tapped.** No banner, nothing on page load. A reader who never taps Sign in sees nothing.
- **Detected:** Instagram, Facebook/Messenger, LinkedIn, Telegram and any other Android WebView (`; wv)`) or iOS WKWebView (no `Safari/` in the user agent). iPadOS sends a Mac user agent, so a "Macintosh" agent with a touch screen counts as iOS. Chrome Custom Tabs and SFSafariViewController report the real browser and are allowed by Google, so they are left alone.
- **Dialog**, title "Open this page in your browser to sign in", with a body that names the app:
  - Android: **Open in Chrome** (an `intent://` link to the same URL, falling back to the URL itself), then "If Chrome doesn't open:" with the ⋮ menu step, **Copy link**, the URL in small text, **Not now**.
  - iOS: **Open in Safari** (`x-safari-https://`, iOS 17+), then "If Safari doesn't open:" with the app's menu step, **Copy link**, the URL, **Not now**.
- `signin_failed` is sent with `reason: in_app:<app>`, so GA shows how often it happens.
- **Error text is shared.** All 8 sign-in buttons now show `signInErrorMessage(err)`. It shows nothing for the in-app case or when the user closed Google's window (they used to see "Could not sign in" for both) and "Could not sign in. Please try again." for anything else. G009 adds more cases there.

## Decisions
- The dialog is mounted once in `Header`, which every page with a sign-in button renders, and is opened through a small store in `inAppBrowser.ts` (`useSyncExternalStore`). None of the buttons needs its own dialog. It is portalled to `<body>`: the sticky header is its own stacking layer (z-index 50), which would otherwise put the dialog under the roadmap's sign-in modal (found in code review).
- `SignInModal` closes itself when the prompt opens, so the two never stack.
- A failed Copy link says so and points at the URL to copy by hand.
- The intent URL drops the `#fragment`: Android splits an intent URI at its last `#`.
- Copy link is always shown, because some app builds ignore `intent://` or `x-safari-https://`.

## Files affected
- `src/app/cat-prep/lib/inAppBrowser.ts` (**new**): detection, platform, escape links, prompt store.
- `src/app/cat-prep/components/OpenInBrowserDialog.tsx` (**new**).
- `src/app/cat-prep/lib/googleSignIn.ts`: in-app check before Google; `signInErrorMessage`.
- `Header.tsx` (mounts the dialog), `SignInModal.tsx` (closes for the prompt), `DailyChallengeCard.tsx`, `DailyChallengePageClient.tsx`, `DailyChallengeReviewPageClient.tsx`, `ProfileDashboard.tsx`, `PyqMockPageClient.tsx`, `PyqMockReviewPageClient.tsx`, `PyqMockAnalysisPageClient.tsx`: use `signInErrorMessage`.
- `src/app/globals.css`: the steps and URL styles.
- `src/__tests__/inAppBrowser.test.ts`, `src/__tests__/googleSignIn.test.ts` (**new**).

## Acceptance criteria
- [ ] In the Instagram app on Android, tapping Sign in shows the dialog, and Open in Chrome opens the same URL in Chrome.
- [ ] In the Instagram app on iOS, the dialog shows Open in Safari and the steps; Copy link copies the URL.
- [ ] The same in Telegram's and LinkedIn's in-app browsers.
- [ ] Chrome, Safari and Samsung Internet go straight to Google, as before.
- [ ] Closing Google's popup shows no error text.

## Test plan
- Unit: a table of real user agents (9 in-app, 7 real browsers), the escape links, and sign-in never reaching Firebase in an in-app browser.
- Local: Playwright at 375 px with Instagram iOS, Telegram Android and Chrome Android user agents (dialog contents, links, and that Chrome opens Google's popup).
- Staging/production: open the link from an Instagram DM and a Telegram message on a phone and tap Sign in.
