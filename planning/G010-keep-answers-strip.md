# G010 — "Keep your answers": the practice players' one sign-in ask

## Goal
Practice is the most-used part of the site, and it never mentions sign-in. Answers live in `localStorage`, so a student who changes phone or clears the browser loses them. Saying so once they have done some work is useful, not a trick. Proposal: P1-2 in [GROW-W52-site-proposals.md](./GROW-W52-site-proposals.md).

## Behaviour
- An inline strip (not a modal, nothing on page load), shown when the visitor is **signed out** and has **checked 5 answers on this device**. The count covers all practice: quant, VARC, RC, DILR, PYQ by topic and past papers. A DILR or RC set has only 4–6 questions, so a per-set count would rarely reach 5.
- Copy: **"Your N checked answers are saved on this device only."** · "Sign in with Google to keep them on any phone or laptop and see them in your profile. One tap, no password, and we never post anything." · **Keep my answers** / **Not now**.
- One strip per page: the question lists of a paper (one per section) share the "last checked" question and the Not now state.
- **Not now** hides it until 20 checked answers; at 20 it shows once more, and Not now then hides it for good (`localStorage` key `sn_keep_answers_dismissed`).
- Where: after the solution in the RC and DILR players; above Previous/Next in the quant player (its question palette is pinned to the bottom of phones, so a fixed bar would cover it); under the question just checked in the PYQ lists (66-question papers).
- GA4: `signin_prompt_shown` and `signin_prompt_dismissed` (`prompt: keep_answers`, `stage`, `checked_count`); sign-in from the strip has `trigger_location: practice_strip`.

## The promise has to be true: answers now upload on sign-in
Before this change, answers given while signed out reached the account only the next time a question **in the same chapter** was answered while signed in. A chapter finished before signing in never got there. The sign-in sync (`hydrateLocalFromFirestore`, P011) now also uploads, chapter by chapter, **only the questions the account lacks**, so it never replaces an answer the account holds. It still reads the collection once, and uploads nothing when that read fails.

**Shared devices (found in code review):** signing out leaves the practice keys in `localStorage`. Without a guard, a second person signing in on the same phone would have the first person's answers copied into their account. The first account to sign in on a device now owns its answers (`localStorage` key `sn_practice_owner`), and bulk uploads go only into that account. Any other account still gets its own answers pulled down. (Answering a question while signed in to another account merges that chapter, as `persist()` always has.)

## Files affected
- `src/app/cat-prep/lib/practiceProgressStore.ts`: `countCheckedAnswers`; the sync uploads local-only answers.
- `src/app/cat-prep/lib/keepAnswersPrompt.ts` (**new**): the stage rule and `useKeepAnswersPrompt`.
- `src/app/cat-prep/components/practice/KeepAnswersStrip.tsx` (**new**).
- `QuestionPlayer.tsx`, `DilrPlayer.tsx`, `RcPlayer.tsx`, `PyqQuestionList.tsx` (PYQ by topic and the paper reader both use it).
- `src/constants/analyticsEvents.ts`: `signinPromptShown`, `signinPromptDismissed`, `SIGN_IN_LOCATION.practiceStrip`.
- `src/app/naksha-practice.css`: the strip.
- Tests: `keepAnswersPrompt.test.ts` (**new**), `practiceProgressHydration.test.ts` (upload cases).

## Acceptance criteria
- [ ] Signed out, checking a 5th answer shows the strip; not before.
- [ ] Not now hides it, including after a reload; it comes back once at 20.
- [ ] Keep my answers signs in (redirect on phones once G009 ships), the strip disappears, and the answers appear in Firestore under `users/<uid>/practiceProgress`, including chapters not opened since signing in.
- [ ] Signed-in users never see it.

## Test plan
- Unit: stage rule, the cross-chapter count, upload of only the missing questions, owner rule (no upload into a second account, which still gets its own pull), nothing uploaded when the read fails.
- Local (Playwright, 390 px, dev server): 5 real checks in a quant chapter show the strip only after the 5th; Not now survives a reload; GA events fire; no console errors. In a past paper, the strip appears under the question just checked, once across three sections, and Not now hides it page-wide.
- Staging: the same flow, then Keep my answers and check Firestore.
