// AnalysisView — post-attempt mock analysis: score, strategy, topics and per-question comparison.
// Renders a derived AttemptAnalysis; the Ideal-Net what-if recomputes marks and percentile live
// with the same pure functions used server-side. Responsive (phone card-stack, desktop tables).
// Marks follow the paper's scheme (CAT or the XAT year's); an XAT paper shows no percentile.
"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import type { AttemptAnalysis, Quadrant, SelectionLabel, MistakeClass, MockTrendPoint } from "../../../models/analysis";
import type { DailyTest, DailyChallengeResult, Question, QuestionResponse } from "../../../models/dailyChallenge";
import { estimatePercentile } from "@/constants/catPercentiles";
import { getPyqPaper, pyqExamOf, pyqPaperLabel } from "@/constants/pyqPapers";
import { signedMarks } from "@/constants/xatRules";
import { mockSchemeForSlug, toHundredths } from "@/lib/mockScoring";
import QuestionReviewCard from "./QuestionReviewCard";
import LineBullet from "@/app/components/LineBullet";
import Scroller from "@/app/components/Scroller";
import { subjectIdForSection } from "@/app/cat-prep/lib/sectionSubject";

type Props = {
  analysis: AttemptAnalysis;
  paperLabel: string;
  backHref?: string;
  reviewHref?: string;
  isSample?: boolean;
  reviewTest?: DailyTest | null;
  result?: DailyChallengeResult | null;
  trend?: MockTrendPoint[];
};

const TABS = [
  ["overview", "Overview"],
  ["strategy", "Strategy"],
  ["topics", "Topics"],
  ["compare", "Compare"],
  ["progress", "Progress"],
] as const;
type Tab = (typeof TABS)[number][0];

const QUAD: Record<Quadrant, { label: string; cls: string; note: string }> = {
  quick_correct: { label: "Quick & correct", cls: "qc", note: "ideal" },
  slow_correct: { label: "Slow & correct", cls: "sc", note: "grind" },
  quick_wrong: { label: "Quick & wrong", cls: "qw", note: "hasty" },
  slow_wrong: { label: "Slow & wrong", cls: "sw", note: "worst" },
};

const SELECTION_TAG: Record<SelectionLabel, { text: string; cls: string }> = {
  good: { text: "Good", cls: "g" },
  unforced_error: { text: "Unforced error", cls: "r" },
  double_fault: { text: "Double fault", cls: "r" },
  missed_easy: { text: "Missed easy", cls: "r" },
  fair_skip: { text: "Left", cls: "n" },
  well_left: { text: "Well left", cls: "y" },
};

const MISTAKE_META: Record<MistakeClass, { label: string; hint: string }> = {
  silly: { label: "Silly / careless", hint: "fast + wrong on an easy question" },
  conceptual: { label: "Conceptual", hint: "wrong on a hard topic — needs study" },
  time: { label: "Time", hint: "over-time, then wrong" },
  selection: { label: "Selection", hint: "left an easy one you'd likely have got" },
};
const MISTAKE_ORDER: MistakeClass[] = ["silly", "conceptual", "time", "selection"];

const fmtMin = (sec: number) => `${Math.round(sec / 60)} min`;
const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
const pctStr = (p: number | null) => (p === null ? "—" : `${p}`);
const examOfSlug = (slug: string) => pyqExamOf(getPyqPaper(slug) ?? {});

