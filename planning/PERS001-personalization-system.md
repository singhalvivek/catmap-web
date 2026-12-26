# PERS001 — Personalization system: today's plan, learner model, reminders

Status: 🔄 v1 core built on branch `feat/pers001-p0-answer-log` (2026-12-25): P0, P1, P2a and P2b, minus the parts listed under "Not in this build". Open decisions are listed at the end.

## Goal

StudyNaksha has plenty of questions: 3,916 real CAT questions (cracku PYQ), about 660 percentyl
practice questions, indiabix, and the daily challenge. But the student still does all the
deciding: which section, which topic, how many questions, when to come back. Most students
don't decide, so they don't come back.

The goal is to take the effort off the student:

1. **Open the site, press one button.** The site already knows what you should do today and why.
2. **The site comes to you.** A reminder at the hour you choose, which opens straight into the
   first question. No menu, no choosing.
3. **It gets better as you use it.** Every answer updates what the site thinks you know.

It works on the current stack and stays ready for an app later: the app is just another client
of the same APIs.

## Principles (proposed, following A001's decisions)

- **Deterministic, no LLM.** Mastery is arithmetic, the plan is rules, messages are templates
  filled with numbers. No model cost, no latency, and every "why" can be explained.
- **Every recommendation says why.** "Probability: 4 of your last 10 right, and it's worth about
  3 marks a paper." If we can't write the why, we don't recommend it.
- **One tap to the work.** Every card, push and email links to the exact question set, never to
  a page where the student has to choose again.
- **Reminders are a service, not marketing.** They need their own consent ("study reminders"),
  separate from the "updates" email list (C005), are capped, and stop when ignored.
- **Only questions we may show.** The plan picks from the banks the site already serves. The
  scraped Career Launcher bank stays a source of difficulty stats (A001 `question_stats`), not
  content.

## What exists today (audited 2026-12-25)

| Piece | Where | Useful for |
|---|---|---|
| Profile: target exam, year, status, WhatsApp, consents | Mongo `user_profiles` (C005) | Exam date, phase, channels |
| `lastSeenAt` + "inactive 14+ days" segment | C006, `/api/admin/email/inactive-segment` | Win-back |
| Practice answers (answer + correct key, **no timing**) | Firestore + localStorage (`practiceProgressStore`) | Topic accuracy |
| PYQ mock attempts, with responses + timings | Mongo `pyq_attempts`, analysis block (A001) | Pace, topic accuracy |
| PYQ topic practice sessions | `pyq_practice_sessions` | Topic accuracy |
| Daily challenge attempts | Mongo `quiz_attempts` | Habit, streak |
| Crowd difficulty per question | Mongo `question_stats` (A001) | Question difficulty |
| Syllabus weightage | `/cat-prep/syllabus-weightage` | Which topics matter most |
| Resend (email), GA4, Telegram bot, Firebase | already set up | Delivery, measurement |

**The gap:** answers are spread over three stores, practice answers have no time, and topics are
named differently in each bank. There is no per-user model of what the student knows.

## Architecture: five layers

```
 1. SIGNALS        every answer, from every player  ──►  answer_log (one write path)
                                                             │
 2. LEARNER MODEL  per-topic ability, mistakes due,  ◄───────┘   (updated on each submit)
                   pace, habit, coverage             ──►  learner_state (one doc per user)
                                                             │
 3. PLANNER        rules: time budget × exam phase × ◄───────┘   (built on first visit of the day)
                   weak topics × reviews due         ──►  daily_plans
                                                             │
 4. SURFACES       "Today" card on home, My topics,  ◄───────┤
                   one-tap player, weekly report             │
                                                             │
 5. REMINDERS      hourly rules: who, which channel, ◄───────┘
                   which message, caps, quiet hours  ──►  push / Telegram / email, reminder_log
```

Layers 1–4 need no scheduler: the model updates when an answer is submitted, and the plan is built
the first time the student opens the site that day. Only layer 5 needs something that runs on a
clock (see "Scheduler").

## Layer 1 — Signals: one answer log

Every player (practice, PYQ topic sets, PYQ mocks, daily challenge, sectionals) calls one server
function on check or submit:

```
answer_log: { uid, qid, bank, topicKey, section, correct, given, timeSec,
              source: "practice"|"pyq_topic"|"pyq_mock"|"daily", at }
```

- **Timing:** practice players start sending `timeSec` (time from showing the question to
  pressing Check). Mocks already record it.
- **Signed out:** answers stay in localStorage as today; on sign-in they upload (G010 already
  does this for practice), so nothing is lost.
- **Backfill:** one script replays Firestore practice answers, `pyq_attempts`,
  `pyq_practice_sessions` and `quiz_attempts` into the log (old practice answers get no time).
- **Size:** about 150 bytes per answer. If Atlas is on the free 512 MB tier, give the raw log a
  180-day TTL. The learner state (layer 2) is small and kept forever, so nothing important is lost.

