// ProfileDashboard — learner activity dashboard: GitHub-style heatmap, activity radar, questions
// over time, mock progress and stat tiles, plus the editable "Your details" form. Server activity (mocks/daily/practice/essays) from
// /api/profile/activity; lectures (roadmap) and percentyl practice read from Firestore client-side.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { collection, getDocs } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { getAllProgressStatuses } from "@/app/cat-prep/lib/progressStore";
import { ProgressStatus } from "@/app/cat-prep/models/progress";
import Header from "@/app/cat-prep/components/Header";
import type { ProfileActivity } from "@/app/cat-prep/models/profile";
import type { MockTrendPoint } from "@/app/cat-prep/models/analysis";
import { getPyqPaper, pyqPaperLabel } from "@/constants/pyqPapers";
import { signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import YourDetails from "./YourDetails";

type Status = "loading" | "unauthenticated" | "ready";
type Extra = { completed: number; started: number; percentylAnswered: number };

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export default function ProfileDashboard() {
  const [status, setStatus] = useState<Status>("loading");
  const [name, setName] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);
  const [activity, setActivity] = useState<ProfileActivity | null>(null);
  const [trend, setTrend] = useState<MockTrendPoint[]>([]);
  const [extra, setExtra] = useState<Extra>({ completed: 0, started: 0, percentylAnswered: 0 });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u: User | null) => {
      if (!u) { setStatus("unauthenticated"); return; }
      setName(u.displayName ?? u.email ?? "");
      setUser(u);
      try {
        const [actRes, trendRes, statuses, practiceSnap] = await Promise.all([
          fetch(`/api/profile/activity?uid=${encodeURIComponent(u.uid)}`),
          fetch(`/api/pyq/mock/trend?uid=${encodeURIComponent(u.uid)}`),
          getAllProgressStatuses(u.uid).catch(() => ({})),
          getDocs(collection(db, "users", u.uid, "practiceProgress")).catch(() => null),
        ]);
        setActivity(actRes.ok ? await actRes.json() : { days: [], totals: { mocks: 0, daily: 0, practice: 0, essays: 0, questions: 0, activeDays: 0, streak: 0 } });
        setTrend(trendRes.ok ? await trendRes.json() : []);
        const sv = Object.values(statuses);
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

  if (status === "loading") {
    return (<><Header /><div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}><p className="text-ink-faint text-sm">Loading…</p></div></>);
  }
  if (status === "unauthenticated") {
    return (
      <>
        <Header />
        <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
          <div style={{ maxWidth: 360, textAlign: "center", padding: "32px 24px" }}>
            <h2 className="font-extrabold text-ink" style={{ fontSize: 22, marginBottom: 8 }}>Sign in to see your profile</h2>
            <button type="button" onClick={() => signInWithGoogle(SIGN_IN_LOCATION.profile).catch(() => {})} className="font-bold text-paper w-full" style={{ padding: "12px 24px", background: "var(--ink)", border: "none", fontSize: 15, cursor: "pointer", fontFamily: "inherit", marginTop: 12 }}>Login with Google</button>
          </div>
        </div>
      </>
    );
  }

  const act = activity ?? { days: [], totals: { mocks: 0, daily: 0, practice: 0, essays: 0, questions: 0, activeDays: 0, streak: 0 } };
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

  // ---- radar ----
  const axes = [
    { label: "Mocks", angle: -90, raw: t.mocks, ref: 10 },
    { label: "Questions", angle: 0, raw: questionsTotal, ref: 300 },
    { label: "Daily Dose", angle: 90, raw: t.daily + t.essays, ref: 30 },
    { label: "Lectures", angle: 180, raw: extra.completed, ref: 30 },
  ];
  const cx = 120, cy = 120, R = 74;
  const pt = (angle: number, frac: number) => {
    const a = (angle * Math.PI) / 180;
    return [cx + R * frac * Math.cos(a), cy + R * frac * Math.sin(a)] as const;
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
  const sectionPalette = ["var(--accent)", "#7c6cf0", "#e08b2f", "#d14d7a"];
  const secColor = (name: string, i: number) => ({ VARC: "var(--accent)", DILR: "#7c6cf0", QA: "#e08b2f" } as Record<string, string>)[name] ?? sectionPalette[i % sectionPalette.length];
  const maxPace = Math.max(120, ...trend.map((m) => m.avgSecPerQ));

  return (
    <>
      <Header />
      <div className="pf-root">
        <style>{CSS}</style>
        <div className="pf-shell">
          <div className="pf-head">
            <h1>Your progress</h1>
            {name && <span className="pf-name">{name}</span>}
            <Link href="/cat-prep" className="pf-back">← Roadmap</Link>
          </div>

          <div className="pf-tiles">
            <div className="pf-tile"><div className="l">Day streak</div><div className="v">{t.streak}<small> {t.streak === 1 ? "day" : "days"}</small></div><div className="s">{t.activeDays} active days</div></div>
            <div className="pf-tile"><div className="l">Questions solved</div><div className="v">{questionsTotal}</div><div className="s">mocks · daily · practice</div></div>
            <div className="pf-tile"><div className="l">Mocks taken</div><div className="v">{t.mocks}</div><div className="s">{t.daily} daily challenges</div></div>
            <div className="pf-tile"><div className="l">Topics completed</div><div className="v">{extra.completed}</div><div className="s">{extra.started} in progress</div></div>
          </div>

          <div className="pf-card">
            <h3>Activity <span className="pf-hint">last 26 weeks · {t.activeDays} active days</span></h3>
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
          </div>

          <div className="pf-cols2">
            <div className="pf-card">
              <h3>Activity balance <span className="pf-hint">where your effort goes</span></h3>
              <div className="pf-radar-wrap">
                <svg viewBox="0 0 240 240" className="pf-radar" role="img" aria-label="Activity balance radar">
                  {[1, 0.66, 0.33].map((f) => (<polygon key={f} points={poly(f)} className="pf-ring" />))}
                  {axes.map((ax) => { const [x, y] = pt(ax.angle, 1); return <line key={ax.label} x1={cx} y1={cy} x2={x} y2={y} className="pf-axis" />; })}
                  <polygon points={dataPoly} className="pf-data" />
                  {axes.map((ax) => {
                    const [lx, ly] = pt(ax.angle, 1.26);
                    const anchor = ax.angle === 0 ? "start" : ax.angle === 180 ? "end" : "middle";
                    return (<text key={ax.label} x={lx} y={ly} textAnchor={anchor} className="pf-axis-lbl">{ax.label}<tspan className="pf-axis-n" x={lx} dy="13">{ax.raw}</tspan></text>);
                  })}
                </svg>
              </div>
            </div>

            <div className="pf-card">
              <h3>Questions over time <span className="pf-hint">cumulative · {questionsTotal} total</span></h3>
              {cum.length ? (
                <svg viewBox={`0 0 ${qW} ${qH}`} className="pf-qsvg" preserveAspectRatio="none" role="img" aria-label="Questions solved over time">
                  <path d={qPath} className="pf-qarea" />
                </svg>
              ) : (
                <p className="pf-foot">Solve some questions and the curve will build here.</p>
              )}
              <div className="pf-qscale"><span>{spanStart}</span><span>today</span></div>
            </div>
          </div>

          <div className="pf-card">
            <h3>Mock scores <span className="pf-hint">{trend.length} with analysis</span></h3>
            {recentTrend.length === 0 && <p className="pf-foot">Take a mock to start tracking your scores here. <Link href="/cat-prep/pyq" className="pf-link">Browse papers →</Link></p>}
            {recentTrend.map((p) => (
              <Link key={p.completedAt + p.paperSlug} href={`/cat-prep/pyq/${p.paperSlug}/analysis`} className="pf-trow">
                <span className="pf-tname">{paperName(p.paperSlug)}<small>{p.accuracy}% accuracy{p.percentile !== null ? ` · ≈${p.percentile} %ile` : ""}</small></span>
                <span className="pf-track"><span className="pf-fill" style={{ width: `${Math.round((p.net / p.totalMarks) * 100)}%` }} /></span>
                <span className="pf-net">{p.net}</span>
              </Link>
            ))}
          </div>

          {trend.length > 0 && (
            <div className="pf-cols2">
              <div className="pf-card">
                <h3>Accuracy &amp; percentile <span className="pf-hint">per mock, over time</span></h3>
                <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-line" role="img" aria-label="Accuracy and percentile over time">
                  {[25, 50, 75].map((g) => (<line key={g} x1="0" y1={cyAt(g, 100)} x2={cW} y2={cyAt(g, 100)} className="pf-grid" />))}
                  <polyline points={lineStr(trend.map((m) => m.accuracy), 100)} className="pf-pl" style={{ stroke: "var(--accent)" }} />
                  <polyline points={lineStr(trend.map((m) => m.percentile ?? 0), 100)} className="pf-pl" style={{ stroke: "#7c6cf0" }} />
                  {trend.map((m, i) => (<circle key={`a${i}`} cx={cxAt(i, trend.length)} cy={cyAt(m.accuracy, 100)} r="3.5" style={{ fill: "var(--accent)" }} />))}
                  {trend.map((m, i) => (<circle key={`p${i}`} cx={cxAt(i, trend.length)} cy={cyAt(m.percentile ?? 0, 100)} r="3.5" style={{ fill: "#7c6cf0" }} />))}
                </svg>
                <div className="pf-leg"><span><i style={{ background: "var(--accent)" }} />Accuracy</span><span><i style={{ background: "#7c6cf0" }} />Percentile</span></div>
              </div>

              <div className="pf-card">
                <h3>Section accuracy <span className="pf-hint">per mock, over time</span></h3>
                <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-line" role="img" aria-label="Section accuracy over time">
                  {[25, 50, 75].map((g) => (<line key={g} x1="0" y1={cyAt(g, 100)} x2={cW} y2={cyAt(g, 100)} className="pf-grid" />))}
                  {sectionNames.map((name, si) => (
                    <polyline key={name} points={lineStr(trend.map((m) => m.sections.find((s) => s.name === name)?.accuracy ?? 0), 100)} className="pf-pl" style={{ stroke: secColor(name, si) }} />
                  ))}
                </svg>
                <div className="pf-leg">{sectionNames.map((name, si) => (<span key={name}><i style={{ background: secColor(name, si) }} />{name}</span>))}</div>
              </div>
            </div>
          )}

          {trend.length > 0 && (
            <div className="pf-card">
              <h3>Pace <span className="pf-hint">average time per question, per mock</span></h3>
              <svg viewBox={`0 0 ${cW} ${cH}`} className="pf-line" role="img" aria-label="Average time per question over time">
                {[60, 120].filter((g) => g <= maxPace).map((g) => (<line key={g} x1="0" y1={cyAt(g, maxPace)} x2={cW} y2={cyAt(g, maxPace)} className="pf-grid" />))}
                <polyline points={lineStr(trend.map((m) => m.avgSecPerQ), maxPace)} className="pf-pl" style={{ stroke: "var(--accent)" }} />
                {trend.map((m, i) => (<circle key={i} cx={cxAt(i, trend.length)} cy={cyAt(m.avgSecPerQ, maxPace)} r="3.5" style={{ fill: "var(--accent)" }} />))}
              </svg>
              <p className="pf-foot">Each mock: {recentTrend.map((m) => `${m.avgSecPerQ}s/Q over ${Math.round(m.totalTimeSeconds / 60)} min`).join(" · ")}. Lower, steadier pace with rising accuracy is the goal.</p>
            </div>
          )}

          <p className="pf-note">Activity is counted from your mocks, daily challenges, PYQ practice, essays and roadmap. Questions solved includes topic practice.</p>

          {user && <YourDetails user={user} />}
        </div>
      </div>
    </>
  );
}

const CSS = `
.pf-root{ background:var(--paper); color:var(--ink); font-variant-numeric:tabular-nums; min-height:70vh; }
.pf-root *{ box-sizing:border-box; }
.pf-shell{ max-width:980px; margin:0 auto; padding:20px 20px 60px; }
.pf-head{ display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; padding-bottom:16px; border-bottom:1px solid var(--rule); margin-bottom:18px; }
.pf-head h1{ margin:0; font-size:24px; font-weight:800; letter-spacing:-.02em; }
.pf-name{ color:var(--ink-faint); font-size:14px; font-weight:600; }
.pf-back{ margin-left:auto; color:var(--ink-faint); font-size:13px; font-weight:700; text-decoration:none; }
.pf-back:hover{ color:var(--accent-text); }
.pf-tiles{ display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:16px; }
.pf-tile{ background:var(--paper); border:1px solid var(--rule); border-radius:14px; padding:14px 15px; }
.pf-tile .l{ font-size:12px; color:var(--ink-faint); font-weight:700; }
.pf-tile .v{ font-size:30px; font-weight:800; letter-spacing:-.02em; margin-top:5px; line-height:1; }
.pf-tile .v small{ font-size:14px; color:var(--ink-faint); font-weight:700; }
.pf-tile .s{ font-size:12px; color:var(--ink-faint); margin-top:5px; }
.pf-card{ background:var(--paper); border:1px solid var(--rule); border-radius:16px; padding:16px; margin-bottom:14px; }
.pf-card h3{ font-size:12px; color:var(--ink-faint); font-weight:800; letter-spacing:.03em; text-transform:uppercase; margin:0 0 14px; display:flex; gap:8px; align-items:baseline; flex-wrap:wrap; }
.pf-hint{ font-weight:600; text-transform:none; letter-spacing:0; color:var(--ink-faint); font-size:11.5px; }
.pf-foot{ color:var(--ink-faint); font-size:12.5px; margin:8px 0 0; }
.pf-link{ color:var(--accent-text); font-weight:700; text-decoration:none; }
.pf-cols2{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }
.pf-heat-wrap{ overflow-x:auto; }
.pf-heat{ display:flex; gap:3px; min-width:max-content; }
.pf-week{ display:flex; flex-direction:column; gap:3px; }
.pf-cell{ width:13px; height:13px; border-radius:3px; }
.pf-cell.lvl0,.pf-legend i.lvl0{ background:var(--paper-sunk); border:1px solid var(--rule); }
.pf-cell.lvl1,.pf-legend i.lvl1{ background:color-mix(in srgb, var(--accent) 32%, var(--paper-sunk)); }
.pf-cell.lvl2,.pf-legend i.lvl2{ background:color-mix(in srgb, var(--accent) 55%, var(--paper-sunk)); }
.pf-cell.lvl3,.pf-legend i.lvl3{ background:color-mix(in srgb, var(--accent) 78%, var(--paper)); }
.pf-cell.lvl4,.pf-legend i.lvl4{ background:var(--accent); }
.pf-legend{ display:flex; align-items:center; gap:4px; justify-content:flex-end; margin-top:10px; font-size:11px; color:var(--ink-faint); }
.pf-legend i{ width:12px; height:12px; border-radius:3px; display:inline-block; }
.pf-legend span:first-child{ margin-right:2px; }
.pf-legend span:last-child{ margin-left:2px; }
.pf-radar-wrap{ display:flex; justify-content:center; }
.pf-radar{ width:100%; max-width:280px; height:auto; overflow:visible; }
.pf-ring{ fill:none; stroke:var(--rule); stroke-width:1; }
.pf-axis{ stroke:var(--rule); stroke-width:1; }
.pf-data{ fill:color-mix(in srgb, var(--accent) 24%, transparent); stroke:var(--accent); stroke-width:2; }
.pf-axis-lbl{ fill:var(--ink); font-size:11px; font-weight:700; }
.pf-axis-n{ fill:var(--ink-faint); font-size:11px; font-weight:600; }
.pf-qsvg{ width:100%; height:90px; display:block; }
.pf-qarea{ fill:color-mix(in srgb, var(--accent) 20%, transparent); stroke:var(--accent); stroke-width:2; }
.pf-qscale{ display:flex; justify-content:space-between; font-size:11px; color:var(--ink-faint); margin-top:6px; }
.pf-trow{ display:grid; grid-template-columns:1.4fr 1fr 44px; align-items:center; gap:14px; padding:10px 0; border-bottom:1px solid var(--rule); text-decoration:none; color:inherit; }
.pf-trow:last-of-type{ border-bottom:0; }
.pf-trow:hover .pf-tname{ color:var(--accent-text); }
.pf-tname{ font-size:13.5px; font-weight:640; }
.pf-tname small{ display:block; font-weight:500; font-size:11.5px; color:var(--ink-faint); }
.pf-track{ height:11px; background:var(--paper-sunk); border-radius:100px; overflow:hidden; }
.pf-fill{ display:block; height:100%; border-radius:100px; background:var(--accent); }
.pf-net{ text-align:right; font-weight:800; font-size:14px; }
.pf-note{ color:var(--ink-faint); font-size:12px; margin-top:8px; }
.pf-line{ width:100%; height:auto; display:block; }
.pf-grid{ stroke:var(--rule); stroke-width:1; }
.pf-pl{ fill:none; stroke-width:2.5; vector-effect:non-scaling-stroke; stroke-linejoin:round; stroke-linecap:round; }
.pf-leg{ display:flex; gap:16px; flex-wrap:wrap; margin-top:10px; font-size:12px; color:var(--ink-soft); }
.pf-leg span{ display:flex; align-items:center; gap:6px; }
.pf-leg i{ width:12px; height:3px; border-radius:2px; display:inline-block; }
@media (max-width:640px){
  .pf-tiles{ grid-template-columns:1fr 1fr; }
  .pf-cols2{ grid-template-columns:1fr; }
}
`;
