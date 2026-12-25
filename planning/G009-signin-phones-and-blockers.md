# G009 — Sign-in that works on phones, past blocked popups and past ad blockers

## Goal
Every sign-in button used Firebase's popup. On phones the popup is a new tab, and some browsers block or lose it. On desktop, an ad blocker or DNS filter that stops `apis.google.com/js/api.js` makes every try fail with `auth/internal-error` (2 users, 4 tries on 17 Dec). The user saw "Could not sign in. Please try again." for all of it, and GA got only the error code. Proposals P0-2 and P1-1 in [GROW-W52-site-proposals.md](./GROW-W52-site-proposals.md).

## Behaviour — which way each device goes
1. **An app's own browser** (Instagram, Telegram, LinkedIn…): the open-in-browser prompt (G008).
2. **Phones and tablets** (`pointer: coarse` and narrower than 1024 px): a **full-page redirect** to Google and back. Safe because `authDomain` is our own origin through the `/__/auth` proxy (Firebase's "redirect best practices", option 3).
3. **Desktop, with Google Identity Services loaded:** GIS's token popup (`accounts.google.com/gsi/client`), then `signInWithCredential(GoogleAuthProvider.credential(null, accessToken))`. GIS doesn't need `apis.google.com`, so it works where blockers stop Firebase's popup. It is the same Google account, so it is the same Firebase user.
4. **Desktop otherwise:** Firebase's popup, as before.
- **Blocked popup** (Firebase `auth/popup-blocked`, or GIS `popup_failed_to_open`): falls back to the redirect.
- **Back from a redirect:** the header calls `completeRedirectSignIn()` on every page. It does nothing unless this tab started a redirect (`sessionStorage` key `sn_signin_redirect`, which holds the button's `trigger_location`), so ordinary page loads make no request to Google.
- **The redirect isn't awaited.** Firebase's `signInWithRedirect` never resolves (the page leaves), so the button is told at once and is never left on "Signing in…" if the user comes Back from Google. A redirect that fails to start is reported and clears its marker (code review).
- **GIS runs only on origins the OAuth client lists**: the `SITE_URL` origin and `http://localhost:3000`. On Vercel previews and `*.vercel.app` aliases Google would show `origin_mismatch` in the popup, so they keep Firebase's popup (code review).
- **GIS outcomes:** a closed window or `access_denied` counts as dismissed (no message). Any other token error (`invalid_scope`, `unauthorized_client`…) is a failure, so setup faults aren't hidden. If Firebase refuses the GIS token, the user gets the generic message, not the blocker one.
- **GIS is opt-in:** it loads only when `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID` is set. The client is Firebase's auto-created web client (`630525201685-7k2p…`), and its Authorized JavaScript origins must include the site's origin. Probed on 23 Dec: `https://studynaksha.com` and `http://localhost:3000` are registered; `https://staging.studynaksha.com` is not. GIS is preloaded while the page is idle, only on desktops and only when signed out, because its popup has to open inside the click.

## Messages (`signInErrorMessage`)
| Failure | Shown |
|---|---|
| Closed Google's window, cancelled, redirect started, in-app prompt | nothing |
| `auth/internal-error` (blocked script) | "Sign-in was blocked before Google could load. An ad blocker, privacy extension or network filter usually does this. Allow apis.google.com, or try another browser." |
| `auth/network-request-failed` | "The connection dropped during sign-in. Please try again." |
| anything else | "Could not sign in. Please try again." |

## Telemetry
`signin_clicked`, `signin_completed` and `signin_failed` carry `flow` (`popup` · `redirect` · `gis` · `in_app`); `signin_failed` also carries the first 100 characters of the error `message`, and `fallback: redirect` when a blocked popup was followed by the redirect (so funnels can leave it out of real failures). Register `flow` and `message` as event-scoped custom dimensions in GA4. Add `accounts.google.com` to GA4's unwanted referrals, because redirect sign-ins come back from it.

## Files affected
- `src/app/cat-prep/lib/googleSignIn.ts`: flow choice, redirect + fallback, GIS path, `completeRedirectSignIn`, `preloadSignIn`, messages, telemetry.
- `src/app/cat-prep/lib/googleIdentity.ts` (**new**): GIS loader and token request (minimal local types; no new dependency).
- `src/app/cat-prep/components/Header.tsx`: finishes a redirect on mount; preloads GIS when idle and signed out.
- `src/config/env.ts`: optional `GOOGLE_OAUTH_CLIENT_ID`.
- `src/constants/analyticsEvents.ts`: `SIGN_IN_FLOW`.
- Tests: `googleSignIn.test.ts` (every flow, fallbacks, redirect completion, messages); `googleIdentity.test.ts` (**new**: origin gate, outcome mapping, a request that throws still settles); `usePracticeProgressHydration.test.ts` mocks the GIS module.

## Acceptance criteria
- [ ] Android Chrome and iOS Safari: Sign in goes to Google full-page, returns to the same URL signed in, and sends one `signin_completed` with `flow: redirect` and the original `trigger_location`.
- [x] Desktop with GIS on: Google's GIS window opens, and choosing an account signs in to the same Firebase user as before (`flow: gis`).
- [ ] Desktop with `apis.google.com` blocked (DevTools → Network request blocking): with GIS on, sign-in still works; with it off, the blocker message shows.
- [ ] A popup blocked by the browser falls back to the redirect.
- [ ] Closing Google's window shows no error.
- [ ] A normal page load with no pending redirect makes no request to `apis.google.com` or `/__/auth/iframe`.

## Rollout
1. Ship with `NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID` unset: phones get the redirect, and desktops keep Firebase's popup with the better messages.
2. One GIS sign-in on `localhost:3000` with the variable in `.env.local`, to confirm the token is accepted.
3. Set the variable in Vercel (Production; Preview only after adding `https://staging.studynaksha.com` to the client's JavaScript origins) and redeploy.

Done: steps 1 and 3 shipped on 23 Dec (release PR #96, then the variable in Vercel Production only, then a redeploy). Step 2 was replaced by a sign-in on production itself.

## Verification (23–25 Dec, production)
- **Desktop GIS:** signed out, `/cat-prep/pyq` loads `gsi/client`, and Sign in opens Google's "Sign in to continue to StudyNaksha" with the right client ID and `origin=https://studynaksha.com` (no `origin_mismatch`). The owner then signed in with a real account, with no error. `flow: gis` in GA4 is not confirmed, because the owner's Chrome blocks GA.
- **Phones:** in Playwright with Android and iOS user agents, Sign in leaves for Google's sign-in page in the same tab, and app browsers get the G008 prompt. A full round trip on a real phone (back signed in, one `signin_completed` with `flow: redirect`) is still the owner's check, so the first criterion stays open.
- **Fallbacks and messages** (blocked popup → redirect, a closed window shows nothing, the blocker message): covered by `googleSignIn.test.ts` and `googleIdentity.test.ts`, not yet tried by hand in a browser.
- GA4 has event dimensions for `flow` and `fallback` (`message` already existed), so the sign-in funnel can be split by flow.