**Topic map.** One list of about 60 topic keys (e.g. `qa.probability`, `varc.rc`,
`dilr.games-tournaments`), plus a hand dictionary that maps every bank's topic string onto it.
A001 already normalises CL topics; this extends that to cracku, percentyl and indiabix. Without
it nothing below works, so it comes first.

## Layer 2 — Learner model

One `learner_state` doc per user, updated on each submit:

**a. Topic ability (Elo/Rasch, the same maths as the local trainer in `careerlauncher-mocks`).**

- Question difficulty `b` comes from `question_stats`: `b = −logit(crowdAccuracy)`. With no stats,
  use the Easy/Medium/Hard tag (−1 / 0 / +1). With nothing at all, use 0.
- Chance the student gets it right: `P = 1 / (1 + e^−(θ − b))`.
- After each answer: `θ ← θ + K·(correct − P)`, with K = 0.4 for the first 20 answers in a topic
  and 0.15 after that.
- Shown to the student as a label, not a number: **Not started** (< 5 answers), **Weak**,
  **Getting there**, **Strong**, based on P for a medium question (< 45 %, 45–70 %, > 70 %).

**b. Mistakes due (spaced review).** Every wrong answer, and every right answer that took more than
twice the crowd time, becomes a review card. Cards come back after 1, 3, 7 and 21 days. Right on
review moves the card up a step; wrong sends it back to day 1. A review shows the same question
first and a similar one (same topic, similar `b`) on later steps, so the student can't just
remember the answer.

**c. Pace.** Median `timeSec` per section, compared with the crowd's `avgTimeSec`.

**d. Habit.** Days active in the last 14, the current streak, and the hour the student usually
studies (most common answer hour, IST). That hour becomes the default reminder time.

**e. Coverage.** High-weight topics with no answers yet.

## Layer 3a — Goal engine: deciding WHAT to prepare

The daily planner (3b) decides what to do today. The goal engine decides what is worth preparing
at all. It works backwards from the student's target, like this:

```
target percentile ─► marks needed (total + each section) ─► gap vs where you are now
   ─► split the gap across sections (cheapest marks first, never below a section minimum)
   ─► pick topics in each section by marks per hour ─► Must / Bonus / Skip list
   ─► check it fits the hours left before the exam ─► re-check every week
```

### Inputs (onboarding, editable any time)

- **Target:** **v1: a target percentile only** (the student types it, e.g. 95). College clusters
  and profile-based targets are **v2** (decided 2026-12-25; both are described below so v2 is
  ready to build).
- **Strategy:** *Score from my best chapters* (selective), *Prepare everything*, or *You decide*
  (the default: selective until the target plus a safety buffer is covered, then widen).
- **Daily time** and **exam date** → hours left.
- **Where you are now:** the latest mocks and sectionals; otherwise the diagnostic; otherwise
  the student's own rating per section.

### v2 — College clusters (instead of a list of every college)

*Not in v1.* In v1 the student enters a percentile and the engine starts from step 1.

The student picks one cluster, or types a percentile. Each cluster stores a **target band**
(the overall percentile that usually gets calls, general category) and the **section minimums**
that the strictest college in it sets. The planner aims at the top of the band plus the buffer,
and lifts every section to the cluster's minimum.

| Cluster | Colleges | Target band (general, draft) |
|---|---|---|
| **ABC** | IIM Ahmedabad, IIM Bangalore, IIM Calcutta | 99+ |
| **BLACKI** | IIM Bangalore, Lucknow, Ahmedabad, Calcutta, Kozhikode, Indore | 98.5–99.5 |
| **FMS · IIM Mumbai · top IIT schools** | FMS Delhi, IIM Mumbai (ex-NITIE), SJMSOM IIT Bombay, DMS IIT Delhi | 97–99 |
| **SPJIMR · MDI · IIM Shillong** | SPJIMR Mumbai, MDI Gurgaon, IIM Shillong, newer-old IIMs (Udaipur, Trichy, Raipur, Ranchi, Kashipur) | 94–98 |
| **New IIMs (CAP) + strong private** | IIM Rohtak, Nagpur, Visakhapatnam, Bodh Gaya, Jammu, Sambalpur, Sirmaur, Amritsar; IMT Ghaziabad, IMI Delhi, Great Lakes | 88–95 |
| **Good B-schools** | TAPMI, K J Somaiya, IFMR, and similar | 80–90 |

**These bands are drafts written from memory and must be checked before launch.** Every year,
each band and minimum gets rebuilt from the colleges' published admission policies and recent
call reports, with a `source` and `verifiedFor: <admission year>` on each cluster. They live in
one constants file (`collegeClusters.ts`), so a yearly update is one PR.

### v2 — Profile-adjusted targets

