// MyPlan — the personal plan page: three setup steps (goal, three short tests, approach), then the plan, which leads with what to do next
//
// Each screen answers one question with only what is on it. The running plan opens on the next thing to do and
// one status line in percentiles; the numbers, the topics to leave for later and past mistakes fold away below.
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { fetchMyPlan, saveMyPlan } from "@/app/cat-prep/lib/meApi";
import { PLAN_CHANGED_EVENT } from "@/app/cat-prep/lib/planIntent";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { trackEvent } from "@/app/components/analytics";
import { ANALYTICS_EVENT, SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { PICKER_PARAM, PICKER_VALUE, STRATEGY_LABEL } from "@/constants/plan";
import { MY_PLAN_PATH, PLAN_REVIEW_PATH } from "@/constants/routes";
import { coversGoal, shortSections, supportedPercentile } from "@/lib/coverage";
import { sectionName } from "./picker/CoverageMeter";
import { getLearnerTopic } from "@/constants/learnerTopics";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { parsePracticeSetKey, practiceSetHref } from "@/lib/learnerTopicMap";
import { formatISTDate } from "@/lib/dateIST";
import { trackStatus } from "@/lib/progressPath";
import type { MistakeEntry, MyPlanResponse } from "@/app/cat-prep/models/learner";
import type { PlanSettingsPatch } from "@/lib/planSettingsInput";
import TargetForm from "./TargetForm";
import BaselineTests from "./BaselineTests";
import StrategyChoice from "./StrategyChoice";
import AboveTarget from "./AboveTarget";
import UpNextList from "./UpNextList";
import DoneToday from "./DoneToday";
import ProgressChart from "./ProgressChart";
import GoalSummary from "./GoalSummary";
import TopicGroups from "./TopicGroups";
import EditPanel from "./EditPanel";
import TopicPicker from "./picker/TopicPicker";

type Status = "loading" | "unauthenticated" | "error" | "ready";
type Editing = "target" | "strategy" | null;

// localStorage: own chapters the student accepted although short of the goal, as "goal|sorted picks"; the line returns only
// when the goal or the picks change.
const SHORT_OK_KEY = "sn_plan_short_ok";

function readShortOk(): string | null {
  try {
    return localStorage.getItem(SHORT_OK_KEY);
  } catch {
    return null;
  }
}

function writeShortOk(value: string): void {
  try {
    localStorage.setItem(SHORT_OK_KEY, value);
  } catch {
    // storage unavailable — the line shows again next visit
  }
}

// localStorage: the target this student chose to keep although their tests were above it, so the offer to aim
// higher is not repeated on every visit. A new target, or new tests above a new target, can ask again.
const KEPT_TARGET_PREFIX = "sn_plan_kept_target__";
/** Weekly points before the chart has a story to tell; until then a line says when it starts. */
const CHART_MIN_POINTS = 3;
const SETUP_STEPS = 3;

function readKeptTarget(uid: string): number | null {
  try {
    const raw = localStorage.getItem(KEPT_TARGET_PREFIX + uid);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}

function writeKeptTarget(uid: string, target: number): void {
  try {
    localStorage.setItem(KEPT_TARGET_PREFIX + uid, String(target));
  } catch {
    // storage unavailable — the offer shows again next visit
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A mistake as the student would recognise it: the paper, chapter or daily challenge, and the question. */
function mistakeLabel(m: MistakeEntry): string {
  if (ISO_DATE.test(m.setKey)) return `Daily challenge, ${formatISTDate(m.setKey)} · ${m.section}`;
  const paper = getPyqPaper(m.setKey);
  const set = parsePracticeSetKey(m.setKey);
  const topic = m.topicKey ? getLearnerTopic(m.topicKey)?.name : undefined;
  const where = paper
    ? `${topic ?? m.section} · ${pyqPaperLabel(paper)}`
    : set && "chapterName" in set
      ? set.chapterName
      : (m.topicKey && getLearnerTopic(m.topicKey)?.name) || m.section;
  return m.qNum ? `${where} · question ${m.qNum}` : where;
}

function StepHeading({ step, title, id }: { step: number; title: string; id: string }) {
  return (
    <>
      <p className="pl-steps">Step {step} of {SETUP_STEPS}</p>
      <h2 id={id} className="pf-sec__title">{title}</h2>
    </>
  );
}

export default function MyPlan() {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [plan, setPlan] = useState<MyPlanResponse | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const pickerOpen = searchParams.get(PICKER_PARAM) === PICKER_VALUE;
  const [shortOk, setShortOk] = useState<string | null>(null);
  const [applyFailed, setApplyFailed] = useState(false);
  const [keptTarget, setKeptTarget] = useState<number | null>(null);
  const [signInError, setSignInError] = useState<string | null>(null);

  const load = useCallback(async (u: User) => {
    try {
      const next = await fetchMyPlan(u);
      setKeptTarget(readKeptTarget(u.uid));
      setShortOk(readShortOk());
      setPlan(next);
      setStatus("ready");
      trackEvent(ANALYTICS_EVENT.planViewed, { has_plan: next.settings !== null, confidence: next.goal?.confidence ?? "none" });
    } catch (err) {
      console.error("[MyPlan] load failed:", err);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setStatus("unauthenticated");
        return;
      }
      load(u);
    });
  }, [load]);

  // The profile window can set the goal while this page is open (first sign-in from here).
  useEffect(() => {
    if (!user) return;
    const reloadPlan = () => load(user);
    window.addEventListener(PLAN_CHANGED_EVENT, reloadPlan);
    return () => window.removeEventListener(PLAN_CHANGED_EVENT, reloadPlan);
  }, [user, load]);

  const handleSignIn = async () => {
    setSignInError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.plan);
    } catch (err) {
      setSignInError(signInErrorMessage(err));
      throw err;
    }
  };

  if (status === "loading") {
    return (
      <>
        <Header />
        <div className="pf-loading">
          <p>Loading your plan…</p>
        </div>
      </>
    );
  }

  const page = (body: ReactNode, meta?: string, bar?: ReactNode) => (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <header className="nk-head">
        <div className="nk-head__inner">
          <ol className="nk-crumbs">
            <li><Link href="/cat-prep">Syllabus</Link></li>
            <li aria-current="page">My plan</li>
          </ol>
          <h1 className="display nk-head__title">Your plan</h1>
          {meta && <p className="nk-head__meta">{meta}</p>}
        </div>
      </header>
      <div className="pf">
        {bar}
        {body}
      </div>
      <Footer />
    </div>
  );

  // Reached from the menu while signed out: one screen, one button. Sign-in is followed by the profile window,
  // which asks the goal, and this page fills in.
  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
        <Header />
        <SignInPanel
          title="Your CAT plan, built around you"
          reason="It tells you what to study next, picks the topics that add the most marks for you, and keeps adjusting as you get stronger. A quick start check is all it needs to begin."
          error={signInError}
          onSignIn={() => handleSignIn().catch(() => undefined)}
          backHref="/cat-prep"
          backLabel="Back to the syllabus"
        />
        <Footer />
      </div>
    );
  }

  if (status === "error" || !plan || !user) {
    return page(<p className="pf-note">Could not load your plan. Refresh to try again.</p>);
  }

  const reload = () => {
    setEditing(null);
    setStatus("loading");
    load(user);
  };

  async function applyChange(change: PlanSettingsPatch) {
    if (!user) return;
    setApplyFailed(false);
    const result = await saveMyPlan(user, change).catch(() => ({ ok: false as const }));
    if (result.ok) reload();
    else setApplyFailed(true);
  }

  // Step 1: the goal.
  if (!plan.settings) {
    return page(
      <section className="pf-sec pl-setup" aria-labelledby="pl-setup">
        <StepHeading step={1} id="pl-setup" title="What percentile are you aiming for?" />
        <p className="pf-foot pl-lede">Next, a quick start check shows where you stand today; from then on the plan adjusts as you practise.</p>
        <TargetForm user={user} initial={null} onSaved={reload} />
      </section>
    );
  }

  const { settings, goal, upNext, progress, learner, baseline } = plan;
  const strategyName = settings.strategy ? STRATEGY_LABEL[settings.strategy].title : null;
  // The plan's two settings, where a student looks for them: at the top, each with its own Change.
  const settingsBar = (
    <div className="pl-settings">
      <span className="pl-settings__item">
        Goal <strong>{settings.targetPercentile} percentile</strong>
        <button type="button" className="pf-link pl-linkbtn" onClick={() => setEditing("target")}>Change</button>
      </span>
      {strategyName && (
        <span className="pl-settings__item">
          Approach <strong>{strategyName}</strong>
          <button type="button" className="pf-link pl-linkbtn" onClick={() => setEditing("strategy")}>Change</button>
        </span>
      )}
    </div>
  );
  const targetPanel = editing === "target" && (
    <EditPanel title="Change your goal" onClose={() => setEditing(null)}>
      <TargetForm user={user} initial={settings.targetPercentile} onSaved={reload} onCancel={() => setEditing(null)} />
    </EditPanel>
  );

  // Step 2: one sectional in each section, before anything is decided.
  if (!baseline.complete) {
    const done = baseline.sections.filter((s) => s.result).length;
    return page(
      <section className="pf-sec" aria-labelledby="pl-baseline">
        <StepHeading step={2} id="pl-baseline" title="A quick start: where do you stand today?" />
        <p className="pf-foot pl-lede">
          These three short tests are just the starting point, so your plan begins from how you actually do, not a guess. After
          that it keeps adjusting as you practise. One 40-minute timed section in each of VARC, DILR and Quant; different days are
          fine. {done} of 3 done.
        </p>
        <BaselineTests baseline={baseline} fullMockHref={plan.startingMockHref} />
        {targetPanel}
      </section>,
      undefined,
      settingsBar
    );
  }

  const openPicker = () => {
    setEditing(null);
    router.push(`${MY_PLAN_PATH}?${PICKER_PARAM}=${PICKER_VALUE}`);
  };
  const closePicker = () => router.replace(MY_PLAN_PATH);

  // The chapter picker: a full screen of its own, once the starting tests are in.
  if (pickerOpen && goal) {
    return page(
      <TopicPicker
        user={user}
        goal={goal}
        settings={settings}
        onSaved={() => {
          closePicker();
          reload();
        }}
        onClose={closePicker}
      />
    );
  }

  const keep = () => {
    writeKeptTarget(user.uid, settings.targetPercentile);
    setKeptTarget(settings.targetPercentile);
  };
  const offerHigher = goal?.aboveTarget && keptTarget !== settings.targetPercentile ? goal.aboveTarget : null;
  const higherOffer = offerHigher && <AboveTarget above={offerHigher} target={settings.targetPercentile} onApply={applyChange} onKeep={keep} />;
  const applyError = applyFailed && (
    <p className="pform-error" role="alert">
      Could not change your plan. Please try again.
    </p>
  );

  // Step 3: the results are in; choose how to prepare (after settling the goal, if the tests are above it).
  if (goal && !settings.strategy) {
    return page(
      <>
        <section className="pf-sec" aria-labelledby="pl-results">
          <StepHeading step={3} id="pl-results" title="Your tests, against your goal" />
          {higherOffer}
          {applyError}
          <GoalSummary goal={goal} settings={settings} onApply={applyChange} />
        </section>
        {!higherOffer && (
          <section className="pf-sec" aria-labelledby="pl-strategy">
            <h2 id="pl-strategy" className="pf-sec__title">How do you want to prepare?</h2>
            <StrategyChoice user={user} goal={goal} current={null} onSaved={reload} onPickOwn={openPicker} />
          </section>
        )}
        {targetPanel}
      </>,
      undefined,
      settingsBar
    );
  }

  // The plan.
  const trackLine = goal && progress ? trackStatus(goal.currentMarks, progress, goal.targetMarks) : null;
  const meta = [goal ? `You're around ${goal.nowPercentile} percentile` : null, trackLine].filter(Boolean).join(" · ");
  const hasChart = (progress?.history.length ?? 0) >= CHART_MIN_POINTS;
  // Own chapters short of the goal: one line, until the student accepts it for this goal and these chapters.
  const shortKey = `${settings.targetPercentile}|${[...(settings.pickedTopics ?? [])].sort().join(",")}`;
  const ownShort =
    goal && settings.strategy === "custom" && !coversGoal(goal.coverage.count, goal.coverage.need, goal.coverage.basis.available) && shortOk !== shortKey;
  const ownMissing = ownShort && goal ? shortSections(goal.coverage.count, goal.coverage.need) : [];
  const ownReach = ownShort && goal ? supportedPercentile(goal.coverage.count, goal.coverage.basis) : null;

  return page(
    <>
      {higherOffer}
      {applyError}
      {!higherOffer && ownShort && goal && (
        <div className="pl-fit pl-short" role="status">
          <p>
            <strong>Your chapters can&apos;t get you to {settings.targetPercentile} percentile.</strong>{" "}
            {ownMissing.length > 0
              ? `${ownMissing.map(sectionName).join(" and ")} ${ownMissing.length > 1 ? "have" : "has"} too few chapters to clear the sectional cutoff, and every section needs to.`
              : goal.coverage.need.ceiling
                ? `${settings.targetPercentile} needs every chapter, and some are left out.`
                : `They cover about ${Math.round(goal.coverage.count.total)} questions a paper; ${settings.targetPercentile} needs ${goal.coverage.need.need}.`}
            {ownReach !== null && ` As they are, they cover a goal of about ${ownReach} percentile.`}
          </p>
          <div className="pl-fit__options">
            <button type="button" className="ed-btn" data-weight="primary" onClick={openPicker}>Change chapters</button>
            {ownReach !== null && (
              <button type="button" className="ed-btn" data-weight="secondary" onClick={() => applyChange({ targetPercentile: ownReach })}>
                Aim for {ownReach} instead
              </button>
            )}
            {/* No keeping a selection that misses a section's cutoff: the picker would not save it either. */}
            {ownMissing.length === 0 && (
              <button
                type="button"
                className="pf-link pl-linkbtn"
                onClick={() => {
                  writeShortOk(shortKey);
                  setShortOk(shortKey);
                }}
              >
                OK, keep them
              </button>
            )}
          </div>
        </div>
      )}

      <section className="pf-sec" aria-labelledby="pl-next">
        <h2 id="pl-next" className="pf-sec__title">
          Up next <span className="pf-hint">work down the list for as long as you have{learner.habit.streak > 1 ? ` · ${learner.habit.streak}-day streak` : ""}</span>
        </h2>
        <DoneToday done={plan.doneToday} />
        <UpNextList items={upNext} />
      </section>

      {goal && progress && (
        <section className="pf-sec" aria-labelledby="pl-progress">
          <h2 id="pl-progress" className="pf-sec__title">
            Your progress <span className="pf-hint">{trackLine}</span>
          </h2>
          <p className="pf-foot pl-lede">
            Around {goal.nowPercentile} percentile now.{" "}
            {goal.phase === "mock"
              ? "These are the mock weeks: full mocks now, and the topics they show up in between."
              : !goal.reach.reachable
                ? `As it stands the plan reaches about ${goal.reach.percentile}; see above for how to close the gap.`
                : `The plan gets you to ${settings.targetPercentile} by ${formatISTDate(progress.pathEnd)}, leaving the last weeks before CAT for mocks.`}
          </p>
          {hasChart ? (
            <ProgressChart progress={progress} targetMarks={goal.targetMarks} targetPercentile={settings.targetPercentile} examDate={goal.examDate} />
          ) : (
            <p className="pf-note">Your progress chart starts two weeks after your starting tests.</p>
          )}
        </section>
      )}

      {goal && (
        <section className="pf-sec" aria-labelledby="pl-topics">
          <h2 id="pl-topics" className="pf-sec__title">
            Focus topics <span className="pf-hint">what to work on now, best value first</span>
          </h2>
          <TopicGroups
            topics={goal.topics}
            own={settings.strategy === "custom"}
            marksShort={goal.targetMarks - goal.currentMarks}
            onChangeChapters={openPicker}
          />
        </section>
      )}

      {goal && (
        <details className="pl-fold pl-fold--section">
          <summary>Your numbers <span className="pf-hint">goal, where you stand, each section</span></summary>
          <GoalSummary goal={goal} settings={settings} onApply={applyChange} />
        </details>
      )}

      {learner.mistakes.length > 0 && (
        <details className="pl-fold pl-fold--section">
          <summary>
            Questions to revisit ({learner.mistakes.length}) <span className="pf-hint">ones you got wrong: each comes back to try again</span>
          </summary>
          <p className="pf-foot">
            Each one returns a day after you miss it, then after 3, 7 and 21 days, until you get it right.{" "}
            {upNext.some((i) => i.kind === "review") ? (
              <Link href={PLAN_REVIEW_PATH} className="pf-link">Try the ones due now</Link>
            ) : (
              "None is due today."
            )}
          </p>
          <ul className="pl-mistakes">
            {learner.mistakes.map((m) => {
              const href = practiceSetHref(m.setKey, m.qNum);
              const label = mistakeLabel(m);
              return <li key={m.qid}>{href ? <Link href={href} className="pf-link">{label}</Link> : label}</li>;
            })}
          </ul>
        </details>
      )}

      <p className="pf-note">Percentiles are estimated from coaching institutes&apos; CAT 2024–2025 figures; IIMs publish no official table.</p>

      {targetPanel}
      {editing === "strategy" && goal && (
        <EditPanel title="How do you want to prepare?" onClose={() => setEditing(null)}>
          <StrategyChoice user={user} goal={goal} current={settings.strategy} onSaved={reload} onCancel={() => setEditing(null)} onPickOwn={openPicker} />
        </EditPanel>
      )}
    </>,
    meta,
    settingsBar
  );
}
