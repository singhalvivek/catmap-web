# GROW-W52 — Site proposals for growth week 21–27 Dec 2026

## Goal
Real traffic is about 25–30 India users a week. Nobody signed in this week (`signin_completed` = 0), and Instagram and Telegram visits can't be counted (no UTM sessions at all). This doc audits the code and the live site, then ranks the site changes that unblock sign-in and attribution this week (P0), the ones that raise sign-ins honestly and catch results-season search (P1), and the clean-up (P2).

It is a proposal doc, not a spec. Each P0/P1 item below is written so it can be lifted into its own spec (`C007-…`, `G010-…`) under the normal workflow in [README.md](./README.md).

Audit: read-only, 20 Dec 2026, on branch `fix/seo005-quiz-no-question-count` @ `45a8a60`. The live checks were anonymous GET requests to studynaksha.com and Google's public auth endpoints. No sign-in was attempted.

---

## What the audit found (verified)

### Sign-in setup is mostly right already (C001 shipped in code)
- **Production `authDomain` is `studynaksha.com`.** The production JS bundle has `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` baked in as `studynaksha.com`, and `.env.local` matches. The site and the auth helper are on the same origin, so **third-party storage partitioning is not the cause** of the errors. That was the main risk while `authDomain` was `*.firebaseapp.com`.
- **The `/__/auth/*` proxy works.** `next.config.ts` rewrites `/__/auth/:path*` and `/__/firebase/:path*` to `https://<project>.firebaseapp.com`. Live: `https://studynaksha.com/__/auth/handler`, `handler.js` and `iframe.js` all return 200 with the same bytes as firebaseapp.com. `/__/firebase/init.json` is 404 on both. That is expected without Firebase Hosting and is harmless.
- **Authorized domains are fine.** Identitytoolkit `getProjectConfig`, called with the public API key and `Referer: https://studynaksha.com/`, returns `localhost, <proj>.firebaseapp.com, <proj>.web.app, catmap-web.vercel.app, studynaksha.com, staging.studynaksha.com, www.studynaksha.com`. The API key is not referrer-blocked for studynaksha.com.
- **The OAuth redirect URI is registered.** `accounts:createAuthUri` with `continueUri=https://studynaksha.com/__/auth/handler` produces a Google URL that lands on the account chooser. A control run with an unregistered host gets `Error 400: redirect_uri_mismatch`. So `https://studynaksha.com/__/auth/handler` is on the OAuth client.
- **No COOP header** is sent on site pages, so nothing breaks the popup's link back to the opener. Keep it that way: if security headers are ever added, use `Cross-Origin-Opener-Policy: same-origin-allow-popups`, never `same-origin`.

### What the two GA errors most likely are
- **`auth/internal-error` (2 desktop Chrome users, 4 tries, 17 Dec).** In the shipped Firebase SDK (v12), the popup flow first loads `https://apis.google.com/js/api.js` (gapi) to open the hidden auth iframe. When that `<script>` fails to load, `loadJS`'s `onerror` throws `auth/internal-error`. I confirmed this in the production bundle. Retrying fails the same way every time, which matches 4 tries from 2 people. The usual causes are an ad or privacy blocker (uBlock with extra lists, Brave Shields, Ghostery), a DNS-level blocker (AdGuard DNS, NextDNS, Pi-hole, some college Wi-Fi filters) or a corporate proxy. The SDK also maps any server error it does not recognise to `internal-error`, so this is the likely cause, not a certain one. **No code on our side can make gapi load through a blocker.** What we can do is tell the user what happened, and offer a path that doesn't use gapi (Google Identity Services, P1-1).
- **`auth/network-request-failed` (11 Dec).** This is the gapi-iframe timeout (`ontimeout`), or a fetch to identitytoolkit that failed. It is usually a flaky mobile network. A retry normally works.
- **We can't tell more, because `signin_failed` only sends `reason`.** P0-2 adds the first 100 characters of `error.message` and the browser context, so the next failure explains itself.

### The bigger suspect: the OAuth app may still be in "Testing"
[C001](./C001-auth-domain-branding.md)'s acceptance criteria say: *"The OAuth app's publishing status is 'Testing' … 'Publish app' stays disabled until Branding has a privacy policy link."* While an app is in **Testing**, only the listed test users can sign in. Everyone else gets Google's "Access blocked: … has not completed the Google verification process" (Error 403: access_denied) inside the popup, closes it, and GA records `auth/popup-closed-by-user`. That alone would explain "only ~6 people have ever signed in". I can't see the console from here, so this is **unverified and the first thing to check** (P0-1). The site now has `/privacy` and `/terms`, so the block on "Publish app" should be gone.