*Not in v1.* Comes with clusters in v2.

The table above is for one profile only. A cluster's real target changes with the student's
profile, because IIMs shortlist on a **composite score**: CAT plus academics (10th, 12th,
graduation), work experience, and diversity points (gender, non-engineering background), with
**separate, lower cutoffs per reserved category**. So the target is looked up per profile, not
per cluster.

**Profile fields, all optional:**

| Field | Values | Why it changes the target |
|---|---|---|
| Category | General, EWS, NC-OBC, SC, ST, PwD | Separate cutoffs per category |
| Gender | Female, male, transgender | Gender diversity points at several IIMs |
| Background | Engineering, non-engineering (commerce, arts, science, other) | Academic diversity points; "engineer" is the most crowded group |
| Academics | 10th %, 12th %, graduation % → strong / average / weak band | Weighted in most composites; weak marks must be made up with a higher CAT score |
| Work experience | 0, under 1 year, 1–2 years, 2–3 years, 3+ years | Scored at some colleges, capped or neutral at others |

**How the target is set:**

1. **Profile bands:** each cluster stores its target band for the strictest profile
   (general-category male engineer, the default), plus adjustments by category, gender and
   background, and up or down steps for weak or strong academics and for work experience.
   The target is the base band plus the adjustments, then the buffer.
2. **Composite calculators, for the top clusters:** for the colleges in ABC and BLACKI (and FMS),
   encode each college's published shortlisting formula, from its yearly admission policy.
   Compute the CAT percentile this student needs at each college; the cluster target is the
   percentile that clears most colleges in it. More accurate, but one more formula to update
   every year per college.

**What the student sees:** "For your profile (NC-OBC, non-engineer, 2 years' work experience),
BLACKI usually needs about X. Your plan aims at X + buffer." Where it helps, the profile also says
which colleges suit it: "IIM B and IIM K give weight to work experience; IIM A weighs academics
more."

**Rules for this data:**

- **No profile means the strictest profile.** We aim at the general-category male engineer band
  and say so, so we never under-target someone.
- **Purpose-limited consent:** "used only to set your target". It is never used for marketing
  segments, emails or ads. Category and PwD are sensitive, so they get their own checkbox, are
  logged like C005 consents, and can be deleted from the profile page at any time.
- Stored in `user_profiles.targetProfile`, separate from the marketing fields.
- **Same yearly check as the bands:** every adjustment and formula carries `source` and
  `verifiedFor`. None of the numbers ship until they're checked against published admission
  policies and call reports.

### Step 1 — Target → marks

A score→percentile table gives the total net marks needed. Section minimums (sectional cutoffs)
make sure no section can be left near zero. Add a buffer of about 10 %, because papers and slots
vary. *Needs:* the published CAT score→percentile tables. `catPercentiles.ts` currently has only
a modelled curve (`PUBLISHED` is empty), and the curve must be filled with published tables before
this goes live, or every target will be wrong.

### Step 2 — Split the gap across sections

Gap = target marks − current expected marks (from recent mocks). Rules:

1. First, lift every section to its minimum. This part isn't optional.
2. Put the remaining gap where marks are cheapest for this student. A student strong in VARC
   and weak in QA takes QA only to its minimum and lets VARC and DILR carry the rest.
3. Translate marks into attempts and accuracy, because the student acts on those: "QA: 18 marks
   = about 7 attempts at 85 % accuracy" (+3 right, −1 wrong MCQ, no negative on TITA).

### Step 3 — Pick topics by marks per hour (quant and DILR)

For each topic:

- **Value** = questions it usually brings per paper (counted from the 3,916 real CAT questions in
  `cracku_pyq_*`) × the share of them that are easy or medium (`question_stats`) × the accuracy
  this student can reach.
- **Cost** = hours to bring it from the student's current level to reliable. Start from a hand
  table of hours per chapter, scaled by how far the student is from reliable, and add any
  chapters it builds on that aren't done yet: Percentages before Profit & Loss and interest, and
  Ratios before Mixtures and Time-Speed-Distance. Later, learn real hours from our own users'
  logs.

Sort by value ÷ cost and take topics until the section's marks target plus the buffer is covered:

- **Must:** the topics that cover the target. The planner spends most of its time here.
- **Bonus:** the next two or three. Only when ahead of schedule.
- **Skip:** everything else, with one short "recognise and skip" session each, so in the exam
  the student spots these questions in seconds and moves on instead of sinking 6 minutes into one.

*Prepare everything* uses the same order, but nothing goes to Skip. Time is spread by weightage,
and the feasibility check (step 5) decides whether that's realistic.

### Step 4 — VARC is skills, not chapters

VARC can't be chosen chapter by chapter, so its units are **question types** (RC inference, main
idea, tone; parajumble, odd sentence, summary) and **passage genres**. Track accuracy and time per
type, then pick the lever:

