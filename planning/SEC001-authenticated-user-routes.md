# SEC001 — Authenticate the user-scoped API routes

## Goal
Nine API routes read or write one user's data, and all nine take the user's id from the request instead of from a verified sign-in. Anyone who knows or guesses a Firebase uid can read that user's mock and daily-challenge results, analysis, activity, streak and mock trend, and can submit attempts as that user. The uid is the only check.

Only `/api/me/profile` is correct today: it calls `requireUser` and takes the uid from the verified token. This item applies the same pattern to the other nine and removes `uid` from their query strings and bodies, so the server never accepts an identity the caller supplies.

This is a live vulnerability, so it goes ahead of SEO009. It adds no dependency: `src/lib/verifyIdToken.ts` and `src/lib/requireUser.ts` already verify Firebase ID tokens without `firebase-admin`.

## The nine routes
| Route | Method | Today | After |
|---|---|---|---|
| `/api/pyq/progress` | GET | `?uid=` | token |
| `/api/pyq/mock/trend` | GET | `?uid=` | token |
| `/api/pyq/[paperSlug]/result` | GET | `?uid=` | token |
| `/api/pyq/[paperSlug]/analysis` | GET | `?uid=` | token |
| `/api/pyq/[paperSlug]/submit` | POST | `uid` in body | token |
| `/api/daily-challenge-result` | GET | `?uid=&date=` | token, `?date=` stays |
| `/api/daily-dose/streak` | GET | `?uid=` | token |
| `/api/profile/activity` | GET | `?uid=` | token |
| `/api/submit-attempt` | POST | `uid` in body | token |

The two writes matter most: with a known uid, `submit-attempt` and `pyq/[paperSlug]/submit` let anyone use up that user's single attempt for the day or the paper (the duplicate check then answers 409 to the real user) and put chosen answers in their history.

## Decisions
1. **Same pattern as `/api/me/profile`.** Each handler starts with `const auth = await requireUser(request); if ("response" in auth) return auth.response;` and uses `auth.user.uid`. A missing or invalid token gives 401, and keys that cannot be fetched give 503, both already handled by `requireUser`. The check runs before any body is parsed or any database read.
2. **The server ignores a supplied `uid`.** The query parameter and the body field are removed from the handlers and from the request-body types. They are not compared with the token: a mismatch check would only keep a field whose value is already known.
3. **Missing-parameter checks stay for everything else** (`date` format, `responses`, `totalTimeSeconds`), so a signed-in caller with a bad payload still gets 400.
4. **One client helper.** New `src/app/cat-prep/lib/authedFetch.ts`:
   - `bearerHeader(user: User)` returns `{ Authorization: "Bearer <idToken>" }`, using `getIdToken()`, which refreshes an expired token.
   - `authedFetch(input, init?)` calls `fetch` with that header for `auth.currentUser`, and throws `SignInRequiredError` when nobody is signed in, so callers never send an anonymous request by accident.
   - `meApi.ts` drops its private `authHeaders` and uses `bearerHeader`, so there is one way to attach the token.
5. **Call sites keep their signatures.** The stores and components that already have a `uid` keep taking it, because it still scopes the local-storage keys. They only stop sending it.
6. **Constants.** The Authorization scheme string `Bearer ` is used in `requireUser.ts` and the helper. It moves to one exported constant in `src/constants/` and both import it.
7. **A guard against the next route.** A test lists every `route.ts` under `src/app/api`. Each must be in `USER_ROUTES` (must reject a missing token) or in an explicit `PUBLIC_ROUTES` allowlist with a reason. A new route that is in neither fails the suite. A second check fails if any route file reads `searchParams.get("uid")` or destructures `uid` from a request body.
8. **Rollout.** The client and the routes ship together in one deploy. A tab that was open before the deploy still runs the old bundle and gets 401 on its next call until it reloads. Reads already fall back to "no data" on a non-OK response; the one place that does not is `DailyDoseStreakBanner`, which parses the body without checking `res.ok` and would show the error body as data. It is fixed here.

