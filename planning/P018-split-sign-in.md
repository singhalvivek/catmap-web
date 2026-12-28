# P018 — Split sign-in: sign in on one half, see what an account unlocks on the other

## Goal
Asking for an account was a bare request: a Google button, a line of text, or (from the header, the Daily Dose card and the practice strip) Google's window with no explanation at all. Like Canva's sign-in, make every sign-in a two-part screen: the left half signs in, the right half shows what an account unlocks, as a slideshow of small live demos.

## Decisions (agreed 28 Dec 2026)
1. **Everywhere sign-in is asked.**
   - The header, Daily Dose card and practice "keep your answers" Sign in buttons open the split dialog instead of Google directly (one extra click, accepted).
   - The topic-marking popup (`SignInModal`) becomes the split dialog.
   - The full-page sign-in screens (`SignInPanel`, and `SignInGate` around it) use the same split layout on the page.
2. **Live mini-demos, not screenshots.** Each slide is a small animated demo built from the site's own components and styles, with sample data marked as an example: the Daily Dose streak, a PYQ mock score with section accuracy, syllabus lines filling, answers on two devices, the profile activity heatmap. They stay sharp, follow light and dark theme, and never go stale when a page changes.
3. **The first slide is what the reader was about to do** (`firstSlideFor(location)`):
   - mock, review and analysis pages → the mock slide;
   - Daily Dose and the header → the streak slide;
   - practice → devices;
   - topic marking → syllabus;
   - profile → activity.
4. **Motion.** Slides advance about every 4.5 s. A dot jumps to its slide, and a swipe moves between slides on touch. The slideshow pauses only for the pause button, keyboard focus inside it, or a hidden tab. It does not pause on mouse hover: people rest the cursor on it to watch, and on 28 Dec it looked broken standing still. With reduced motion the slides stay still and only the dots move between them.
5. **Phones.** The slideshow becomes a short strip above the sign-in half.
6. **Sign-in behaviour is unchanged.** One `useSignInAction` per screen: the same locations, busy state and error messages. The dialog closes on success and on the open-in-browser case, and otherwise stays open with the error (P017). It also closes itself whenever someone is signed in (another tab, a redirect), so it can never reopen by itself after a sign-out.
7. **Measure the extra click.** A new `signin_screen_shown` event, with `trigger_location` (the same key `signin_clicked` and `signin_completed` use) and `surface` (dialog or page), sits next to `signin_clicked` and `signin_completed`, so a drop in sign-ups from the extra click would show.
8. **No sign-in on top of a sign-in.** On a page that already shows the full-page sign-in, the header's Sign in scrolls to that page's Google button and focuses it, instead of opening a second sign-in over it.
9. **Phones put the button first.** On the mock page the paper summary used to push the Google button below the fold. Below 720px the actions come before the summary. The dialog locks page scroll while open.
10. **A closed Google window is a cancellation, not a failure.** It now sends `signin_cancelled` (same `trigger_location`, `flow`, `reason`) instead of `signin_failed`. Counted as failures, dismissals made sign-in look broken. The week of 22–28 Dec had 5 India "failures" and no real errors: 4 closed windows and 1 in-app browser. Bot traffic from the US made up the rest of the scare. The scoreboard script (`sf/products/studynaksha/scripts/ga-week.js`) now lists India failures only and separates closed windows and in-app browsers from real errors.
11. **Legal line.** "By continuing you agree to the Terms and Privacy Policy", linking `/terms` and `/privacy`.

## Files
- New: `components/signin/featureSlides.ts` (slide ids, first slide by location), `components/signin/FeatureSlideshow.tsx` and `components/signin/slides/`, `components/signin/SignInSplit.tsx`, `components/signin/SignInDialog.tsx`, `components/signin/signInScreen.ts` (the dialog prompts per place, and the outcome handling), `src/app/naksha-signin.css`, `src/app/naksha-slides.css`.
- Removed: `SignInModal.tsx`. `details/DetailsPanel.tsx` renders `SignInDialog` with the topic-marking prompt instead.
- Changed:
  - `SignInPanel.tsx`: now the page variant, with new `location` and `signing` props.
  - `SignInGate.tsx`.
  - The six pages that use them: each passes `location` and `signing`, and keeps its own `useSignInAction`.
  - `Header.tsx`, `DailyChallengeCard.tsx` and `practice/KeepAnswersStrip.tsx`: their buttons open the dialog.
  - `src/constants/analyticsEvents.ts`: `signinScreenShown` and `SIGN_IN_SURFACE`.
  - `src/app/layout.tsx`: the style imports.
  - `globals.css`, `naksha-daily.css`, `naksha-practice.css`: error rules that are no longer used.

## Acceptance criteria
- Every Sign in button and sign-in page shows the split screen, the dialog over the page and the page variant inline, with the slideshow opening on the slide for that place.
- Signing in from it works exactly as before; failures show the same messages; the open-in-browser prompt still takes over inside in-app browsers.
- Desktop: two halves side by side. At 360px wide, the slide strip sits above the sign-in half, nothing overflows, and the Google button stays visible without scrolling in the dialog.
- Light and dark theme both read well; keyboard users can tab through, Escape closes the dialog, and focus stays inside it; reduced motion stops the animation and auto-advance.
- `signin_screen_shown` fires once per showing, with location and surface.

## Test plan
- Unit: the slide rotation (start, next, wrap, pause), the heading and reason per location, the dialog's outcome handling, and `firstSlideFor` for every location.
- `npx tsc --noEmit -p .`, eslint on changed files, `npx vitest run`.
- Local dev in a browser: each entry point at desktop and 360px, light and dark, with reduced motion; a first-time-visitor walkthrough by an independent agent.
- Independent code review before merging.

## Checked: Firebase Dynamic Links shutdown notice (28 Dec 2026)
The Firebase console warns that email link sign-in for mobile apps and Cordova OAuth for web apps stop working once Dynamic Links shuts down. StudyNaksha uses neither:
- Sign-in is Google only (`src/app/cat-prep/lib/googleSignIn.ts`). On desktop, a Google Identity Services token goes to `signInWithCredential`, falling back to `signInWithPopup`. On phones it uses `signInWithRedirect` and `getRedirectResult`. All of these are standard web flows that don't depend on Dynamic Links.
- Nothing calls `sendSignInLinkToEmail`, `isSignInWithEmailLink` or `signInWithEmailLink`. There is no Cordova, Capacitor or native app, and nothing imports `firebase/dynamic-links` or uses `page.link`.

No code change is needed. The notice is shown for every project. If the Email link (passwordless) provider is switched on under Authentication → Sign-in method, it is unused and can be turned off. That is a console setting for the project owner.