- **Low accuracy** (< 60 % on RC questions): untimed sets, then a review of why each wrong option
  was wrong.
- **Accurate but slow:** timed passages, and practice choosing which 3 of 4 passages to attempt.
- **VA types:** put effort into the types with the best marks per minute. TITA parajumbles carry
  no negative marking.
- **One RC every day in every strategy.** VARC rises slowly (weeks, not days), and the plan says
  so, so the student doesn't quit at week 2.

### Step 5 — Does it fit the time left?

Hours needed (sum of Must costs + mocks + reviews) are compared with hours available (days left ×
daily time). If they don't fit, the site says so and offers concrete options with numbers: "Not
enough time for 95 at 1 h/day. Options: 1.5 h/day; or aim for 90; or switch to selective, which
needs 140 h instead of 260 h."

### Step 6 — Stuck at the same score: diagnose before prescribing

Use the last 3 or more mocks (the A001 analysis block). Each pattern gets a different fix:

| Pattern in mocks | Diagnosis | Plan change |
|---|---|---|
| Many attempts, accuracy < 70 % | Negatives are eating marks | Fewer attempts, skip rules, "which to leave" drills (A001 Ideal Net shows the marks lost) |
| Accuracy > 85 %, few attempts | Speed | Timed sets, first-pass practice |
| Easy questions left, hard ones attempted | Question selection | Scan-first and 2-pass drills on real papers |
| The same topics wrong in every mock | Knowledge gap | That topic goes back into Must |
| Good in sectionals, drops in full mocks | Stamina or section order | More full mocks, same order every time |
| Wrong on questions the crowd gets 80 %+ right | Careless errors | Error log + slow-check habit on easy questions |

Apply one fix at a time, check it after the next 2 mocks, and move to the next lever if nothing
changed.

### Step 7 — Re-plan every week

New mocks update the current marks and the gap. A topic still not improving after 1.5× its hour
budget is cut (stop-loss) and the next one is pulled in. A topic that reaches reliable drops to
maintenance (reviews only).

### Data the goal engine needs (new)

| Data | Source | Status |
|---|---|---|
| Score→percentile tables, total and per section | Published CAT data | Missing (only a modelled curve) |
| Section minimums per target / college | Published cutoffs | Missing |
| Questions per paper and difficulty, per topic | 3,916 `cracku_pyq_*` questions + `question_stats` | Computable now |
| Hours per topic + prerequisites | Hand table, then learned from our logs | Missing |

## Layer 3b — Planner: "Today"

Inputs: daily time (asked once at onboarding: 15 / 30 / 60 / 90 min), days to the exam, and the
learner state.

**Phase by days to exam:**

| Phase | Days left | Mix |
|---|---|---|
| Build | > 120 | Coverage + weak topics, short daily sets |
| Sharpen | 120–45 | Weak topics + a sectional each week |
| Mock | < 45 | 2 mocks a week, analysis (A001), reviews |

**A 30-minute day in the Build phase:**

1. **Reviews due:** up to a quarter of the time, oldest first.
2. **Weak-topic drill:** the topic with the highest `weightage × (1 − P) × (days since last
   practised, capped)`. Unseen questions the student has a 55–75 % chance of getting right: hard
   enough to learn from, easy enough not to give up.
3. **One VARC passage**, every day, because reading only improves with daily practice.
4. **Sunday:** a sectional, or a mock in the Mock phase.

Each item has a time estimate (crowd `avgTimeSec`, else 2.5 min per QA question, 12 min per RC
set, 15 min per DILR set) and a one-line why. The plan is saved in `daily_plans`
`{ uid, dateIST, items[], done[] }` so the reminder knows whether today is done.

**Day one (decided 2026-12-25): a starting mock.**

Onboarding asks for the target percentile (clusters come in v2), strategy, daily time, and reminder time
and channel; exam year is already in the profile. Then it asks for a starting mock, in whichever
format the student can manage:

| Format | Time | What the plan learns | Use when |
|---|---|---|---|
| **Full mock** | 2 h (3 × 40 min) | Real score, percentile, all three sections under real pressure, stamina, section order | The student has 2 hours now |
| **Same mock, one section at a time** | 3 × 40 min, any days | The same, minus stamina. The plan starts after the first section and sharpens after each | The student can't sit for 2 hours |
| **1-hour check** | 3 × 20 min | An estimate per section and a first read on the main topics | Default for new users: low effort, still enough to plan |
| Skip for now | 0 | Self-rating only. The plan is marked *rough* | Never pushed twice in a row |

- **Real CAT papers, not invented ones.** The full and sectional formats use a past CAT paper
  from the existing PYQ mock player, so the percentile comes from that year's published table.
  Choose a paper the student hasn't already practised (checked against `answer_log`), otherwise
  the score is inflated.