export default function AnalysisView({ analysis, paperLabel, backHref = "/cat-prep", reviewHref, isSample = false, reviewTest = null, result = null, trend = [] }: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const [skipDF, setSkipDF] = useState(false);
  const [addME, setAddME] = useState(false);
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [mistakeFilter, setMistakeFilter] = useState<MistakeClass | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const questionById = useMemo(() => {
    const m = new Map<string, Question>();
    reviewTest?.sections.forEach((s) => s.questions.forEach((q) => m.set(q.questionId, q)));
    return m;
  }, [reviewTest]);
  const responseById = useMemo(() => {
    const m = new Map<string, QuestionResponse>();
    result?.sections.forEach((s) => Object.entries(s.responses).forEach(([id, r]) => m.set(id, r)));
    return m;
  }, [result]);
  const canExpand = questionById.size > 0;
  const qIndex = useMemo(() => new Map(analysis.questions.map((q, i) => [q.questionId, i + 1])), [analysis]);

  const openTopic = (topic: string) => {
    setTopicFilter(topic);
    setMistakeFilter(null);
    setExpanded(null);
    setTab("compare");
  };
  const openMistake = (cls: MistakeClass) => {
    setMistakeFilter(cls);
    setTopicFilter(null);
    setExpanded(null);
    setTab("compare");
  };
  const clearFilters = () => {
    setTopicFilter(null);
    setMistakeFilter(null);
    setExpanded(null);
  };
  const toggleExpand = (id: string) => {
    if (!canExpand) return;
    setExpanded(expanded === id ? null : id);
  };

  // Working = topics you got right at least STRONG_PCT of the time; fix next = at most WEAK_PCT.
  // Only topics you actually attempted, so a skipped topic isn't mislabelled a weakness.
  const STRONG_PCT = 75;
  const WEAK_PCT = 40;
  const strengths = analysis.topics
    .filter((t) => t.attempted >= 1 && t.accuracy >= STRONG_PCT)
    .sort((a, b) => b.attempted - a.attempted || b.accuracy - a.accuracy)
    .slice(0, 4);
  const focus = analysis.topics
    .filter((t) => t.attempted >= 1 && t.accuracy <= WEAK_PCT)
    .sort((a, b) => b.attempted - a.attempted || a.accuracy - b.accuracy)
    .slice(0, 4);
  const frac = (s: { score: number; totalMarks: number }) => (s.totalMarks > 0 ? s.score / s.totalMarks : 0);
  const bestSection = [...analysis.sections].sort((a, b) => frac(b) - frac(a))[0];
  const worstSection = [...analysis.sections].sort((a, b) => frac(a) - frac(b))[0];
  const quickCorrect = analysis.quadrants.find((q) => q.quadrant === "quick_correct");
  const slowWrong = analysis.quadrants.find((q) => q.quadrant === "slow_wrong");
  const shownQuestions = analysis.questions.filter(
    (q) => (!topicFilter || q.topic === topicFilter) && (!mistakeFilter || q.mistake === mistakeFilter)
  );
  const perQuestion = mockSchemeForSlug(analysis.paperSlug).correct;
  const hasPercentile = analysis.percentileSource !== "none";
  const mistakeRows = MISTAKE_ORDER.map((cls) => {
    const list = analysis.questions.filter((q) => q.mistake === cls);
    const recoverable = list.reduce((s, q) => s + (q.outcome === "wrong" ? perQuestion - q.marks : perQuestion), 0);
    return { cls, count: list.length, recoverable };
  }).filter((r) => r.count > 0);
  const dominantMistake = [...mistakeRows].sort((a, b) => b.recoverable - a.recoverable)[0];

  const { idealNet, timeLeak, quadrants } = analysis;
  const wasteSec = timeLeak.wrongSec + timeLeak.blankSec + timeLeak.overtimeSec;
  const wastePct = timeLeak.totalSec > 0 ? Math.round((wasteSec / timeLeak.totalSec) * 100) : 0;

  // Both on is the ideal itself: with an unanswered penalty (XAT) the two gains do not simply add.
  const wiNet =
    skipDF && addME
      ? idealNet.ideal
      : toHundredths(idealNet.base + (skipDF ? idealNet.doubleFaults.marksGain : 0) + (addME ? idealNet.missedEasy.marksGain : 0));
  const wiPct = estimatePercentile(analysis.paperSlug, wiNet, analysis.totalMarks).value;
  const wiDelta = toHundredths(wiNet - idealNet.base);

  const quad = (q: Quadrant) => quadrants.find((x) => x.quadrant === q)!;
  const sample = analysis.statsCoverage.sampleSize;
  // Topic signal only counts questions you actually attempted; seen-but-skipped topics are
  // listed separately so "0 of 0" never renders as a red 0% weakness.
  const attemptedTopics = [...analysis.topics].filter((t) => t.attempted > 0).sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted);
  const skippedTopics = analysis.topics.filter((t) => t.attempted === 0);
  const topicColor = (acc: number) => (acc >= 65 ? "var(--correct-text)" : acc >= 45 ? "var(--an-caution)" : "var(--wrong-text)");
  const renderSolution = (id: string) => {
    const q = questionById.get(id);
    if (!q) return <p className="an-foot">Solution unavailable for this question.</p>;
    return (
      <div className="an-sol">
        <div className="an-sol-h">Solution · Q{qIndex.get(id)}</div>
        <QuestionReviewCard question={q} response={responseById.get(id)} questionNumber={qIndex.get(id) ?? 0} />
      </div>
    );
  };
  // Without peer data every question is "Unknown" difficulty, so no double-faults or missed-easy
  // can be identified — the Ideal-Net what-if and the difficulty breakdown degrade to a note.
  const hasOpportunity = idealNet.ideal > idealNet.base;
  const hasDifficulty = analysis.difficulty.some((d) => d.band !== "Unknown");

  return (
    <div className="an-root">
      <style>{CSS}</style>

      <div className="an-shell">
        <div className="an-ctx">
          <Link href={backHref} className="an-ctx-back">← Back</Link>
          <span className="an-ctx-title">{paperLabel}</span>
          <span className="an-ctx-sub">Mock analysis</span>
          {isSample && <span className="an-chip">Sample · illustrative</span>}
        </div>
        <Scroller className="an-tabs" role="tablist" activeSelector='[aria-selected="true"]'>
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className="an-tab" onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </Scroller>

        {tab === "overview" && (
          <>
            {/* One headline line instead of four equal stat cards: the net score leads and the
                other three read as its context. */}
            <div className="an-head">
              <p className="an-score">
                {analysis.net}
                <small> / {analysis.totalMarks} net</small>
              </p>
              <p className="an-score-line">
                {hasPercentile && (
                  <span>
                    <b>≈ {pctStr(analysis.percentile)}</b> percentile
                    {analysis.percentileBand ? ` (${analysis.percentileBand[0]}–${analysis.percentileBand[1]} band)` : ""}
                  </span>
                )}
                <span>
                  <b>{analysis.accuracy}%</b> accuracy on {analysis.attempted} attempted
                </span>
                <span>
                  <b>{wastePct}%</b> of the time wasted, {fmtMin(wasteSec)} of {fmtMin(timeLeak.totalSec)}
                </span>
              </p>
              <p className="an-score-count">
                {analysis.correct} correct · {analysis.wrong} wrong · {analysis.blank} left
                {analysis.unansweredPenalty ? ` · ${signedMarks(analysis.unansweredPenalty)} for unanswered questions beyond the free ones` : ""}
              </p>
            </div>

            <div className="an-cols2">
              <div className="an-card">
                <h3>Section scorecard</h3>
                <table className="an-tbl">
                  <thead><tr><th>Section</th><th>Score</th><th>%ile</th><th>C / W / –</th></tr></thead>
                  <tbody>
                    {analysis.sections.map((s) => {
                      const subjectId = subjectIdForSection(s.name);
                      return (
                      <tr key={s.name}>
                        <td>
                          {subjectId !== null ? (
                            <LineBullet subjectId={subjectId} size="sm" />
                          ) : (
                            s.name
                          )}
                        </td>
                        <td className="num">{s.score}</td>
                        <td className="num">{pctStr(s.percentile)}</td>
                        <td className="num">{s.correct} / {s.wrong} / {s.blank}</td>
                      </tr>
                      );
                    })}
                    <tr className="tot">
                      <td>Total</td><td className="num">{analysis.net}</td>
                      <td className="num">{pctStr(analysis.percentile)}</td>
                      <td className="num">{analysis.correct} / {analysis.wrong} / {analysis.blank}</td>
                    </tr>
                  </tbody>
                </table>
                <p className="an-foot">
                  {hasPercentile
                    ? `Percentile is ${analysis.percentileSource === "published" ? "the official published curve for this paper" : "a modelled estimate shown as a band"}.`
                    : "No percentile: the estimate follows CAT's score curve, and XAT's is not modelled here."}
                </p>
              </div>

              <div className="an-card an-opp">
                <h3>Biggest opportunity</h3>
                {hasOpportunity ? (
                  <p className="an-sentence">
                    Fix selection on <b>{idealNet.doubleFaults.count + idealNet.missedEasy.count} questions</b> — skip your {idealNet.doubleFaults.count} double-faults, attempt your {idealNet.missedEasy.count} missed-easy ones — and your net goes <b>{idealNet.base} → {idealNet.ideal}</b> (<b>+{toHundredths(idealNet.ideal - idealNet.base)}</b>){idealNet.idealPercentile !== null && idealNet.basePercentile !== null ? `, about +${Math.round((idealNet.idealPercentile - idealNet.basePercentile) * 10) / 10} percentile` : ""}, with no new studying.
                  </p>
                ) : (
                  <p className="an-sentence">
                    The <b>Ideal-Net what-if</b> and difficulty breakdown need question difficulty to flag your double-faults and missed-easy questions. This paper has no peer data yet, so they fill in as more StudyNaksha takers attempt it. Your time and topic analysis below are ready now.
                  </p>
                )}
                <button type="button" className="an-link" onClick={() => setTab("strategy")}>Open the strategy what-if →</button>
              </div>
            </div>

            <div className="an-card">
              <h3>What is working, what to fix <span className="an-hint">strong ≥{STRONG_PCT}% · fix ≤{WEAK_PCT}%</span></h3>
              <div className="an-ww">
                <div>
                  <div className="an-ww-h good">Working</div>
                  <p className="an-ww-line">Strongest section <b>{bestSection.name}</b> ({bestSection.score}). {quickCorrect?.count ?? 0} questions quick &amp; correct.</p>
                  <ul className="an-list">
                    {strengths.length === 0 && <li className="an-ww-empty">Not enough attempts yet</li>}
                    {strengths.map((t) => (
                      <li key={t.topic}>
                        <button type="button" className="an-list-btn" onClick={() => openTopic(t.topic)}>
                          <span>{t.topic}</span>
                          <span className="mono">{t.correct}/{t.attempted}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="an-ww-h bad">Fix next</div>
                  <p className="an-ww-line">Weakest section <b>{worstSection.name}</b> ({worstSection.score}). {slowWrong?.count ?? 0} slow &amp; wrong, {slowWrong?.minutes ?? 0} min lost.</p>
                  <ul className="an-list">
                    {focus.length === 0 && <li className="an-ww-empty">Nothing glaring</li>}
                    {focus.map((t) => (
                      <li key={t.topic}>
                        <button type="button" className="an-list-btn" onClick={() => openTopic(t.topic)}>
                          <span>{t.topic}</span>
                          <span className="mono">{t.correct}/{t.attempted}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="an-foot">Tap a topic to see its questions and open each solution.</p>
            </div>
          </>
        )}

        {tab === "strategy" && (
          <>
            <div className="an-cols2">
              <div className="an-card">
                <h3>Ideal net score <span className="an-hint">what-if, recomputed live</span></h3>
                <div className="an-wi">
                  <div className="an-wi-net">{wiNet}<small>/{analysis.totalMarks}</small></div>
                  <div className={`an-wi-delta${wiDelta === 0 ? " zero" : ""}`}>{wiDelta > 0 ? "+" : ""}{wiDelta}</div>
                  {hasPercentile && <div className="an-wi-pct"><div className="v">≈ {pctStr(wiPct)}</div><div className="l">est. percentile</div></div>}
                </div>
                {hasOpportunity ? (
                  <>
                    <label className="an-tgl">
                      <input type="checkbox" checked={skipDF} onChange={(e) => setSkipDF(e.target.checked)} />
                      <span className="an-tgl-meta"><span className="t">Skip my {idealNet.doubleFaults.count} double-faults</span><span className="d">Wrong on hard questions — cost marks and time</span></span>
                      <span className="an-gain">+{idealNet.doubleFaults.marksGain}</span>
                    </label>
                    <label className="an-tgl">
                      <input type="checkbox" checked={addME} onChange={(e) => setAddME(e.target.checked)} />
                      <span className="an-tgl-meta"><span className="t">Attempt my {idealNet.missedEasy.count} missed-easy ones</span><span className="d">Left blank, but peers &amp; your strengths say you&apos;d get them</span></span>
                      <span className="an-gain">+{idealNet.missedEasy.marksGain}</span>
                    </label>
                    <p className="an-foot">Negatives removed when you skip a low-odds question; expected marks added for a high-odds question you skipped.</p>
                  </>
                ) : (
                  <p className="an-foot">The what-if needs question difficulty to tell a double-fault from a fair miss. This paper has no peer data yet — once it does, toggles appear here showing the marks and percentile each decision is worth.</p>
                )}
              </div>

              <div className="an-card">
                <h3>Time vs accuracy <span className="an-hint">time per Q vs peers</span></h3>
                <div className="an-quad">
                  {(["quick_correct", "slow_correct", "quick_wrong", "slow_wrong"] as Quadrant[]).map((q) => {
                    const s = quad(q);
                    return (
                      <div key={q} className={`an-q ${QUAD[q].cls}`}>
                        <div className="qh">{QUAD[q].label}</div>
                        <div className="qn">{s.count}</div>
                        <div className="qm">{s.marks >= 0 ? "+" : ""}{s.marks} marks · {s.minutes} min · {QUAD[q].note}</div>
                      </div>
                    );
                  })}
                </div>
                <p className="an-foot">The <b>slow &amp; wrong</b> cell is the clearest leak — time spent to lose marks.</p>
              </div>
            </div>

            <div className="an-cols2">
              <div className="an-card">
                <h3>Where the time went <span className="an-hint">{wastePct}% wasted</span></h3>
                <div className="an-leak">
                  <div style={{ flexGrow: timeLeak.productiveSec, background: "var(--correct-text)" }} />
                  <div style={{ flexGrow: timeLeak.wrongSec, background: "var(--wrong-text)" }} />
                  <div style={{ flexGrow: Math.max(1, timeLeak.blankSec), background: "var(--ink-faint)" }} />
                  <div style={{ flexGrow: Math.max(1, timeLeak.overtimeSec), background: "var(--an-caution)" }} />
                </div>
                <ul className="an-leaklist">
                  <li><span className="sw" style={{ background: "var(--wrong-text)" }} />Time on wrong answers<b>{fmtMin(timeLeak.wrongSec)}</b></li>
                  <li><span className="sw" style={{ background: "var(--ink-faint)" }} />Time on questions left blank<b>{fmtMin(timeLeak.blankSec)}</b></li>
                  <li><span className="sw" style={{ background: "var(--an-caution)" }} />Over-time on correct answers<b>{fmtMin(timeLeak.overtimeSec)}</b></li>
                </ul>
                <p className="an-foot"><b>{fmtMin(timeLeak.negativeSec)}</b> went to questions that earned negative marks.</p>
              </div>

              <div className="an-card">
                <h3>Accuracy by difficulty <span className="an-hint">you vs peers</span></h3>
                {hasDifficulty ? (
                  <>
                    {analysis.difficulty.filter((d) => d.band !== "Unknown").map((d) => {
                      const acc = d.attempted > 0 ? Math.round((d.correct / d.attempted) * 100) : 0;
                      return (
                        <div key={d.band} className="an-row">
                          <div className="rl">{d.band}<small>{d.total} Q · attempted {d.attempted}</small></div>
                          <div className="track">
                            <div className="fill" style={{ width: `${acc}%`, background: acc >= 65 ? "var(--correct-text)" : acc >= 45 ? "var(--an-caution)" : "var(--wrong-text)" }} />
                            {d.crowdAccuracy !== null && <div className="ghost" style={{ left: `${Math.round(d.crowdAccuracy * 100)}%` }} />}
                          </div>
                          <div className="rv">{acc}%</div>
                        </div>
                      );
                    })}
                    <p className="an-foot">Bar = your accuracy; the tick = peer accuracy for that band.</p>
                  </>
                ) : (
                  <p className="an-foot">Difficulty comes from how the crowd does on each question. This paper has no peer data yet, so questions aren&apos;t banded — this fills in as more takers attempt it, or from the question-bank import.</p>
                )}
              </div>
            </div>

            <div className="an-card">
              <h3>Mistake breakdown <span className="an-hint">where your marks leaked</span></h3>
              {mistakeRows.length === 0 ? (
                <p className="an-foot">No wrong or missed-easy questions to classify — a clean run on what you attempted.</p>
              ) : (
                <>
                  {mistakeRows.map((r) => (
                    <div
                      key={r.cls}
                      className="an-mrow an-row-btn"
                      role="button"
                      tabIndex={0}
                      onClick={() => openMistake(r.cls)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMistake(r.cls); } }}
                    >
                      <span className="an-m-label">{MISTAKE_META[r.cls].label}<small>{MISTAKE_META[r.cls].hint}</small></span>
                      <span className="an-m-count">{r.count} Q</span>
                      <span className="an-m-marks">{r.recoverable} marks ›</span>
                    </div>
                  ))}
                  {dominantMistake && <p className="an-foot">Biggest leak: <b>{MISTAKE_META[dominantMistake.cls].label}</b> — {dominantMistake.recoverable} recoverable marks. Tap a type to review those questions.</p>}
                </>
              )}
            </div>
          </>
        )}

        {tab === "topics" && (
          <div className="an-card">
            <h3>Topic mastery <span className="an-hint">topics you attempted · weakest first</span></h3>
            {attemptedTopics.length === 0 && <p className="an-foot">You didn&apos;t attempt enough questions to break this down by topic.</p>}
            {attemptedTopics.map((t) => (
              <div
                key={t.topic}
                className="an-row an-row-btn"
                role="button"
                tabIndex={0}
                onClick={() => openTopic(t.topic)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openTopic(t.topic); } }}
              >
                <div className="rl rl-wide">{t.topic}<small>{t.correct}/{t.attempted} correct{t.total > t.attempted ? ` · ${t.total - t.attempted} skipped` : ""}</small></div>
                <div className="track">
                  <div className="fill" style={{ width: `${Math.max(4, t.accuracy)}%`, background: topicColor(t.accuracy) }} />
                </div>
                <div className="rv">{t.accuracy}% ›</div>
              </div>
            ))}
            {skippedTopics.length > 0 && (
              <div className="an-skip">
                <div className="an-skip-h">Not attempted · {skippedTopics.length}</div>
                <div className="an-chips">
                  {skippedTopics.map((t) => (
                    <button key={t.topic} type="button" className="an-chip2" onClick={() => openTopic(t.topic)}>{t.topic}{t.total > 1 ? ` ×${t.total}` : ""}</button>
                  ))}
                </div>
              </div>
            )}
            <p className="an-note">
              Per-topic accuracy from one mock is a small sample — often one or two questions a topic — so it firms up across mocks. Peer difficulty comes from StudyNaksha takers of this paper{sample !== null ? ` (${sample} so far)` : ""} and never shows a fabricated number.
            </p>
          </div>
        )}

        {tab === "compare" && (
          <div className="an-card">
            <h3>Question analysis <span className="an-hint">{canExpand ? "tap a row for its solution" : "your attempt vs the crowd"}</span></h3>
            {(topicFilter || mistakeFilter) && (
              <div className="an-filter">
                <span>Showing <b>{topicFilter ?? (mistakeFilter ? MISTAKE_META[mistakeFilter].label : "")}</b> · {shownQuestions.length}</span>
                <button type="button" onClick={clearFilters}>Clear ✕</button>
              </div>
            )}
            <div className="an-cmp-wrap">
              <table className="an-cmp">
                <thead><tr><th>#</th><th className="l">Topic</th><th>Section</th><th>Marks</th><th>Your time</th><th>Peer avg</th><th>Peer acc.</th><th>Verdict</th></tr></thead>
                <tbody>
                  {shownQuestions.map((q) => {
                    const isOpen = expanded === q.questionId;
                    const rowCls = `${q.selection === "missed_easy" || q.selection === "double_fault" ? "miss " : ""}${canExpand ? "clk " : ""}${isOpen ? "open" : ""}`.trim();
                    return (
                      <Fragment key={q.questionId}>
                        <tr className={rowCls} onClick={() => toggleExpand(q.questionId)}>
                          <td className="mono">{canExpand ? (isOpen ? "▾ " : "▸ ") : ""}{qIndex.get(q.questionId)}</td>
                          <td className="l">{q.topic ?? "—"}</td>
                          <td>{q.section}</td>
                          <td className={`num${q.marks < 0 ? " neg" : ""}`}>{q.marks > 0 ? "+" : ""}{q.marks}</td>
                          <td className={`mono${q.timeSpentSeconds > q.benchmarkSec * 1.5 ? " ot" : ""}`}>{fmtClock(q.timeSpentSeconds)}</td>
                          <td className="mono">{fmtClock(q.benchmarkSec)}</td>
                          <td>{q.crowdAccuracy !== null ? `${Math.round(q.crowdAccuracy * 100)}%` : "—"}</td>
                          <td><span className={`an-tag ${SELECTION_TAG[q.selection].cls}`}>{SELECTION_TAG[q.selection].text}</span></td>
                        </tr>
                        {isOpen && canExpand && (
                          <tr className="an-exp"><td colSpan={8}>{renderSolution(q.questionId)}</td></tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="an-cmp-cards">
              {shownQuestions.map((q) => {
                const isOpen = expanded === q.questionId;
                return (
                  <div key={q.questionId} className={`an-qcard${q.selection === "missed_easy" || q.selection === "double_fault" ? " miss" : ""}`}>
                    <div
                      className="an-qcard-btn"
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleExpand(q.questionId)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleExpand(q.questionId); } }}
                    >
                      <div className="top"><span>Q{qIndex.get(q.questionId)} · {q.topic ?? "—"} · {q.section}</span><span className={`an-tag ${SELECTION_TAG[q.selection].cls}`}>{SELECTION_TAG[q.selection].text}</span></div>
                      <div className="met">
                        <span>Marks<b className={q.marks < 0 ? "neg" : ""}>{q.marks > 0 ? "+" : ""}{q.marks}</b></span>
                        <span>Your time<b>{fmtClock(q.timeSpentSeconds)}</b></span>
                        <span>Peer acc.<b>{q.crowdAccuracy !== null ? `${Math.round(q.crowdAccuracy * 100)}%` : "—"}</b></span>
                      </div>
                    </div>
                    {isOpen && canExpand && <div className="an-exp-m">{renderSolution(q.questionId)}</div>}
                  </div>
                );
              })}
            </div>
            <p className="an-foot">
              {canExpand ? "Tap any question to open its full solution right here." : "Solutions open here once your attempt is loaded."}
              {reviewHref && <> Or <Link href={reviewHref} className="an-inline-link">the full one-by-one review →</Link></>}
            </p>
          </div>
        )}

        {tab === "progress" && (() => {
          // Only this paper's exam: CAT and XAT nets are out of different totals and marking.
          const exam = examOfSlug(analysis.paperSlug);
          const points = trend.filter((p) => examOfSlug(p.paperSlug) === exam);
          const paperName = (slug: string) => { const m = getPyqPaper(slug); return m ? pyqPaperLabel(m) : slug; };
          const recent = [...points].reverse();
          const first = points[0];
          const last = points[points.length - 1];
          return (
            <div className="an-card">
              <h3>Your {exam} mocks over time <span className="an-hint">{points.length} with analysis</span></h3>
              {points.length === 0 && <p className="an-foot">Take a few mocks and your score, accuracy and time-waste will trend here.</p>}
              {points.length >= 2 && first && last && (
                <p className="an-sentence" style={{ marginTop: 0 }}>
                  Net <b>{first.net} → {last.net}</b> over {points.length} mocks {last.net > first.net ? "↑" : last.net < first.net ? "↓" : "→"} · accuracy {first.accuracy}% → {last.accuracy}% · time wasted {first.wastePct}% → {last.wastePct}%
                </p>
              )}
              {recent.map((p) => (
                <div key={p.completedAt + p.paperSlug} className={`an-trow${p.paperSlug === analysis.paperSlug ? " cur" : ""}`}>
                  <div className="an-t-name">{paperName(p.paperSlug)}{p.paperSlug === analysis.paperSlug ? " · this mock" : ""}<small>{p.accuracy}% accuracy · {p.wastePct}% wasted{p.percentile !== null ? ` · ≈${p.percentile} %ile` : ""}</small></div>
                  <div className="track"><div className="fill" style={{ width: `${Math.round((p.net / p.totalMarks) * 100)}%`, background: "var(--ink)" }} /></div>
                  <div className="rv">{p.net}</div>
                </div>
              ))}
              {points.length > 0 && <p className="an-foot">One mock is noisy — this sharpens across many. Bar is net score out of the paper total.</p>}
            </div>
          );
        })()}
      </div>
    </div>
  );
}

const CSS = `
.an-root{ --an-caution:var(--caution-text); color:var(--ink); font-variant-numeric:tabular-nums; background:var(--paper); }
.an-root *{ box-sizing:border-box; }
.an-shell{ max-width:1040px; margin:0 auto; padding:24px 16px 96px; }
@media (min-width:768px){ .an-shell{ padding:32px 32px 96px; } }
.an-ctx{ display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; padding:0 0 16px; }
.an-ctx-back{ font-size:14px; font-weight:500; color:var(--ink-soft); text-decoration:none; }
.an-ctx-back:hover{ color:var(--ink); text-decoration:underline; text-underline-offset:3px; }
.an-ctx-title{ font-size:20px; font-weight:600; letter-spacing:-.01em; color:var(--ink); }
.an-ctx-sub{ font-size:14px; color:var(--ink-faint); }
.an-chip{ font-family:var(--nk-mono); font-size:12px; padding:2px 8px; border-radius:4px; background:var(--paper-sunk); color:var(--ink-soft); }
.an-tabs{ display:flex; gap:24px; margin-bottom:32px; overflow-x:auto; border-bottom:1px solid var(--rule); scrollbar-width:none; }
.an-tabs::-webkit-scrollbar{ display:none; }
.an-tab{ position:relative; white-space:nowrap; border:0; background:transparent; color:var(--ink-faint); padding:12px 0; font-weight:500; font-size:14px; font-family:inherit; cursor:pointer; transition:color 150ms var(--nk-ease); }
.an-tab:hover{ color:var(--ink); }
.an-tab[aria-selected="true"]{ color:var(--ink); }
.an-tab[aria-selected="true"]::after{ content:""; position:absolute; left:0; right:0; bottom:-1px; height:2px; background:var(--ink); }
.an-head{ padding:0 0 32px; margin-bottom:32px; border-bottom:2px solid var(--ink); }
.an-score{ margin:0; font-size:clamp(48px,7vw,72px); font-weight:600; line-height:1; letter-spacing:-.03em; }
.an-score small{ font-size:18px; font-weight:500; letter-spacing:0; color:var(--ink-faint); }
.an-score-line{ display:flex; flex-wrap:wrap; gap:8px 24px; margin:16px 0 0; font-size:16px; line-height:1.5; color:var(--ink-soft); }
.an-score-line b{ font-weight:600; color:var(--ink); }
.an-score-count{ margin:8px 0 0; font-family:var(--nk-mono); font-size:13px; color:var(--ink-faint); }
.an-cols2{ display:grid; grid-template-columns:1fr 1fr; gap:48px; margin-bottom:48px; }
.an-card{ margin-bottom:48px; }
.an-cols2 .an-card{ margin-bottom:0; }
.an-card h3{ font-size:17px; color:var(--ink); font-weight:600; letter-spacing:-.005em; margin:0 0 16px; display:flex; gap:12px; align-items:baseline; flex-wrap:wrap; }
.an-hint{ font-weight:400; color:var(--ink-faint); font-size:13px; }
.an-foot{ color:var(--ink-faint); font-size:13px; margin:12px 0 0; line-height:1.55; }
.an-tbl{ width:100%; border-collapse:collapse; border-top:2px solid var(--ink); }
.an-tbl th,.an-tbl td{ text-align:right; padding:12px 8px; font-size:14px; border-bottom:1px solid var(--rule); }
.an-tbl th{ color:var(--ink-faint); font-weight:500; font-size:13px; }
.an-tbl td{ font-family:var(--nk-mono); font-size:13px; }
.an-tbl td:first-child,.an-tbl th:first-child{ text-align:left; font-family:var(--nk-sans); font-weight:500; padding-left:0; }
.an-tbl .tot td{ font-weight:600; color:var(--ink); }
.num{ font-variant-numeric:tabular-nums; }
.an-opp{ display:flex; flex-direction:column; }
.an-sentence{ font-size:16px; line-height:1.6; margin:0 0 16px; color:var(--ink-soft); }
.an-sentence b{ font-weight:600; color:var(--ink); }
.an-link{ display:inline-block; background:none; border:0; color:var(--ink); font-weight:500; font-size:14px; font-family:inherit; cursor:pointer; padding:0; text-decoration:underline; text-underline-offset:3px; text-decoration-color:var(--rule-hard); align-self:flex-start; }
.an-link:hover{ text-decoration-color:currentColor; }
.an-wi{ display:flex; align-items:flex-end; gap:16px; margin-bottom:16px; flex-wrap:wrap; }
.an-wi-net{ font-size:44px; font-weight:600; line-height:1; letter-spacing:-.03em; }
.an-wi-net small{ font-size:16px; color:var(--ink-faint); font-weight:500; letter-spacing:0; }
.an-wi-delta{ font-family:var(--nk-mono); font-size:15px; font-weight:500; color:var(--correct-text); padding-bottom:4px; }
.an-wi-delta.zero{ color:var(--ink-faint); }
.an-wi-pct{ margin-left:auto; text-align:right; }
.an-wi-pct .v{ font-size:24px; font-weight:600; }
.an-wi-pct .l{ font-size:12px; color:var(--ink-faint); }
.an-tgl{ display:flex; align-items:center; gap:12px; padding:12px 0; border-top:1px solid var(--rule); cursor:pointer; }
.an-tgl input{ width:20px; height:20px; accent-color:var(--ink); flex:none; }
.an-tgl-meta{ flex:1; }
.an-tgl-meta .t{ font-weight:500; font-size:15px; display:block; }
.an-tgl-meta .d{ font-size:13px; color:var(--ink-faint); }
.an-gain{ font-family:var(--nk-mono); font-size:13px; color:var(--correct-text); }
.an-quad{ display:grid; grid-template-columns:1fr 1fr; gap:1px; background:var(--rule); border-top:2px solid var(--ink); }
.an-q{ background:var(--paper); padding:16px 12px 16px 0; }
.an-q:nth-child(2n){ padding-left:16px; }
.an-q .qh{ font-size:13px; font-weight:500; color:var(--ink-soft); }
.an-q .qn{ font-size:28px; font-weight:600; margin-top:4px; letter-spacing:-.02em; }
.an-q .qm{ font-family:var(--nk-mono); font-size:12px; color:var(--ink-faint); margin-top:4px; }
.an-q.qc .qn{ color:var(--correct-text); }
.an-q.qw .qn{ color:var(--an-caution); }
.an-q.sw .qn{ color:var(--wrong-text); }
.an-leak{ display:flex; height:12px; border-radius:6px; overflow:hidden; gap:2px; }
.an-leak div{ min-width:2px; }
.an-leaklist{ list-style:none; margin:16px 0 0; padding:0; display:grid; gap:8px; }
.an-leaklist li{ display:flex; align-items:center; gap:12px; font-size:14px; color:var(--ink-soft); }
.an-leaklist li .sw{ width:8px; height:8px; border-radius:50%; flex:none; }
.an-leaklist li b{ margin-left:auto; font-family:var(--nk-mono); font-weight:400; font-size:13px; color:var(--ink); }
.an-row{ display:grid; grid-template-columns:160px 1fr 56px; align-items:center; gap:12px; margin:8px 0; }
.rl-wide{ grid-column:auto; }
.an-row .rl{ font-size:14px; font-weight:500; }
.an-row .rl small{ color:var(--ink-faint); font-weight:400; display:block; font-size:12px; }
.track{ height:8px; background:var(--paper-sunk); border-radius:4px; position:relative; overflow:hidden; }
.fill{ height:100%; border-radius:4px; }
.ghost{ position:absolute; top:50%; transform:translateY(-50%); width:2px; height:14px; background:var(--ink); border-radius:1px; }
.an-row .rv{ text-align:right; font-family:var(--nk-mono); font-size:13px; }
.an-note{ display:block; font-size:13px; color:var(--ink-faint); margin-top:24px; line-height:1.55; max-width:66ch; }
.an-cmp-wrap{ overflow-x:auto; }
.an-cmp{ width:100%; min-width:640px; border-collapse:collapse; border-top:2px solid var(--ink); }
.an-cmp th,.an-cmp td{ padding:10px 8px; font-size:13px; text-align:center; border-bottom:1px solid var(--rule); white-space:nowrap; }
.an-cmp th{ color:var(--ink-faint); font-weight:500; }
.an-cmp td.l,.an-cmp th.l{ text-align:left; }
.an-cmp tr.miss td:first-child{ box-shadow:inset 3px 0 0 var(--wrong-text); }
.an-cmp .neg{ color:var(--wrong-text); }
.an-cmp .ot{ color:var(--an-caution); }
.mono{ font-family:var(--nk-mono); font-variant-numeric:tabular-nums; }
.an-tag{ font-size:12px; font-weight:500; padding:2px 8px; border-radius:4px; background:var(--paper-sunk); color:var(--ink-soft); }
.an-tag.g{ background:var(--correct-wash); color:var(--correct-text); }
.an-tag.r{ background:var(--wrong-wash); color:var(--wrong-text); }
.an-tag.y{ background:var(--paper-sunk); color:var(--ink); }
.an-tag.n{ background:var(--paper-sunk); color:var(--ink-faint); }
.an-cmp-cards{ display:none; }
.an-qcard{ border-bottom:1px solid var(--rule); padding:12px 0; }
.an-qcard.miss{ box-shadow:inset 3px 0 0 var(--wrong-text); padding-left:12px; }
.an-qcard .top{ display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:13px; color:var(--ink-soft); }
.an-qcard .met{ display:grid; grid-template-columns:repeat(3,1fr); gap:8px; font-size:12px; color:var(--ink-faint); margin-top:8px; }
.an-qcard .met b{ display:block; font-family:var(--nk-mono); font-weight:400; font-size:14px; color:var(--ink); margin-top:2px; }
.an-qcard .met b.neg{ color:var(--wrong-text); }
.an-ww{ display:grid; grid-template-columns:1fr 1fr; gap:48px; }
.an-ww-h{ font-size:15px; font-weight:600; margin-bottom:4px; }
.an-ww-h.good::before{ content:"✓ "; color:var(--correct-text); }
.an-ww-h.bad::before{ content:"✗ "; color:var(--wrong-text); }
.an-ww-line{ font-size:14px; color:var(--ink-soft); margin:0 0 12px; line-height:1.55; }
.an-list{ list-style:none; margin:0; padding:0; border-top:1px solid var(--rule); }
.an-list li{ border-bottom:1px solid var(--rule); }
.an-list-btn{ display:flex; width:100%; justify-content:space-between; gap:16px; padding:10px 0; background:none; border:0; font:inherit; font-size:14px; color:var(--ink); cursor:pointer; text-align:left; }
.an-list-btn:hover span:first-child{ text-decoration:underline; text-underline-offset:3px; }
.an-chips{ display:flex; flex-wrap:wrap; gap:8px; }
.an-chip2{ font-size:13px; font-weight:500; padding:6px 10px; border-radius:8px; border:1px solid var(--rule-firm); background:transparent; color:var(--ink); font-family:inherit; cursor:pointer; }
.an-chip2:hover{ border-color:var(--rule-hard); background:var(--paper-sunk); }
.an-ww-empty{ font-size:13px; color:var(--ink-faint); padding:10px 0; }
.an-skip{ margin-top:24px; }
.an-skip-h{ font-size:14px; font-weight:500; color:var(--ink-soft); margin-bottom:12px; }
.an-mrow{ grid-template-columns:1fr auto auto; align-items:center; gap:16px; padding:12px 0; }
.an-m-label{ font-size:15px; font-weight:500; }
.an-m-label small{ display:block; font-weight:400; font-size:13px; color:var(--ink-faint); }
.an-m-count{ font-family:var(--nk-mono); font-size:13px; color:var(--ink-faint); }
.an-m-marks{ font-family:var(--nk-mono); font-size:13px; color:var(--wrong-text); white-space:nowrap; }
.an-trow{ display:grid; grid-template-columns:1.3fr 1fr 48px; align-items:center; gap:16px; padding:12px 0; border-bottom:1px solid var(--rule); }
.an-trow.cur .an-t-name{ font-weight:600; }
.an-t-name{ font-size:14px; font-weight:500; }
.an-t-name small{ display:block; font-weight:400; font-size:12px; color:var(--ink-faint); }
.an-row-btn{ display:grid; width:100%; text-align:left; background:none; border:0; border-bottom:1px solid var(--rule); font:inherit; cursor:pointer; padding:8px 0; }
.an-row-btn:hover .rl,.an-row-btn:hover .an-m-label{ text-decoration:underline; text-underline-offset:3px; }
.an-filter{ display:flex; align-items:center; gap:12px; font-size:14px; background:var(--paper-sunk); border-radius:8px; padding:8px 12px; margin-bottom:16px; }
.an-filter b{ font-weight:600; }
.an-filter button{ margin-left:auto; background:none; border:0; color:var(--ink); font-weight:500; font-family:inherit; cursor:pointer; font-size:13px; text-decoration:underline; text-underline-offset:3px; }
.an-cmp tr.clk{ cursor:pointer; }
.an-cmp tr.clk:hover td{ background:var(--paper-sunk); }
.an-cmp tr.open td{ background:var(--paper-sunk); }
.an-exp td{ padding:0 !important; background:transparent !important; text-align:left !important; }
.an-sol{ padding:16px 0 24px; text-align:left; max-width:880px; white-space:normal; }
.an-sol-h{ font-size:14px; font-weight:600; color:var(--ink); margin-bottom:12px; }
.an-qcard-btn{ width:100%; text-align:left; background:none; border:0; font:inherit; cursor:pointer; padding:0; color:inherit; }
.an-exp-m{ margin-top:12px; }
.an-inline-link{ color:var(--ink); font-weight:500; text-decoration:underline; text-underline-offset:3px; }
@media (max-width:767px){
  .an-cols2{ grid-template-columns:1fr; gap:48px; }
  .an-ww{ grid-template-columns:1fr; gap:32px; }
  .an-ctx-sub{ display:none; }
  .an-cmp-wrap{ display:none; }
  .an-cmp-cards{ display:block; }
  .an-row{ grid-template-columns:120px 1fr 48px; }
  .an-score-line{ flex-direction:column; gap:4px; }
}
`;