## Files affected
- `src/app/api/pyq/progress/route.ts`, `src/app/api/pyq/mock/trend/route.ts`, `src/app/api/pyq/[paperSlug]/result/route.ts`, `…/analysis/route.ts`, `…/submit/route.ts`, `src/app/api/daily-challenge-result/route.ts`, `src/app/api/daily-dose/streak/route.ts`, `src/app/api/profile/activity/route.ts`, `src/app/api/submit-attempt/route.ts` — `requireUser`, no `uid` input.
- `src/app/cat-prep/lib/authedFetch.ts` — **new**.
- `src/app/cat-prep/lib/meApi.ts` — use `bearerHeader`.
- `src/lib/requireUser.ts`, `src/constants/` — shared `Bearer ` constant.
- Client call sites, all switched to `authedFetch` with `uid` removed from the URL or body:
  - `src/app/cat-prep/lib/sectionedTestStore.ts` (the fallback fetch; the URLs built in `dailyChallengeStore.ts` and `pyqMockStore.ts` lose `uid`)
  - `src/app/cat-prep/lib/usePyqSolvedSummary.ts`
  - `src/app/cat-prep/components/DailyDoseStreakBanner.tsx` (also check `res.ok`)
  - `src/app/cat-prep/profile/ProfileDashboard.tsx` (activity and trend)
  - `src/app/cat-prep/pyq/[paperSlug]/analysis/PyqMockAnalysisPageClient.tsx` (analysis and trend)
  - `src/app/cat-prep/pyq/[paperSlug]/mock/PyqMockTestView.tsx` (submit and the 409 result fetch)
  - `src/app/cat-prep/daily-dose/challenge/components/TestView.tsx` (submit and the 409 result fetch)
- `src/__tests__/userRoutesAuth.test.ts` — **new**.
- `planning/00-index.md` — SEC001 row, added at the commit step.

## Acceptance criteria
- [ ] Each of the nine routes returns 401 with no `Authorization` header, with a malformed header, and with a token `verifyIdToken` rejects. It returns 503 when Google's keys cannot be fetched. In every one of these cases no database function is called.
- [ ] With a valid token for user A, each route queries with A's uid even when the request carries `?uid=B` or `"uid": "B"` in the body. B's data is never read or written.
- [ ] No route under `src/app/api` reads a `uid` from the query string or the request body. `grep -rn 'get("uid")' src/app/api` finds nothing.
- [ ] Every route under `src/app/api` is either authenticated or on the `PUBLIC_ROUTES` allowlist, and the suite fails for a route that is neither.
- [ ] No client call to a user-scoped route is made without the token, and none puts the uid in a URL or body.
- [ ] Signed in, every flow still works: daily challenge submit and the 409 reload of the stored result, PYQ mock submit and result, mock analysis, profile dashboard, streak banner, PYQ solved counts.
- [ ] Signed out, nothing calls the nine routes, and no page shows an error body as data.
- [ ] Lint, types, tests and build pass.

## Test plan
- **Unit (`userRoutesAuth.test.ts`):** the query modules (`pyqQueries`, `dailyQuizQueries`, `dailyDoseQueries`, `profileActivity`) are mocked, and `verifyIdToken` is mocked to return a user, throw `InvalidTokenError` or throw `KeysUnavailableError`, so the suite needs no Mongo and no Firebase. For each of the nine routes, build a `NextRequest` and assert the four cases from the criteria: no token, bad token, key outage, and "valid token plus a foreign uid in the URL or body". The assertions are on the status and on which uid the mocked query received. Then the allowlist guard and the `uid`-input scan from decision 7.
- **Unit (`authedFetch`):** header is attached, `SignInRequiredError` when signed out.
- **Local, signed in (`npm run dev`):** run the daily challenge to the end, reload the result page, open a PYQ mock and submit it, open its analysis, open the profile dashboard and the Daily Dose streak banner, and open the PYQ index. Watch the Network tab: every call to the nine routes carries `Authorization` and none carries a uid. Submit twice to see the 409 path still loads the stored result.
- **Local, signed out:** none of the nine routes is called, and the streak banner and PYQ index show their signed-out state.
- **Negative, by hand:** `curl http://localhost:3000/api/pyq/progress?uid=<any>` returns 401, not data.
- **After deploy:** the same `curl` against production returns 401, and `npm run smoke:crawl` (SEO006) still passes.

## Out of scope
- **Data already exposed.** The routes have been open since they shipped, and nothing logs who read what, so there is no way to tell whether any data was read. Whether to tell users is the owner's call, not this item's.
- **Firestore.** Syllabus completion and practice answers are read and written straight from the browser to Firestore (`users/<uid>/...`). Their protection is the Firestore security rules, which are not in this repo. They need a separate check in the Firebase console.
- **Admin and webhook routes** (`admin/email/inactive-segment`, `webhooks/resend`) are protected by a shared secret and a signature, not a user token, and are unchanged.
- **Public content routes**, including the practice solution routes that return answers by design.
- **Rate limiting,** and moving the identity check into a Next.js proxy or middleware.
- **Removing `uid` from the local-storage keys,** which only separate users sharing one browser.