- **The 1-hour check** is built from PYQ questions with known difficulty (`question_stats`):
  QA about 8 questions spread over the highest-value topics; DILR 2 sets (one LR, one DI);
  VARC 1 RC passage + 4 VA questions. The Rasch model (layer 2) turns the answers into θ per
  section and a predicted section score. Topics it didn't touch stay *Not started* until practice
  fills them in.
- **Plan confidence** is shown and rises with data: *rough* (self-rating), *good* (1-hour check
  or one section), *sharp* (a full mock or all three sections). A student on *rough* or *good*
  gets one nudge to take the full mock within 2 weeks. It's the single most useful thing they can
  give the planner.
- Every later mock updates the plan in the same way (step 7), so the starting mock is only the
  first data point.

## Layer 4 — Surfaces

- **Today card** at the top of home and `/cat-prep`: "Today · 28 min · 4 mistakes due ·
  Probability drill · 1 RC". One **Start** button runs the whole plan in sequence.
- **My topics:** every topic with its label, trend arrow and "practise this" button, grouped by
  section and ordered by weightage.
- **After each set:** "Probability: Weak → Getting there". This is the reward that brings people
  back.
- **Weekly report** (email, Sunday): what moved, what's next week, streak. Built from the same
  numbers.

## Layer 5 — Reminders

### Channels, cheapest first

| Channel | Cost | Reach | Notes |
|---|---|---|---|
| Web push (Firebase Cloud Messaging) | Free | Android Chrome; iPhone only once the site is added to the Home Screen (iOS 16.4+) | Needs a service worker. The same token system works in an app later. |
| Telegram bot | Free | Anyone with Telegram | "Get reminders on Telegram" opens `t.me/<bot>?start=<token>`, which links the chat. Use a separate bot from the channel poster. |
| Email (Resend, single sends) | Free tier is small (check the current daily/monthly limits) | Everyone signed in | Best for the weekly report, not daily nudges. |
| WhatsApp (Meta Cloud API) | Paid per template message; needs business verification and approved templates | Highest open rates in India | Phase 4, once the free channels show reminders bring people back. Numbers are already collected. |

### Triggers (rules checked every hour)

| Trigger | When | Example message |
|---|---|---|
| Daily nudge | At the chosen hour, if today's plan isn't started | "22 min today: 4 mistakes due + a Probability set" |
| Streak saver | 9 pm IST, streak ≥ 3 and nothing done today | "Your 6-day streak ends at midnight. One RC keeps it." |
| Reviews piling up | 10 or more cards due | "10 questions you got wrong are due for another try" |
| Weekly report | Sunday morning, email | "This week: Probability Weak → Getting there. Next: TSD." |
| Win-back | Inactive 3, 7, then 14 days, then stop | "Your plan is waiting: 15 min, starting with Ratios" |
| Exam milestones | Fixed dates (registration, mock phase start) | "45 days left: switching your plan to mocks" |

### Guardrails

- At most **1 push or Telegram message a day** and **1 email a week** by default.
- No messages between 10:30 pm and 7:30 am IST.
- Skip if the student was active in the last 2 hours.
- After **3 ignored reminders in a row**, drop to weekly and ask whether to keep going.
- Every message opens the exact item, tagged with UTM and a reminder id for measurement.
- One-tap "stop reminders" on every message, and a preferences page (channel, hour, which
  triggers).
- Consent per channel for the purpose "study reminders", logged like C005.
- `reminder_log { uid, trigger, channel, dateIST, sentAt, clickedAt }` with a unique key on
  `uid + trigger + dateIST`, so a retried run never sends twice.

### Scheduler (needs a decision: A001 said "no cron")

The plan and the model need no scheduler; reminders do. Options:

1. **GitHub Actions on a schedule (recommended):** an hourly workflow calls
   `/api/admin/reminders/run` with a secret, the same pattern as C006's `ADMIN_SYNC_SECRET`.
   Free, no new service. Runs can start a few minutes late, which is fine for reminders. On a
   private repo, hourly runs use about 720 of the 2,000 free minutes a month.
2. **Vercel Cron:** simplest, but the free plan limits how often a job may run (check the current
   rules); hourly may need the paid plan.
3. **Charlie dashboard:** no, because it only runs while the PC is on.

Each run finds users whose reminder hour is now, who have consent, and who haven't done today's
plan. It sends, then writes `reminder_log`.

## Measuring whether it works

- **Holdout:** 10 % of eligible users get the plan but no reminders. Compare their 7-day return
  rate with everyone else's. This is the only clean answer to "do reminders work?".
- **Numbers to watch:** Today card start rate, plan completion rate, D1 / D7 / D30 return,
  reminder click rate by channel and trigger, stop-reminder rate, and topics moved up a level per
  week.
- GA4 events (constants, per CLAUDE.md): `plan_shown`, `plan_started`, `plan_item_done`,
  `plan_completed`, `reminder_sent`, `reminder_clicked`, `reminder_stopped`, `topic_level_up`.

