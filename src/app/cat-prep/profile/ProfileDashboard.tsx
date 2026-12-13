// ProfileDashboard — the learner profile: figures, progress on each line, activity, balance, mock scores, your details
// Server activity (mocks/daily/practice) comes from /api/profile/activity; syllabus progress and percentyl
// practice are read from Firestore client-side.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { PROFILE_ACTIVITY_API_PATH, PYQ_MOCK_TREND_API_PATH } from "@/constants/routes";
import { authedFetch } from "@/app/cat-prep/lib/authedFetch";
import { getAllProgressStatuses } from "@/app/cat-prep/lib/progressStore";
import { ProgressStatus } from "@/app/cat-prep/models/progress";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import LineBullet from "@/app/components/LineBullet";
import { lineProgress } from "@/app/cat-prep/lib/lineProgress";
import { SUBJECT_LINE, SUBJECT_META } from "@/app/cat-prep/lib/subjectMeta";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";
import type { Node } from "@/app/cat-prep/models/node";
import type { ProfileActivity } from "@/app/cat-prep/models/profile";
import type { MockTrendPoint } from "@/app/cat-prep/models/analysis";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import YourDetails from "./YourDetails";

type Status = "loading" | "unauthenticated" | "ready";
type SignInError = string | null;
type Extra = { completed: number; started: number; percentylAnswered: number };

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export default function ProfileDashboard({ sections }: { sections: Node[] }) {
  const [status, setStatus] = useState<Status>("loading");
  const [name, setName] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);
  const [activity, setActivity] = useState<ProfileActivity | null>(null);
  const [trend, setTrend] = useState<MockTrendPoint[]>([]);
  const [extra, setExtra] = useState<Extra>({ completed: 0, started: 0, percentylAnswered: 0 });
  const [statuses, setStatuses] = useState<Record<number, ProgressStatus>>({});
  const [signInError, setSignInError] = useState<SignInError>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u: User | null) => {
      if (!u) { setStatus("unauthenticated"); return; }
      setName(u.displayName ?? u.email ?? "");
      setUser(u);
      try {
        const [actRes, trendRes, progressById, practiceSnap] = await Promise.all([
          authedFetch(PROFILE_ACTIVITY_API_PATH),
          authedFetch(PYQ_MOCK_TREND_API_PATH),
          getAllProgressStatuses(u.uid).catch(() => ({})),
          getDocs(collection(db, "users", u.uid, "practiceProgress")).catch(() => null),
        ]);
        setActivity(actRes.ok ? await actRes.json() : { days: [], totals: { mocks: 0, daily: 0, practice: 0, questions: 0, activeDays: 0, streak: 0 } });
        setTrend(trendRes.ok ? await trendRes.json() : []);
        setStatuses(progressById);
        const sv = Object.values(progressById);
        let percentylAnswered = 0;
        practiceSnap?.forEach((d) => {
          const data = d.data() as { answers?: Record<string, string> };
          percentylAnswered += Object.keys(data.answers ?? {}).length;
        });
        setExtra({
          completed: sv.filter((s) => s === ProgressStatus.COMPLETED).length,
          started: sv.filter((s) => s === ProgressStatus.IN_PROGRESS).length,
          percentylAnswered,
        });
      } catch (err) {
        console.error("[ProfileDashboard] load failed:", err);
      }
      setStatus("ready");
    });
    return () => unsub();
  }, []);

  const handleSignIn = () => {
    setSignInError(null);
    signInWithGoogle(SIGN_IN_LOCATION.profile).catch(() =>
      setSignInError("Could not sign in. Please try again.")
    );
  };

  if (status === "loading") {
    return (
      <>
        <Header />
        <div className="pf-loading">
          <p>Loading…</p>
        </div>
      </>
    );
  }
  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
        <Header />
        <SignInPanel
          title="Sign in to see your profile"
          reason="Your profile keeps your streak, the topics you have read on each line, your mock scores and your details in one place."
          error={signInError}
          onSignIn={handleSignIn}
          backHref="/cat-prep"
          backLabel="Back to the syllabus"
        />
        <Footer />
      </div>
    );
  }

  const act = activity ?? { days: [], totals: { mocks: 0, daily: 0, practice: 0, questions: 0, activeDays: 0, streak: 0 } };
  const t = act.totals;
  const byDate = new Map(act.days.map((d) => [d.date, d]));
  const questionsTotal = t.questions + extra.percentylAnswered;

  // ---- heatmap: 26 weeks back to today, UTC day keys ----
  const weeks: { date: string; total: number }[][] = [];
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - 26 * 7);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // align to Sunday
  const cursor = new Date(start);
  while (cursor <= now) {
    const week: { date: string; total: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const key = dayKey(cursor);
      const total = byDate.get(key)?.total ?? 0;
      week.push({ date: key, total });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  const level = (n: number) => (n <= 0 ? 0 : n >= 4 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 1);

  // ---- syllabus progress on each line ----
  const lines = sections.map((section) => ({ section, progress: lineProgress(section, statuses) }));

  // ---- activity balance: four kinds of effort, each against a reference amount ----
  const axes = [
    { label: "Mocks", angle: -90, raw: t.mocks, ref: 10 },
    { label: "Questions", angle: 0, raw: questionsTotal, ref: 300 },
    { label: "Daily Dose", angle: 90, raw: t.daily, ref: 30 },
    { label: "Lectures", angle: 180, raw: extra.completed, ref: 30 },
  ];
  const rcx = 120, rcy = 120, R = 74;
  const pt = (angle: number, frac: number) => {
    const a = (angle * Math.PI) / 180;
    return [rcx + R * frac * Math.cos(a), rcy + R * frac * Math.sin(a)] as const;
  };
  const poly = (frac: number) => axes.map((ax) => pt(ax.angle, frac).join(",")).join(" ");
  const dataPoly = axes.map((ax) => pt(ax.angle, Math.min(1, ax.raw / ax.ref)).join(",")).join(" ");

  // ---- questions over time (cumulative) ----
  const active = act.days.filter((d) => d.questions > 0);
  let run = 0;
  const cum = active.map((d) => ({ date: d.date, y: (run += d.questions) }));
  const cumMax = Math.max(1, run);
  const spanStart = weeks[0]?.[0]?.date ?? dayKey(start);
  const spanDays = Math.max(1, (now.getTime() - new Date(spanStart).getTime()) / 86400000);
  const qW = 560, qH = 90;
  const qx = (date: string) => ((new Date(date).getTime() - new Date(spanStart).getTime()) / 86400000 / spanDays) * qW;
  const qPath = cum.length
    ? `M 0 ${qH} ` + cum.map((p) => `L ${qx(p.date).toFixed(1)} ${(qH - (p.y / cumMax) * qH).toFixed(1)}`).join(" ") + ` L ${qx(cum[cum.length - 1].date).toFixed(1)} ${qH} Z`
    : "";

  const paperName = (slug: string) => { const m = getPyqPaper(slug); return m ? pyqPaperLabel(m) : slug; };
  const recentTrend = [...trend].reverse();

  // ---- performance-over-time line charts (trend is chronological, oldest first) ----
  const cW = 560, cH = 110, cpad = 10;
  const cxAt = (i: number, n: number) => (n <= 1 ? cW / 2 : cpad + (i / (n - 1)) * (cW - 2 * cpad));
  const cyAt = (v: number, max: number) => cH - cpad - (Math.min(v, max) / Math.max(1, max)) * (cH - 2 * cpad);
  const lineStr = (vals: number[], max: number) => vals.map((v, i) => `${cxAt(i, vals.length).toFixed(1)},${cyAt(v, max).toFixed(1)}`).join(" ");
  const sectionNames = [...new Set(trend.flatMap((m) => m.sections.map((s) => s.name)))];
  // A section draws in its own line colour; any name that is not a CAT section stays ink.
  const sectionLine = (name: string) => {
    const id = subjectIdForSection(name);
    return id ? SUBJECT_LINE[id] : undefined;
  };
  const maxPace = Math.max(120, ...trend.map((m) => m.avgSecPerQ));

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <header className="nk-head">
        <div className="nk-head__inner">
          <ol className="nk-crumbs">
            <li><Link href="/cat-prep">Syllabus</Link></li>
            <li aria-current="page">Profile</li>
          </ol>
          <h1 className="display nk-head__title">Your progress</h1>
          {name && <p className="nk-head__meta">{name}</p>}
        </div>
      </header>

      <div className="pf">
        <dl className="pf-figs">
          <div className="pf-fig"><dt>Day streak</dt><dd>{t.streak}</dd><dd className="pf-fig__note">{t.activeDays} active days</dd></div>
          <div className="pf-fig"><dt>Questions solved</dt><dd>{questionsTotal}</dd><dd className="pf-fig__note">Mocks, daily sets and practice</dd></div>
          <div className="pf-fig"><dt>Mocks taken</dt><dd>{t.mocks}</dd><dd className="pf-fig__note">{t.daily} daily challenges</dd></div>
          <div className="pf-fig"><dt>Topics read</dt><dd>{extra.completed}</dd><dd className="pf-fig__note">{extra.started} in progress</dd></div>
        </dl>

        <section className="pf-sec" aria-labelledby="pf-lines">
          <h2 id="pf-lines" className="pf-sec__title">On each line</h2>
          <ul className="pf-lines">
            {lines.map(({ section, progress }) => {
              const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
              return (
                <li key={section.id} className="pf-line" data-line={SUBJECT_LINE[section.id]}>
                  <LineBullet subjectId={section.id} labelled={false} />
                  <span className="pf-line__name">{SUBJECT_META[section.id]?.label ?? section.title}</span>
                  <span
                    className="pf-line__bar"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={progress.total}
                    aria-valuenow={progress.done}
                    aria-label={`${section.title}: ${progress.done} of ${progress.total} subtopics read`}
                  >
                    <span style={{ width: `${pct}%` }} />
                  </span>
                  <span className="pf-line__figs">{progress.done} of {progress.total}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="pf-sec" aria-labelledby="pf-activity">
          <h2 id="pf-activity" className="pf-sec__title">Activity <span className="pf-hint">Last 26 weeks, {t.activeDays} active days</span></h2>
          <div className="pf-heat-wrap">
            <div className="pf-heat">
              {weeks.map((w, wi) => (
                <div key={wi} className="pf-week">
                  {w.map((d) => (
                    <div key={d.date} className={`pf-cell lvl${level(d.total)}`} title={`${d.date}: ${d.total} ${d.total === 1 ? "activity" : "activities"}`} />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="pf-legend"><span>Less</span><i className="lvl0" /><i className="lvl1" /><i className="lvl2" /><i className="lvl3" /><i className="lvl4" /><span>More</span></div>
        </section>

        <div className="pf-cols2">
        <section className="pf-sec" aria-labelledby="pf-balance">
          <h2 id="pf-balance" className="pf-sec__title">Activity balance <span className="pf-hint">Where your effort goes</span></h2>
          <div className="pf-radar-wrap">
            <svg viewBox="0 0 240 240" className="pf-radar" role="img" aria-label={`Activity balance: ${axes.map((ax) => `${ax.label} ${ax.raw}`).join(", ")}`}>
              {[1, 0.66, 0.33].map((f) => (<polygon key={f} points={poly(f)} className="pf-ring" />))}
              {axes.map((ax) => { const [x, y] = pt(ax.angle, 1); return <line key={ax.label} x1={rcx} y1={rcy} x2={x} y2={y} className="pf-axis" />; })}
              <polygon points={dataPoly} className="pf-data" />
              {axes.map((ax) => {
                const [lx, ly] = pt(ax.angle, 1.26);
                const anchor = ax.angle === 0 ? "start" : ax.angle === 180 ? "end" : "middle";
                return (<text key={ax.label} x={lx} y={ly} textAnchor={anchor} className="pf-axis-lbl">{ax.label}<tspan className="pf-axis-n" x={lx} dy="14">{ax.raw}</tspan></text>);
              })}
            </svg>
          </div>
        </section>

        <section className="pf-sec" aria-labelledby="pf-questions">
          <h2 id="pf-questions" className="pf-sec__title">Questions over time <span className="pf-hint">Cumulative, {questionsTotal} in all</span></h2>
          {cum.length ? (
            <svg viewBox={`0 0 ${qW} ${qH}`} className="pf-qsvg" preserveAspectRatio="none" role="img" aria-label="Questions solved over time">
              <path d={qPath} className="pf-qarea" />
            </svg>
          ) : (
            <p className="pf-foot">Solve some questions and the curve builds here.</p>
          )}
          <div className="pf-qscale"><span>{spanStart}</span><span>Today</span></div>
        </section>
        </div>

        <section className="pf-sec" aria-labelledby="pf-mocks">
          <h2 id="pf-mocks" className="pf-sec__title">Mock scores <span className="pf-hint">{trend.length} with analysis</span></h2>
          {recentTrend.length === 0 && <p className="pf-foot">Take a mock to start tracking your scores here. <Link href="/cat-prep/pyq" className="pf-link">Browse papers</Link></p>}
          {recentTrend.length > 0 && (
            <ol className="pf-mocks">
              {recentTrend.map((p) => (
                <li key={p.completedAt + p.paperSlug}>
                  <Link href={`/cat-prep/pyq/${p.paperSlug}/analysis`} className="pf-trow">
                    <span className="pf-tname">{paperName(p.paperSlug)}<small>{p.accuracy}% accuracy{p.percentile !== null ? `, about ${p.percentile} percentile` : ""}</small></span>
                    <span className="pf-track"><span className="pf-fill" style={{ width: `${Math.max(0, Math.round((p.net / p.totalMarks) * 100))}%` }} /></span>
                    <span className="pf-net">{p.net}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {trend.length > 0 && (
          <div className="pf-cols2">
            <section className="pf-sec" aria-labelledby="pf-acc">
              <h2 id="pf-acc" className="pf-sec__title">Accuracy and percentile <span className="pf-hint">Per mock, over time</span></h2>
              <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-chart" role="img" aria-label="Accuracy and percentile over time">
                {[25, 50, 75].map((g) => (<line key={g} x1="0" y1={cyAt(g, 100)} x2={cW} y2={cyAt(g, 100)} className="pf-grid" />))}
                <polyline points={lineStr(trend.map((m) => m.accuracy), 100)} className="pf-pl" />
                <polyline points={lineStr(trend.map((m) => m.percentile ?? 0), 100)} className="pf-pl" data-series="secondary" />
                {trend.map((m, i) => (<circle key={`a${i}`} cx={cxAt(i, trend.length)} cy={cyAt(m.accuracy, 100)} r="3.5" className="pf-dot" />))}
              </svg>
              <div className="pf-leg"><span><i />Accuracy</span><span><i data-series="secondary" />Percentile</span></div>
            </section>

            <section className="pf-sec" aria-labelledby="pf-secacc">
              <h2 id="pf-secacc" className="pf-sec__title">Section accuracy <span className="pf-hint">Per mock, over time</span></h2>
              <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-chart" role="img" aria-label="Section accuracy over time">
                {[25, 50, 75].map((g) => (<line key={g} x1="0" y1={cyAt(g, 100)} x2={cW} y2={cyAt(g, 100)} className="pf-grid" />))}
                {sectionNames.map((name) => (
                  <polyline key={name} data-line={sectionLine(name)} points={lineStr(trend.map((m) => m.sections.find((s) => s.name === name)?.accuracy ?? 0), 100)} className="pf-pl" data-series="section" />
                ))}
              </svg>
              <div className="pf-leg">{sectionNames.map((name) => (<span key={name} data-line={sectionLine(name)}><i data-series="section" />{name}</span>))}</div>
            </section>
          </div>
        )}

        {trend.length > 0 && (
          <section className="pf-sec" aria-labelledby="pf-pace">
            <h2 id="pf-pace" className="pf-sec__title">Pace <span className="pf-hint">Average time per question, per mock</span></h2>
            <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-chart" role="img" aria-label="Average time per question over time">
              {[60, 120].filter((g) => g <= maxPace).map((g) => (<line key={g} x1="0" y1={cyAt(g, maxPace)} x2={cW} y2={cyAt(g, maxPace)} className="pf-grid" />))}
              <polyline points={lineStr(trend.map((m) => m.avgSecPerQ), maxPace)} className="pf-pl" />
              {trend.map((m, i) => (<circle key={i} cx={cxAt(i, trend.length)} cy={cyAt(m.avgSecPerQ, maxPace)} r="3.5" className="pf-dot" />))}
            </svg>
            <p className="pf-foot">Each mock: {recentTrend.map((m) => `${m.avgSecPerQ}s a question over ${Math.round(m.totalTimeSeconds / 60)} min`).join(", ")}. A lower, steadier pace with rising accuracy is the goal.</p>
          </section>
        )}

        <p className="pf-note">Activity counts your mocks, daily challenges, PYQ practice and the syllabus. Questions solved includes topic practice.</p>

        {user && <YourDetails user={user} />}
      </div>
      <Footer />
    </div>
  );
}