### Mobile and in-app browsers
- Every button calls `signInWithPopup`. On Android Chrome the popup opens as a new tab and usually works. On some Android browsers (Samsung Internet, Mi Browser) and in-app browsers it fails or is blocked. Nothing catches `auth/popup-blocked`, so the user just sees "Could not sign in. Please try again."
- **Instagram, Facebook, LinkedIn and Telegram's own in-app browser (Android WebView, iOS WKWebView) are blocked by Google with `403 disallowed_useragent`.** That is the page an Instagram bio-link visitor gets today if they tap Sign in. Chrome Custom Tabs (Telegram's default on Android) and SFSafariViewController (Telegram on iOS) are allowed.
- Only ~3 sign-in clicks have ever come from mobile, out of 60 mobile India users. On mobile the header button says only "Sign in", and the practice pages (the top pages) never ask.

### Attribution
- **UTMs reach GA intact.** `GoogleAnalytics.tsx` sends `page_view` with `page_location: window.location.href`, and `gtag` is set up `beforeInteractive` (the C002/C003 fix). `RoadmapContent` keeps `location.search` on mount. The `www → apex` 301 keeps the query. There is no middleware. **Nothing strips UTMs.** The zero is because no link has ever carried them.
- With redirect sign-in (P0-2), users come back from `accounts.google.com`. Add it to GA4's unwanted referrals (P0-4) so it doesn't show up as a referral source.