## Ready for an app

Everything lives on the server behind JSON APIs: `/api/me/plan`, `/api/me/topics`,
`/api/me/reviews`, `/api/me/reminder-prefs`, `/api/answers`. An app (or a PWA first: installable,
with push on iPhone once installed) only adds a client and a push token. No logic moves.

## Phases

Each phase is its own spec and branch, following the CLAUDE.md workflow.

| # | Phase | What ships | Done when |
|---|---|---|---|
| P0 | Foundation | Topic map, `answer_log` write path in every player, practice timing, backfill script | Every answer on the site lands in one place with a topic and a time |
| P1 | Learner model + My topics | `learner_state` updated on submit, My topics page | A student sees their weak topics after about 30 answers |
| P2a | Goal engine (v1) | Published percentile tables, topic value table from PYQ, hours table, onboarding (target percentile, strategy), starting mock in 3 formats, Must/Bonus/Skip list, feasibility check | A student who enters "95, weak in QA, 1 h/day" gets a topic list with marks and hours that add up |
| P2b | Today plan | Planner, Today card, one-tap run, review cards | Home shows a plan; Start runs it end to end with no choosing |
| P3 | Reminders v1 | Web push + Telegram + weekly email, preferences page, scheduler, `reminder_log`, holdout | Reminders go out at the chosen hour, respect the caps, and clicks are measured |
| P3b | Targets v2 | Verified `collegeClusters.ts`, optional profile fields with their own consent, profile bands, composite calculators for ABC/BLACKI/FMS | Picking "BLACKI" with a profile gives a target that matches published policy for that year |
| P4 | Tune | Thresholds from real data; WhatsApp if the numbers justify the cost; PWA install prompt | Holdout shows a real lift, or we learn which triggers to cut |
| P5 | App | A client on the same APIs | — |

P1 alone is already useful (students see where they stand), and P2 removes the effort. Reminders
come after there is a plan worth being reminded about.

## Open decisions for the user

1. **Scheduler:** is it OK to add one hourly job for reminders (GitHub Actions, free), breaking
   A001's "no cron" rule only for this?
2. **Reminder channels for v1:** web push + Telegram + weekly email (all free), with WhatsApp
   later? Or is WhatsApp needed from the start?
3. ~~Onboarding diagnostic~~ **Decided 2026-12-25:** a starting mock as a full mock, the same
   mock one section at a time, or a 1-hour 3-section check (see "Day one").
4. **Signed-out students:** a device-only plan with no reminders, or ask them to sign in first to
   get a plan?
5. **Atlas tier:** if it's the free 512 MB tier, the raw answer log gets a 180-day TTL.
6. ~~Targets~~ **Decided 2026-12-25:** v1 is a target percentile only. College clusters (ABC,
   BLACKI, …) are v2.
7. **Default strategy:** "You decide" (selective first, then widen), or ask every student to choose?
8. ~~Profile adjustment~~ **Decided 2026-12-25:** all v2, together with clusters: profile fields
   (category, gender, background, academics, work experience), profile bands and composite
   calculators.

## v1 build (branch `feat/pers001-p0-answer-log`, 2026-12-25)

The phases depend on each other and CLAUDE.md forbids branching off a feature branch, so P0–P2 are one
branch with one commit per phase.

### What it does

- **Answer log (P0).** Every checked practice answer is sent to `POST /api/me/answers` as (storage key,
  question number, given answer, solve time). The server finds the question, grades it with the players' own
  `answersMatch`, files it under a learner topic and writes it once (`practice:<qid>`, insert-only). PYQ mocks
  and daily sets log their attempted questions after the attempt is saved; a logging failure never fails a
  submit. A user's older mocks and daily sets are copied in once, the first time their plan is opened. A
  device's earlier practice answers (signed out, or from before the log existed) are uploaded once after
  sign-in, from the device's owner only.
- **Topic map.** `learnerTopics.ts` is the catalogue's subtopics plus three catch-alls (Plane Geometry, other
  Arithmetic, other Algebra) for umbrella-only questions; every practice chapter maps onto one.
- **Learner model (P1).** Rasch/Elo theta per topic and section, computed on read from the log (no stored
  state to drift), with the last-ten record, mistakes, streak, active days and usual hour.
- **Goal engine (P2a).** Target percentile → marks via the inverse of the existing modelled curve (+10 %
  buffer) → section minimums (60 % of the target fraction) → topics ranked by marks gained per hour (questions
  per paper counted from the latest three years of real papers, hours from a hand table scaled by the gap,
  prerequisites pulled in) → Must / Bonus / Skip by strategy → does it fit (70 % of daily time, the rest for
  mocks and reviews). When it doesn't fit, it offers minutes a day, the highest target that fits, or the
  selective strategy, each as one tap.
