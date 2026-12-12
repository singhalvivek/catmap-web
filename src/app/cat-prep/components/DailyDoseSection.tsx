// DailyDoseSection — Daily Dose body: short intro + today's challenge card.
"use client";

import DailyChallengeCard from "./DailyChallengeCard";

export default function DailyDoseSection() {
  return (
    <div>
      {/* Intro */}
      <div
        style={{
          background: "var(--paper-sunk)",
          padding: "16px 18px",
          marginBottom: 24,
          borderLeft: "3px solid var(--accent)",
        }}
      >
        <p className="font-bold" style={{ fontSize: 14, margin: "0 0 4px" }}>
          One thing a day. That&apos;s it.
        </p>
        <p style={{ fontSize: 13, color: "var(--ink-soft)", margin: 0, lineHeight: 1.6 }}>
          Take the timed Daily Challenge to keep your problem-solving warm. Do it every day to keep
          your streak alive.
        </p>
      </div>

      {/* Today's challenge */}
      <DailyChallengeCard />

      {/* Why a daily habit */}
      <div style={{ marginTop: 32, paddingTop: 28, borderTop: "1px solid var(--rule)" }}>
        <h2
          className="font-extrabold"
          style={{ fontSize: 20, margin: "0 0 8px", letterSpacing: "-0.3px" }}
        >
          Why a daily habit beats cramming
        </h2>
        <p style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 24px", lineHeight: 1.6 }}>
          CAT rewards consistency, not bursts. A few focused minutes every day compounds into the
          reading speed, vocabulary, and calculation fluency that decide your percentile.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
            gap: 14,
          }}
        >
          {[
            {
              title: "Stay exam-warm",
              body: "A short timed challenge every day keeps section pacing and accuracy from going rusty between full mocks.",
            },
            {
              title: "Build a streak",
              body: "Showing up daily is the habit toppers credit most. The streak turns 'I should study' into 'I already did today'.",
            },
          ].map((item) => (
            <div
              key={item.title}
              style={{
                background: "var(--paper-sunk)",
                padding: "16px 16px",
                borderLeft: "3px solid var(--accent)",
              }}
            >
              <div className="font-bold" style={{ fontSize: 13, marginBottom: 6 }}>
                {item.title}
              </div>
              <p style={{ fontSize: 13, color: "var(--ink-soft)", margin: 0, lineHeight: 1.55 }}>{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