### Share cards and meta (`/` and `/cat-prep`)
- The OG images are fine: 1200×630 PNG, 25–28 KB (well under WhatsApp's ~300 KB preview limit), 200 OK. They are plain, though: "Free CAT Preparation / No sign-up" on cream, in a default sans.
- **The page-level `openGraph`/`twitter` objects replace the layout's.** Next merges metadata shallowly per key. `/` and `/cat-prep` (and the other 12 pages that set `openGraph`) therefore lose `og:type`, `og:site_name`, `og:locale`, and they never had `og:url`. `twitter:card` falls back to **`summary`** (small thumbnail), although the layout says `summary_large_image`. The live HTML confirms this.

### Client errors
- **`r["@context"].toLowerCase` on `/cat-prep/practice/dilr/arrangements/8`.** Seven page types render JSON-LD as a **top-level array** (`<script type="application/ld+json">[{…},{…},{…}]`): DILR, Quant, VARC, RC, PYQ paper, topic and subtopic. Arrays are valid JSON-LD and Google reads them. But a naive consumer that does `JSON.parse(text)["@context"].toLowerCase()` gets `undefined` from an array and throws. "undefined is not an object" is WebKit's wording, so this was Safari or an iOS browser, almost certainly an extension or an injected reader script. No object we emit lacks `@context`. Only the array wrapper does. This doesn't hurt SEO, but it's a 10-minute fix (P2-1).
- **MathJax `enclose.js` load failure on CAT 2025 slot 3.** The layout loads `https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js` (a floating `@3`). `\enclose`/`\cancel` in that paper make MathJax autoload `[tex]/enclose` from the CDN mid-typeset. One failed fetch on one page is a network blip. Pin the version and consider self-hosting (P2-2).
- **"Object Not Found Matching Id:N, MethodName:update, ParamCount:4".** This is a well-known noise error thrown by an automation host that injects into pages (commonly attributed to Microsoft's link-scanning crawler for Outlook/Teams Safe Links). It is not our code. **Filter it** in `trackClientError` (P2-3).

### Other
- **XAT:** no XAT papers or pages exist. "XAT" appears only as an option in the profile's target-exam list (`src/constants/userProfile.ts`). See P2-6.
- A percentile helper already exists: `src/constants/catPercentiles.ts`, a **modelled** curve with `PUBLISHED = {}`. The mock analysis uses it. The results-season page (P1-5) must not present that curve as data.
- Side note, not in scope: `/api/daily-dose/streak?uid=` returns a streak for any uid without a token. It is low-sensitivity, but worth adding `requireUser` the next time that route is touched.

---

## Ranked proposals

| ID | Pri | What | Effort | Why now |
|----|-----|------|--------|---------|
| P0-1 | P0 | Console: confirm the OAuth app is **In production**; check `signin_failed` reasons in GA | 15 min (user) | If it's in Testing, nobody outside the test list can sign in, and no code fixes that |
| P0-2 | P0 | `googleSignIn.ts`: redirect on mobile, popup-blocked → redirect fallback, finish redirect on load, clear error messages, richer `signin_failed` | 4–5 h | Mobile is the main segment and the popup is its weakest path; failures are opaque today |
| P0-3 | P0 | In-app browser detector → "Open in Chrome" (Android `intent://`) / iOS steps, shown only when Sign in is tapped | 2–3 h | The Instagram bio link goes live this week, and Google blocks sign-in inside Instagram |
| P0-4 | P0 | Short tagged links `/ig`, `/tg`, `/yt`, `/wa` (+ per-post `/ig/:c`) in `next.config.ts`; GA4 unwanted referrals | 45 min + 10 min (user) | Instagram and Telegram traffic can't be counted until links carry UTMs |
| P1-1 | P1 | Google Identity Services button (+ optional One Tap on gates) → `signInWithCredential` | 5–6 h | No gapi iframe, so blocker-proof; native account sheet (FedCM) on Android Chrome |
| P1-2 | P1 | "Keep your answers" strip in the five practice players after 5 checked answers (signed-out only) | 3–4 h | Practice is the top surface and has no sign-in ask at all |
| P1-3 | P1 | Gate and modal copy: say what's free, what sign-in adds, "one tap, no password, nothing posted"; fix the "Sign in to practice" title on the roadmap modal | 1–1.5 h | Every gate asks before it explains; the roadmap modal names the wrong action |
| P1-4 | P1 | Header button value line on ≥640px ("Sign in to save progress") | 30–45 min | The button says nothing about why |
| P1-5 | P1 | Results-season page: **CAT score vs percentile (estimated)** | 7–9 h incl. data | Search spikes from the first week of Jan; needs to be indexed before results |
| P1-6 | P1 | Shared `socialMeta()` so every page keeps `og:type/site_name/url/locale` and `summary_large_image` | 1–1.5 h | Every share on Telegram/WhatsApp/X uses these tags |
| P2-1 | P2 | `JsonLd` renders one `<script>` per node (no top-level arrays) | 20 min | Removes the `@context` TypeError source |
| P2-2 | P2 | MathJax: pin `mathjax@3.2.2`; later self-host | 10 min / 1–2 h | One CDN blip; pinning improves cache hits |
| P2-3 | P2 | `trackClientError` ignore list ("Object Not Found Matching Id", "Script error.") | 15 min | Keeps `client_error` meaningful |
| P2-4 | P2 | Signed-out Daily Dose attempt → "Save this score and start your streak" on the result | 8–12 h | Biggest structural lever (value before ask), too big for this week |
| P2-5 | P2 | OG image in the Instagram house style (dark grid, mono eyebrow, yellow number) | 1–2 h | Shares look like the reels |
| P2-6 | P2 | XAT: one honest "XAT 2027 from your CAT prep" page, no papers | 2–3 h | XAT is ~2 weeks away; no papers to offer |

P0 total ≈ 8–9 h of code plus about 25 minutes in consoles. Ship order: P0-1 → P0-4 (same day; the links are useless if sign-in is blocked, but they count traffic either way) → P0-2 + P0-3 together (one PR, both in `googleSignIn.ts`).

---

## P0-1 — Console checks (user, ~15 min)
1. **Google Cloud → Google Auth Platform → Audience.** User type **External**, publishing status **In production**. If it says *Testing*, click **Publish app**. With only `openid`, `email` and `profile` scopes, no Google verification is required. Don't upload a logo on Branding yet: a logo triggers brand verification, and until it passes Google shows the app as unverified.
2. **Google Auth Platform → Branding.** App name `StudyNaksha`, support email, home page `https://studynaksha.com`, privacy `https://studynaksha.com/privacy`, terms `https://studynaksha.com/terms`, authorized domain `studynaksha.com`.
3. **Google Cloud → Credentials → OAuth client "Web client (auto created by Google Service)".**
   - Redirect URIs: `https://studynaksha.com/__/auth/handler` (**already present**, verified), `https://<proj>.firebaseapp.com/__/auth/handler` (keep it for previews and local dev).
   - Authorized JavaScript origins: add `https://studynaksha.com` and `https://www.studynaksha.com`. P1-1 (GIS) needs these. Keep `http://localhost:3000` for dev.
4. **Firebase → Authentication → Settings → Authorized domains.** Already correct (verified). No change.
5. **GA4 → Explore → Free form.** Event `signin_failed`, breakdown `reason` × `trigger_location` × device category, last 30 days. `trigger_location` and `reason` are registered custom dimensions per C004. Many `auth/popup-closed-by-user` from people who never completed is consistent with "Access blocked" (Testing) or `disallowed_useragent` (in-app browser).
6. **Test after step 1** from a Google account that is **not** a test user, in a private desktop window and on a phone.

## P0-2 — Sign-in that survives mobile, blocked popups and blockers

### Files affected
- `src/app/cat-prep/lib/googleSignIn.ts`: flow choice, redirect fallback, redirect completion, error mapping, richer telemetry.
- `src/app/cat-prep/lib/inAppBrowser.ts` (**new**, shared with P0-3).
- `src/constants/analyticsEvents.ts`: add `SIGN_IN_FLOW`, `SIGN_IN_PENDING_KEY`.
- `src/app/cat-prep/components/Header.tsx`: call `completeRedirectSignIn()` once on mount. Header is mounted on every page with a sign-in button, including `SignInGate`.
- The 8 callers (`Header`, `SignInModal`, `DailyChallengeCard`, `DailyChallengePageClient`, `DailyChallengeReviewPageClient`, `ProfileDashboard`, `PyqMockPageClient`, `PyqMockReviewPageClient`, `PyqMockAnalysisPageClient`): replace the hard-coded `"Could not sign in. Please try again."` with `signInErrorMessage(err)`, which returns `null` for a dismissed popup, a started redirect or an in-app browser.
- `src/__tests__/googleSignIn.test.ts` (**new**): flow choice and error mapping, with Firebase mocked.

### Change
```ts
// googleSignIn.ts (sketch)
import { getAdditionalUserInfo, getRedirectResult, signInWithPopup, signInWithRedirect,
  signOut, type UserCredential } from "firebase/auth";

const PENDING_KEY = "sn_signin_pending"; // sessionStorage: trigger location of a redirect in flight

function prefersRedirect(): boolean {
  // Phones and tablets: a full-page redirect is more reliable than a popup tab. Safe now that
  // authDomain is our own origin (Firebase "redirect best practices", option 3: proxy).
  return window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 1024;
}

async function startRedirect(location: SignInLocation) {
  sessionStorage.setItem(PENDING_KEY, location);
  await signInWithRedirect(auth, googleProvider); // navigates away
}

export class SignInRedirecting extends Error {}

export async function signInWithGoogle(location: SignInLocation): Promise<void> {
  trackEvent(ANALYTICS_EVENT.signinClicked, { trigger_location: location, browser: browserContext() });
  const ctx = detectInAppBrowser();
  if (ctx !== "normal") {                       // P0-3
    trackEvent(ANALYTICS_EVENT.signinFailed, { trigger_location: location, reason: `in_app:${ctx}` });
    openInBrowserDialog(ctx);
    throw new InAppBrowserError(ctx);
  }
  try {
    if (prefersRedirect()) { await startRedirect(location); throw new SignInRedirecting(); }
    const result = await signInWithPopup(auth, googleProvider);
    reportCompleted(result, location, SIGN_IN_FLOW.popup);
  } catch (error) {
    if (error instanceof SignInRedirecting) throw error;
    const code = error instanceof FirebaseError ? error.code : "unknown";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      trackEvent(ANALYTICS_EVENT.signinFailed, { trigger_location: location, reason: code, fallback: "redirect" });
      await startRedirect(location);
      throw new SignInRedirecting();
    }
    trackEvent(ANALYTICS_EVENT.signinFailed, {
      trigger_location: location,
      reason: code,
      message: error instanceof Error ? error.message.slice(0, 100) : "",
      browser: browserContext(),                // "android_chrome" | "ios_safari" | "desktop_chrome" | …
    });
    throw error;
  }
}

// Called once on mount by Header. Does nothing (and loads no gapi iframe) unless a redirect
// sign-in is pending in this tab.
export async function completeRedirectSignIn(): Promise<void> {
  const location = sessionStorage.getItem(PENDING_KEY) as SignInLocation | null;
  if (!location) return;
  sessionStorage.removeItem(PENDING_KEY);
  try {
    const result = await getRedirectResult(auth);
    if (result) reportCompleted(result, location, SIGN_IN_FLOW.redirect);
  } catch (error) { /* same signin_failed report as above, flow: redirect */ }
}

export function signInErrorMessage(error: unknown): string | null {
  if (error instanceof SignInRedirecting || error instanceof InAppBrowserError) return null;
  const code = error instanceof FirebaseError ? error.code : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return null;
  if (code === "auth/internal-error")
    return "Sign-in was blocked before Google could load. An ad blocker, privacy extension or network filter usually does this. Allow apis.google.com, or try another browser.";
  if (code === "auth/network-request-failed") return "The connection dropped during sign-in. Try again.";
  return "Could not sign in. Please try again.";
}
```
- `reportCompleted` sends `signin_completed` with `method: google`, `flow`, `is_new_user` and `trigger_location`, as today.
- A caller's `onSuccess` (for example `SignInModal`) does not run after a redirect. That's fine: every gate already re-renders from `onAuthStateChanged`.
- Register `flow`, `browser`, `message` and `fallback` as event-scoped custom dimensions in GA4.

### Acceptance criteria
- [ ] Desktop Chrome: the popup flow is unchanged and `signin_completed` has `flow: popup`.
- [ ] Android Chrome and iOS Safari: tapping Sign in goes to Google full-page, comes back to the same URL signed in, and sends exactly one `signin_completed` with `flow: redirect` and the original `trigger_location`.
- [ ] A forced popup block (Chrome site setting "Pop-ups: Block") falls back to redirect and completes.
- [ ] Closing the popup shows no error text.
- [ ] Blocking `apis.google.com` in DevTools (Network request blocking) shows the blocker message, and `signin_failed` carries `reason: auth/internal-error` plus a `message`.
- [ ] A page load with no pending redirect makes no request to `apis.google.com` or `/__/auth/iframe` (check the Network tab).

## P0-3 — In-app browser: "Open in Chrome"

### Files affected
- `src/app/cat-prep/lib/inAppBrowser.ts` (**new**).
- `src/app/cat-prep/components/OpenInBrowserDialog.tsx` (**new**), mounted once in `Header.tsx` and opened by a `window` CustomEvent (`sn:open-in-browser`), so none of the 8 callers needs new UI.
- `src/__tests__/inAppBrowser.test.ts` (**new**): a table of real UA strings (Instagram Android/iOS, FB, Telegram WebView, LinkedIn, Chrome Android, Chrome iOS `CriOS`, Safari iOS, Samsung Internet).

```ts
// inAppBrowser.ts
export type InAppContext = "instagram" | "facebook" | "linkedin" | "webview" | "normal";

export function detectInAppBrowser(ua = navigator.userAgent): InAppContext {
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "facebook";
  if (/LinkedInApp/i.test(ua)) return "linkedin";
  if (/Android/i.test(ua) && /; wv\)/.test(ua)) return "webview";      // Telegram's in-app browser, others
  if (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)) return "webview"; // WKWebView
  return "normal"; // Chrome Custom Tabs and SFSafariViewController report a normal UA and are allowed by Google
}

export function isAndroid(ua = navigator.userAgent) { return /Android/i.test(ua); }

// Opens the same page in Chrome; falls back to the page itself if Chrome isn't installed.
export function chromeIntentUrl(href = window.location.href): string {
  const u = new URL(href);
  return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;` +
    `S.browser_fallback_url=${encodeURIComponent(href)};end`;
}
```

### Dialog copy (plain, no urgency)
- Title: **Open this page in your browser to sign in**
- Body: "Google doesn't allow sign-in inside Instagram's (Facebook's / this app's) built-in browser. Reading and practice work here as they are; only sign-in needs your browser."
- Android: a primary button **Open in Chrome** (`href={chromeIntentUrl()}`) and a secondary **Copy link**.
- iOS: numbered steps. "1. Tap ⋯ at the top right. 2. Tap **Open in external browser** (Instagram) / **Open in Safari** (Facebook)." Then **Copy link**.
- Shown **only after Sign in is tapped**. Never on page load, and no banner. A reader in Instagram who never taps Sign in sees nothing.

### Acceptance criteria
- [ ] In the Instagram app (Android), tapping Sign in shows the dialog, and **Open in Chrome** opens the same URL in Chrome, where sign-in completes.
- [ ] In the Instagram app (iOS), the dialog shows the steps and **Copy link** copies the current URL.
- [ ] `signin_failed` reports `reason: in_app:instagram`. Google's `disallowed_useragent` page is never reached.
- [ ] Chrome, Safari, Samsung Internet, Telegram (Custom Tab) and Telegram iOS (SFSafariViewController) are unaffected.

Note: some Instagram builds ignore `intent://`. Copy link is the fallback that always works, so keep it visible on Android too.

## P0-4 — Short tagged links and referral hygiene

### Files affected
- `next.config.ts`, inside `redirects()`, **after** the `www` rule. That rule keeps the query on its 301, so `www.studynaksha.com/ig` also works.
- `src/constants/shortLinks.ts` (**new**, optional): the table below as data, so the config and a test share it.

```ts
// next.config.ts → redirects()
const UTM = (source: string, campaign: string, content?: string) =>
  `/?utm_source=${source}&utm_medium=social&utm_campaign=${campaign}` + (content ? `&utm_content=${content}` : "");

// 307 (permanent: false) so a target can change later without browsers caching it forever.
{ source: "/ig",          destination: UTM("instagram", "bio"),                permanent: false },
{ source: "/ig/:content", destination: UTM("instagram", "story", ":content"), permanent: false }, // /ig/percentile
{ source: "/tg",          destination: UTM("telegram", "channel"),             permanent: false },
{ source: "/tg/:content", destination: UTM("telegram", "post", ":content"),   permanent: false },
{ source: "/yt",          destination: UTM("youtube", "description"),          permanent: false },
{ source: "/wa",          destination: UTM("whatsapp", "share"),               permanent: false },
```
- Landing on `/` is deliberate: the home page explains the site, and it loads no Firebase, so it's fast in an in-app browser. For a story that is about a specific page, point the destination at that page instead, e.g. `/ig/percentile` → `/cat-prep/cat-score-vs-percentile?utm_…`.
- No route named `ig`, `tg`, `yt` or `wa` exists, and redirects run before the filesystem, so nothing collides.

### User actions (no code)
- Instagram bio link → `studynaksha.com/ig`. Telegram channel description and pinned post → `studynaksha.com/tg`. YouTube descriptions → `studynaksha.com/yt`.
- **GA4 → Admin → Data streams → Web → Configure tag settings → List unwanted referrals:** add `accounts.google.com`, so redirect sign-ins (P0-2) don't record Google as a referrer.

### Acceptance criteria
- [ ] `curl -sI https://studynaksha.com/ig` returns 307 with `location: /?utm_source=instagram&utm_medium=social&utm_campaign=bio`.
- [ ] Opening `/ig` shows up in GA4 Realtime → Traffic source as `instagram / social`, and the session's first `page_view` carries the UTMs in `page_location`.
- [ ] `/ig/test-reel` gives `utm_content=test-reel`.

---

## P1-1 — Google Identity Services (GIS) path
**Why:** the Firebase popup and redirect both need `apis.google.com/js/api.js` and the auth iframe, which is where `auth/internal-error` comes from. GIS (`https://accounts.google.com/gsi/client`) returns a Google ID token directly. On Android Chrome its One Tap prompt is a native FedCM account sheet: one tap, no new tab. Passing the token to `signInWithCredential(auth, GoogleAuthProvider.credential(idToken))` signs in to **the same Firebase user** (same Google `sub`), so no data moves.

**Files:** `src/app/cat-prep/lib/googleIdentity.ts` (**new**: script loader, `initialize`, `renderButton`, `prompt`), `src/config/env.ts` (optional `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID`), `SignInPanel.tsx` and `SignInModal.tsx` (render the GIS button. If GIS fails to load within 3 s, show the existing button, which goes through `signInWithGoogle`).

**Rules:** One Tap (`google.accounts.id.prompt()`) appears only on gate screens and after the P1-2 strip, **never on page load**. Set `auto_select: false`, `cancel_on_tap_outside: true`, `use_fedcm_for_prompt: true` and `context: "signin"`. Telemetry: `signin_completed` with `flow: gis`.

**Console:** the JavaScript origins from P0-1 step 3.

## P1-2 — "Keep your answers" strip in practice (the main honest ask)
Today the practice players keep answers in `localStorage` and never mention sign-in. A student on a phone loses everything if they switch device or clear the browser. Saying so at the right moment is useful, not a trick.

**Files:**
- `src/app/cat-prep/lib/usePracticeProgress.ts`: also return `isSignedIn` (it already tracks `uid`) and `answeredCount` (`Object.keys(progress.answers).length`).
- `src/app/cat-prep/components/KeepAnswersStrip.tsx` (**new**): an inline strip, not a modal.
- Render it in `QuestionPlayer.tsx`, `DilrPlayer.tsx`, `RcPlayer.tsx`, `PyqTopicSet.tsx` and `PyqPaperReader.tsx`, below the question currently shown.
- `analyticsEvents.ts`: `SIGN_IN_LOCATION.practiceStrip = "practice_strip"`, which replaces the unused `practice_gate`. `SignInModal`'s default is its only use, and nothing passes it.

**Behaviour:** shown when the user is signed out, `answeredCount >= 5` and the strip hasn't been dismissed for this set (`localStorage` key `sn_keep_strip:<storageKey>`). Copy: **"Your 5 answers are saved on this device only."** · "Sign in with Google to keep them on any phone or laptop, and to see them in your profile." · buttons **Keep my answers** / **Not now**. "Not now" hides it for that set for good. The strip appears again only at 20 answers, once.

**Acceptance:** with no sign-in, checking a 5th answer shows the strip; "Not now" hides it after a reload; signing in from it merges local answers (existing behaviour) and the strip disappears.

## P1-3 — Gate and modal copy
- `SignInModal.tsx`: the title is hard-coded as "Sign in to practice", but its only caller, the roadmap progress (`DetailsPanel`), is about saving progress. Add a `title` prop. In `DetailsPanel`, use **"Save your place in the syllabus"**, with the message "Mark topics as done and pick up where you left off on any device. Sign in with Google: one tap, no password, and we never post anything."
- `SignInPanel.tsx`: under the button, add one muted line that every gate shares: "Free. One tap with Google, no password. We never post anything or email you unless you opt in." That is true per C005, where email is opt-in.
- PYQ mock gate (`PyqMockPageClient.tsx`) reason: "Sit the full paper under exam timing. Your score, section split and estimated percentile are saved so you can review every answer. You get one attempt per paper; reading the paper is free without signing in, [open it here]." This links to `/cat-prep/pyq/<slug>`, so a student who doesn't want an account still has a path.

## P1-4 — Header value line
`Header.tsx`: render `<span className="hdr-auth-long">Sign in to save progress</span><span className="hdr-auth-short">Sign in</span>` and show the long one only at `min-width: 640px` (in `naksha.css`, next to the existing `max-width: 399px` header rules). On narrow phones the bar already overflows at 360 px, so mobile keeps "Sign in". The mobile ask is P1-2's job.

## P1-5 — Results-season page: CAT score vs percentile (estimated)

### Honest data position
IIMs do **not** publish a score-to-percentile table. Officially there are only individual scorecards and the press-release counts (registrations, test-takers, the number of 100 and 99.99 percentilers). Every table online is compiled from candidate-reported scorecards. So the page:
- uses **only** points the user has collected and can cite: candidate scorecards shared publicly (forum and Reddit posts, with links), for CAT 2023, 2024 and 2025. No coaching-institute tables are copied or named.
- shows **ranges**, not a single number. For a score it shows "In CAT 2023–2025, reported scorecards near this score were at about X–Y percentile."
- says plainly: CAT 2026's curve will differ; percentile is computed on the **scaled** score, which can differ from the raw score you calculate from the response sheet; this is an estimate, not a prediction or a guarantee.
- **does not** reuse `MODELLED_CURVE` in `catPercentiles.ts`. That curve is a shape, not data.

### Files
- `src/constants/catScorePercentile.ts` (**new**): the data, typed.
- `src/lib/catScorePercentile.ts` (**new**): pure `estimateRange(score, section?)`, which returns min/max across years by interpolating each year's points and returns `null` outside the data.
- `src/app/cat-prep/cat-score-vs-percentile/page.tsx` (**new**, server): SSR table per year (crawlable), method and caveats, FAQ, JSON-LD.
- `src/app/cat-prep/cat-score-vs-percentile/PercentileEstimator.tsx` (**new**, client): one number input (overall score; section tabs optional in v1) → range plus the "estimated" label.
- `src/app/cat-prep/cat-score-vs-percentile/opengraph-image.tsx` (**new**).
- `src/app/sitemap.ts`, `public/llms.txt`: add the URL. A link from `/cat-prep/how-to-prepare` and the home `SurfaceList`.
- `src/__tests__/catScorePercentile.test.ts` (**new**): monotonic per year, interpolation, out-of-range returns `null`.

```ts
// constants/catScorePercentile.ts
export type ScorePoint = { score: number; percentile: number; sourceUrl: string };
export type YearCurve = {
  year: 2023 | 2024 | 2025;
  section: "overall" | "VARC" | "DILR" | "QA";
  maxScore: number;            // that year's raw maximum (questions × 3); check per year, it changed
  points: ScorePoint[];         // ≥ 8 points per year, sorted by score, each with a public source
  note?: string;               // e.g. "scaled score as printed on the scorecard"
};
export const CAT_SCORE_PERCENTILE: YearCurve[] = [/* filled by hand from cited scorecards */];
export const DATA_AS_OF = "2026-12-28";
```

### SEO metadata
- Title: **"CAT Score vs Percentile 2026: Estimate From 2023–2025 Scorecards"** (59 characters).
- Description: "Enter your CAT score and see the percentile range candidates with similar scores got in 2023–2025. An estimate from public scorecards, not a prediction."
- Canonical `/cat-prep/cat-score-vs-percentile`. JSON-LD: `WebPage` + `BreadcrumbList` (Home > CAT Prep > Score vs percentile) + `FAQPage`. FAQ items: "What percentile is 100 marks in CAT?", "Is percentile based on raw or scaled score?", "Will CAT 2026's percentiles match last year's?" Each answer is built from the same data, so it can't drift from the table.
- Social share: P1-6 helper. The OG image says "CAT score → percentile · estimated from 2023–2025 scorecards".

### Effort (honest)
- Collecting and citing ≥ 8 points × 3 years for the overall score: **3–4 h of the user's time** (the agent can help find posts, but the user must check each one).
- Page, estimator, OG, tests and sitemap: **4–5 h**.
- **7–9 h total.** It needs to be live by ~30 Dec for Google to index it before results. If the data isn't ready, ship v1 with only the years that have ≥ 8 cited points.

Distribution fits the brief: an Instagram reel ("what did 90 marks get in past years?" with a range and "estimated"), plus the `/ig/percentile` link from P0-4.

## P1-6 — Social meta that survives page overrides
- `src/lib/socialMeta.ts` (**new**): `socialMeta({ title, description, path })` returns `{ openGraph: { type: "website", siteName: "StudyNaksha", locale: "en_IN", url, title, description }, twitter: { card: "summary_large_image", title, description } }`.
- Use it in the 14 files that set `openGraph`/`twitter` (`app/page.tsx`, `cat-prep/page.tsx`, the practice, PYQ and daily-dose pages, …). Images still come from each route's `opengraph-image.tsx`, which Next adds automatically.
- Acceptance: the live `/` and `/cat-prep` have `og:type`, `og:site_name`, `og:url` and `twitter:card=summary_large_image`. A unit test asserts the helper's keys.

---

## P2 items (short)
- **P2-1 JsonLd:** `src/app/components/JsonLd.tsx` takes `object | object[]` and renders one `<script>` per item. That one file fixes all seven array pages:
  ```tsx
  export function JsonLd({ data }: { data: object | object[] }) {
    const items = Array.isArray(data) ? data : [data];
    return <>{items.map((item, i) => (
      <script key={i} type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(item).replace(/</g, "\\u003c") }} />
    ))}</>;
  }
  ```
- **P2-2 MathJax:** in `src/app/layout.tsx`, change `mathjax@3` to `mathjax@3.2.2` (or the current 3.x). Pinned jsDelivr URLs are cached far longer than floating ones, and the main file and its autoloaded extensions then always come from the same version. Later, self-host by copying `node_modules/mathjax/es5` to `public/mathjax` in a `postbuild` script and setting `loader.paths.mathjax`. That removes the third-party dependency. It is also worth loading MathJax only on pages with math (not `/`).
- **P2-3 Error filter:** in `src/app/components/analytics.ts`, add `const IGNORED = [/^Object Not Found Matching Id:\d+/, /^Script error\.?$/]` and return early from `trackClientError` when one matches.
- **P2-4 Value before the ask:** let a signed-out visitor take today's Daily Dose. Store the attempt in `localStorage`. On the result screen, show "Sign in to save this score and start your streak". After sign-in, POST the stored attempt (the server re-scores it, as now). The same pattern can later apply to PYQ mocks. This needs an API path for a "claimed" attempt and a one-attempt-per-day check, so it doesn't fit this week (8–12 h).
- **P2-5 OG image:** `src/app/lib/ogImage.ts` + `src/app/opengraph-image.tsx`, in the reel style (dark grid, mono eyebrow, one big yellow line, e.g. "39 CAT papers · free"). Load the site fonts via `fetch` in the edge route.
- **P2-6 XAT:** no XAT content exists. XLRI doesn't publish past papers, and the copies online are memory-based papers on coaching sites, so don't host papers. If anything, one page, "XAT 2027 in two weeks: what your CAT prep already covers", that maps XAT's VA/RC, QA/DI and LR to existing practice sets and says plainly that Decision Making and the GK section aren't covered here. 2–3 h. Only worth it if the Instagram/Telegram plan has a slot for XAT.

---

## Out of scope
- Moving to a new Firebase project, or changing the project ID (C001 explains why).
- Firebase Hosting for `init.json`. The SDK doesn't need it when the config is passed in code.
- Any automatic popup, One Tap on page load, exit-intent modal or countdown. All are dark patterns under this brief.
- Changing the "No sign-up needed" positioning. It stays true: reading and practice never require an account.

## Test plan (P0 bundle)
- Unit: `inAppBrowser.test.ts` (UA table), `googleSignIn.test.ts` (flow choice; `popup-blocked` → redirect; `signInErrorMessage` mapping), and a `next.config` redirects test for the short links.
- Local: `npm run build && npx next start`. Desktop popup; DevTools device mode with touch → redirect (local `authDomain` is studynaksha.com, so this exercises the real proxy); Network request blocking on `apis.google.com` → blocker message.
- Production, after deploy: a non-test Google account on Android Chrome, iOS Safari, desktop Chrome and the Instagram in-app browser (open `studynaksha.com/ig` from a DM to yourself); `curl -sI` each short link; GA4 Realtime for `instagram / social` and `signin_completed` with `flow`.
- `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build` pass.