- **Today (P2b).** The next unread RC passage, then drills on Must topics (least recently practised first)
  that open at the first unanswered question, else past-paper questions on the topic; a full mock on Sundays
  after the build phase; 15-minute days alternate passage and drill.
- **Page.** `/cat-prep/plan` (signed in, noindex), linked from the account menu: setup form, Today, a "take a
  full mock" prompt until the plan is sharp, the target in marks, each topic's place and reason, recent
  mistakes.

### Not in this build

- Reminders (P3): waiting on the scheduler and channel decisions.
- The starting mock's **section-by-section** and **1-hour check** formats. The plan offers a full mock on an
  unseen past paper (the existing mock player) and plan confidence; the other two need new test builders.
- Spaced re-tries of mistakes: v1 lists mistakes with links, but the players lock a checked question, so a
  re-try needs its own player.
- Published score→percentile tables: still the modelled curve, so every target is labelled "estimated".
- Colleges and profile (v2).

### Files

| Area | Files |
|---|---|
| Answer log | `src/lib/answerLog.ts`, `src/lib/answerReportInput.ts`, `src/lib/answerMatch.ts` (moved out of `practiceProgressStore.ts`), `src/app/api/me/answers/route.ts`, `src/app/cat-prep/lib/answerReport.ts`, `usePracticeProgress.ts`, `usePracticeProgressHydration.ts`, `practiceProgressStore.ts`, hooks in `pyqQueries.ts` and `dailyQuizQueries.ts` |
| Topics | `src/constants/learnerTopics.ts`, `src/lib/learnerTopicMap.ts` |
| Model, goal, today | `src/lib/learnerModel.ts`, `src/lib/goalEngine.ts`, `src/lib/dailyPlanner.ts`, `src/constants/plan.ts`, `fractionForPercentile` in `src/constants/catPercentiles.ts`, IST helpers in `src/lib/dateIST.ts` |
| Server | `src/lib/planQueries.ts`, `src/lib/planSettingsInput.ts`, `src/app/api/me/plan/route.ts` |
| UI | `src/app/cat-prep/plan/*`, `Header.tsx` (menu link), `siteNav.ts`, `meApi.ts`, `routes.ts`, `analyticsEvents.ts`, `naksha-daily.css` |
| Types | `src/app/cat-prep/models/learner.ts` |
| Tests | `learnerTopicMap`, `answerLog`, `learnerModel`, `goalEngine`, `dailyPlanner`, `planSettingsInput`, and the two new routes in `userRoutesAuth` |

New Mongo collections: `answer_log` (indexes `uid+key` unique, `uid+at`, created by the app), `study_plans`,
`learner_meta`.

### Acceptance criteria

1. Checking a practice answer while signed in adds one `answer_log` entry with the right topic and
   correctness; checking it again adds nothing.
2. Submitting a PYQ mock or a daily set adds one entry per attempted question; skipped questions add none.
3. Signing in on a device with earlier answers uploads them once (as `imported`), and only into the device's
   owner account.
4. A new user who opens `/cat-prep/plan` gets the four questions; after saving, the page shows Today, the
   target in marks, every topic with Must / Bonus / Skip and a reason.
5. "95, weak in QA": QA's target sits at or just above its minimum and VARC / DILR carry the rest; under
   "Prepare everything" nothing is Bonus and only topics recent papers don't ask are Skip.
6. A plan that doesn't fit says so with numbers and one-tap options; applying one updates the plan.
7. Every Today button opens the exact question or set to start on.
8. All `/api/me/*` routes answer 401 without a valid token and never take a uid from the request.

### Test plan

