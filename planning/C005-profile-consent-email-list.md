# C005 — Profile details, updates consent and the Resend email list

## Goal

Sign-in today gives us a Google name and email and nothing else. We cannot tell a 2027 CAT
aspirant from a working professional browsing, and we have no lawful way to send anyone
periodic updates: nothing records anyone's permission.

After a user's first sign-in, a short **"Complete your profile"** step asks for name, target
exam, target year, current status and a WhatsApp number, with one **unticked** box to get
updates by email and on WhatsApp. The answers and a consent record (what was agreed, when,
where, the exact wording shown, and the WhatsApp number it covers) are stored in Mongo.
People who tick the box are added to a **Resend contact list**, and periodic emails are written and
sent as Resend Broadcasts from `updates.studynaksha.com`. An unsubscribe in Resend is
reported back by webhook and withdraws consent here.

There is no welcome email (user's decision, 2026-12-11). WhatsApp sending is a later item.

## Decisions

- **Server-verified identity.** Every existing API route trusts a `uid` sent by the browser.
  That is not acceptable for phone numbers and consent records. The new routes take the
  Firebase ID token as `Authorization: Bearer`. They verify its RS256 signature against
  Google's `securetoken` keys with Web Crypto, and check `aud`, `iss`, `exp`, `iat`,
  `auth_time`, `sub` and a verified email. No new dependency. The email comes from the token.
- **Key fetching** is shared (one in-flight request), refetches for an unknown `kid` at most
  once a minute, and falls back to cached keys if Google is unreachable. Failing to check a
  token returns 503, never 401.
- **Consent is opt-in, one box, provable.** The user asked for pre-ticked boxes; that is not
  valid consent under the DPDP Act 2023 ("clear affirmative action") or Meta's WhatsApp
  opt-in rules, so it is one unticked box (`UPDATES_CONSENT_TEXT`) with a line under it
  saying why it is worth ticking (`UPDATES_CONSENT_WHY`, not part of the consent text). It
  is stored per channel; each change appends `{ channel, granted, at, text, source,
  whatsapp }` to `consentLog`. Changing the number while ticked is logged as a new decision.
- **Buttons nudge towards ticking (user's decision).** In the setup dialog, "Not now"
  always, and Save until a valid number is entered and the box is ticked, look inactive
  (`data-weight="muted"`) but still work. I flagged that someone who ticks only because
  Save looked disabled has given weaker consent; the user chose it.
- **WhatsApp is required** (user's decision): an Indian mobile, stored as E.164. Students
  outside India can still press "Not now".
- **Skippable once.** "Not now", Escape and the backdrop record `skippedAt`, and the step is
  not shown again. Details can be added later on the Profile page.
- **A stale form can't overwrite consent.** A save carries the consent the form showed
  (`consentBasis`). If the stored consent differs (an unsubscribe, another tab), the API
  returns 409 and saves nothing. The Profile page reloads and says why; the setup dialog
  closes, because the profile was set up elsewhere.
- **A target year that has passed stays valid** for that profile, so a withdrawal is never
  blocked by a stale field. The year window turns over on IST dates.
- **Resend holds the email list.** Every save sets `emailListSyncPending`; the same request
  updates the contact by email (`PATCH /contacts/{email}`), creating it only for someone
  who opted in, so a person who said no never enters the list. A failed sync leaves the flag
  set, and the once-a-session check in the Header sends `retry_sync`. Contacts need a
  **Full access** API key.
- **Unsubscribe is Resend's.** Broadcasts carry `{{{RESEND_UNSUBSCRIBE_URL}}}`. Resend's
  `contact.updated` (with `unsubscribed: true`) and `contact.deleted` webhooks hit
  `/api/webhooks/resend`, verified with the Svix signature, and withdraw both channels
  (`source: email_unsubscribe`). A re-subscribe in Resend is not taken as consent; that only
  comes from the box on the site.
- **Sending from `updates.studynaksha.com`**, so complaints about marketing mail cannot hurt
  the main domain's reputation.
- **Mongo decides, Resend only hears decisions.** A save sends `unsubscribed` to Resend only
  when consent changed on the site (`emailListPendingUnsubscribed`); an ordinary save sends
  just the first name, so it can't undo an unsubscribe in Resend whose webhook was missed.
  Opting in also adds the contact to the broadcast segment (`RESEND_SEGMENT_ID`, the
  default "General"): a contact in no segment never receives a broadcast. Webhook
  withdrawals older than the person's latest decision on the site are ignored, since
  Resend retries can deliver them late. The sync runs in `after()`, from a fresh read.
- **Known gap:** if someone's Google account email changes, the old address stays a
  (subscribed) contact in Resend. Rare; remove it by hand if it comes up.
- **Unique index on `uid`** is created by the app on first use (non-fatally), and a
  duplicate-key race on upsert is retried once.

## Files Affected

- `src/constants/userProfile.ts` — **new**. Options, consent wording, sources, actions.
- `src/app/cat-prep/models/userProfile.ts` — **new**. Profile, consent and view types.
- `src/lib/userProfileInput.ts` — **new**. Validation shared by browser and API.
- `src/lib/verifyIdToken.ts`, `src/lib/requireUser.ts` — **new**. Server-side sign-in check.
- `src/lib/userProfileQueries.ts` — **new**. Mongo reads/writes, consent log, sync flag.
- `src/lib/email/resendContacts.ts` — **new**. Contact upsert/unsubscribe in Resend.
- `src/lib/email/verifyResendWebhook.ts` — **new**. Svix signature check.
- `src/app/api/me/profile/route.ts` — **new**. `GET`, and `PUT` save / skip / retry_sync.
- `src/app/api/webhooks/resend/route.ts` — **new**. Unsubscribes from Resend.
- `src/config/requireEnv.ts` — **new**. Shared required-env check; `env.ts` uses it.
- `src/lib/dateIST.ts` — `yearMonthIST`.
- `src/app/cat-prep/lib/meApi.ts`, `useProfileSetupPrompt.ts` — **new**. Client side.
- `src/app/cat-prep/components/ProfileForm.tsx`, `ProfileSetupModal.tsx` — **new**.
- `src/app/cat-prep/components/Header.tsx` — mounts the setup dialog.
- `src/app/cat-prep/profile/YourDetails.tsx` — **new**; `ProfileDashboard.tsx` renders it.
- `src/app/globals.css` — `.pform-*` classes and the muted button.
- `src/constants/routes.ts` — `PROFILE_PATH`, `ME_PROFILE_API_PATH`.
- `src/app/privacy/page.tsx`, `src/app/components/LegalPage.tsx` — policy text and date.
- `src/__tests__/userProfileInput.test.ts`, `verifyIdToken.test.ts`,
  `verifyResendWebhook.test.ts` — **new**.

## Environment (server only, no fallbacks)

| Var | Value |
|---|---|
| `RESEND_API_KEY` | Resend → API keys, **Full access** |
| `RESEND_WEBHOOK_SECRET` | Resend → Webhooks → the endpoint's signing secret (`whsec_…`) |
| `RESEND_SEGMENT_ID` | Resend → Audience → Segments → "General" (broadcasts go here) |

## One-time setup

1. Resend: add domain `updates.studynaksha.com`; add its DNS records in Hostinger.
2. Resend: Full access API key into `.env.local` and Vercel.
3. After deploy: Resend → Webhooks → endpoint `https://studynaksha.com/api/webhooks/resend`,
   events `contact.updated` and `contact.deleted`; its secret into Vercel.
4. Broadcasts: to the "General" segment, with no Topics (a topic opt-out isn't a full
   unsubscribe, so it would never reach the site); from `StudyNaksha <hello@updates.studynaksha.com>`, **Reply-To the contact
   Gmail** (`CONTACT_EMAIL`): the subdomain has no mailbox, so without it replies bounce.
   Footer link `{{{RESEND_UNSUBSCRIBE_URL}}}`.

## Acceptance Criteria

- [ ] A signed-in user with no profile sees the step once, on any page with the Header.
- [ ] Name is prefilled from Google. Name, exam, year, status and WhatsApp are required.
- [ ] The updates box starts unticked. Save and Not now look inactive until the number is
      valid and the box ticked; then Save lights up. Both always work.
- [ ] Save writes `user_profiles` with fields, `consents` and `consentLog`; "Not now" writes
      `skippedAt`; neither shows the step again.
- [ ] Ticked: the contact appears in Resend, subscribed. Unticked later: marked unsubscribed.
      Never ticked: no contact created.
- [ ] A Resend failure does not fail the save; the sync is retried on a later visit.
- [ ] `/api/me/profile` returns 401 without a valid token, and for a token from another
      Firebase project or an expired token.
- [ ] Unsubscribing from a broadcast turns consent off in Mongo with a log entry; a forged or
      stale webhook gets 401 and changes nothing.
- [ ] The privacy page describes the profile data, the opt-in updates and Resend.
- [ ] No secret reaches the client bundle; `npm test`, `npm run lint`, `npm run build` pass.

## Test Plan

- Unit: form validation, IST year window, token verification with real RS256 signatures,
  Svix webhook signatures (valid, tampered, other key, stale, rotated).
- Local: fresh account → dialog → save ticked → contact in Resend; untick on Profile page
  → contact unsubscribed; skip on a second account → no contact.
- Webhook: after deploy, unsubscribe from a test broadcast and check the Mongo log entry.
- `curl /api/me/profile` with no or a garbage bearer token → 401.

## Out of Scope

- WhatsApp sending (needs WhatsApp Business API and approved templates).
- Emailing the `waitlist` collection.
- Moving existing routes to token auth (they still trust `uid`; worth its own item).