- `npm run lint`, `npm run typecheck`, `npm test` (unit tests cover the topic map, validation, the model,
  the goal engine's scenarios and the planner).
- Local, signed in, against the staging database: answer 3 practice questions (one wrong) in two chapters,
  open `/cat-prep/plan`, check the entries in `answer_log` and that the topics' levels and Today react; take a
  daily challenge and check its entries; sign in on a second browser with local answers and check the one-time
  upload; try 15 min/day with "Prepare everything" to see the doesn't-fit options; check the page at phone width.

### Change after the first local review (2026-12-25)

The user's decisions on the setup flow:
- **Asked:** the target percentile only.
- **Exam date:** not asked. It is the last Sunday of November: the profile's target year if still ahead, else
  the next CAT.
- **Daily time:** not asked. The plan works out the minutes a day its Must topics need until the exam (30 min
  floor, 15-minute steps). A plan needing more than 3 h a day is called too big, with one-tap options: a lower
  target, or "best chapters" when the student chose "everything". Reminders (P3) will pick up where the student
  left off, not at a chosen time.
- **Strategy:** asked only after a **starting sectional in each section** (VARC, DILR, QA: one timed 40-minute
  section of a recent past paper the student has not seen, all three from one paper when possible). Then the two
  options are shown, each with its hours and minutes a day. "You decide" is gone.
- **A full mock** counts for all three sections, and the page offers it as an alternative.

Sectionals reuse the past-paper mock player at `/cat-prep/pyq/<paper>/mock?section=QA`. They are graded by the
same code as the full mock (`gradePyqSections`), saved in their own collection `pyq_section_attempts` (so full-mock
pages, profile and trend are untouched), and logged to `answer_log` as `pyq_section`. Their result screen leads
back to the plan.

The page now has four steps: **target → three sectionals → results and strategy → plan.**

### Second local review (2026-12-25)

- **Percentile curve replaced** (`catPercentiles.ts`, shared with mock analysis): built from coaching institutes'
  CAT 2024–2025 estimates (99 ≈ 86, 98 ≈ 75, 97 ≈ 70, 95 ≈ 64, 90 ≈ 53, 85 ≈ 45, 80 ≈ 40 marks of 204). Still
  labelled estimated; IIMs publish no official table.
- **No daily plan.** "Today" with minutes is replaced by **Up next**, an ordered list worked down for as long as
  the student has: continue the unfinished chapter, then one RC passage, then the Focus topics (least recently
  practised first), with a mock first in the last 45 days. `src/lib/upNext.ts` replaces `dailyPlanner.ts`.
- **Labels:** Must / Bonus / Skip / Done are shown as **Focus / If time / Skip / Strong**.
- **Quiet tracking.** No nudges to retest. A tested section's "Now" moves with practice since its latest test:
  only the change in the practice estimate counts, capped at 15 % of the section's marks.
- **Progress chart.** Weekly estimated marks since the plan began, against a path from the starting marks to the
  target by 45 days before CAT. Status shows on track, N behind or N ahead. `ProgressChart.tsx` has a hover readout
  and a table view; the path maths is shared in `src/lib/progressPath.ts`.

### UX rebuild after an independent walkthrough (2026-12-25)

A fresh-eyes agent walkthrough (phone and desktop) found:
- the plan was linked only from the account dropdown;
- the headline numbers were unexplained jargon;
- a "Skip" list told a student 338 days out to skip Percentages and Linear Equations;
- practice pages opened from the plan lost all context;
- "Change how you prepare" swapped the whole page into an editor;
- two bugs: a duplicate-date chart key, and "4h 0m 0s".

Rebuilt so that each screen answers one question with only what is on it:
- **Findable:** "My plan" is the first surface in the main navigation. A next-step card (`PlanNextStep`) sits at
  the top of /cat-prep, and of the home page for signed-in students. It is backed by `GET /api/me/plan?view=next`
  (`planView.ts`, with a light plan that skips the weekly history).
- **Plan page:** setup steps carry "Step N of 3". The running plan's header reads "Goal 97 percentile · you're
  around 92 now · On track". Up next comes first. Focus topics each have a Practise button. "If time", "Later"
  (replaces Skip) and "Strong" are folded, as are "Your numbers" (one plain sentence per figure) and "Questions to
  revisit" (all of them, labelled by paper or chapter). The chart shows only once there are 3+ weekly points.
- **Edits:** a dialog over the plan (`EditPanel`), not a page swap.
- **The plan follows the student:** opening any plan item writes a trail (`planTrail.ts`, sessionStorage). The
  shared header then shows a bar on the landing page (`PlanTrailBar`): "From your plan · <item> · Next: <item> → ·
  Back to plan".
- **Model consistency:** "Strong" uses the same 80 % bar as "done", so Strong never sits next to Focus. Topic
  reasons say "Later", not skip.
- **Header:** the account menu now closes on Escape and on scroll.

**Second walkthrough fixes (2026-12-25):**
- **Labels:** "Later" is now shown (the label had been left as "Skip"). Practice-based levels read "No practice yet" and
  "Few answers yet", so they no longer contradict the syllabus page's lesson progress.
- **Steady pace:** the Focus list holds at least 2 h of topic work a week until the mock phase (next-best topics,
  "Builds your base"). A strong student's plan is no longer an hour a week, and best chapters still leaves topics
  for Later.
- **Up next:** items say how much to do ("5 questions", "one set", "12 questions left"), and the trail bar shows the
  same title.
- **Wording:** reasons read "worth about N more marks in a CAT paper". Percentiles carry their unit and dates their
  year. When the last test beats the goal, "Your numbers" says so. Daily-challenge mistakes are labelled by date.
- **Layout:** the trail bar sits outside the sticky header, so sticky bars such as the PYQ year chips keep their
  offset. The tab title is no longer doubled. The home card is aligned to the page width.
- **Known and not fixed here:** home header shows no account; brief signed-out flash on /cat-prep while auth loads;
  Odd One Out questions say five sentences but show four options (question bank data); practice pages don't yet
  mark a plan item as done.
