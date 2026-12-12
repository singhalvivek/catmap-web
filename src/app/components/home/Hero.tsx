// Hero — home page opening: one claim, one action, and the real roadmap beside it
import Link from "next/link";
import RoadmapPreview from "./RoadmapPreview";
import { HOME_COUNTS, NEWEST_PYQ } from "@/app/lib/homeCounts";

export default function Hero() {
  return (
    <section
      data-section="hero"
      style={{ padding: "clamp(36px, 5vw, 64px) 0 clamp(40px, 5vw, 60px)" }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 7fr) minmax(0, 4.6fr)",
          gap: "clamp(32px, 4vw, 56px)",
          alignItems: "start",
        }}
        className="hero-grid"
      >
        {/* The page's one entrance: the hero copy fades up together, nothing else moves. */}
        <div className="reveal">
          <p className="ed-kicker" style={{ margin: "0 0 20px" }}>
            Free · No account needed
          </p>

          {/*
            Capped at 50px rather than 76: at 1440 the left column is ~600px, and the second
            sentence overflowed it. `text-wrap: balance` evens the break at narrow widths.
            Hierarchy comes from size alone (U006): the coloured italic "last paper" was the
            single-word-in-teal move U001 itself called a template tell.
          */}
          <h1
            className="display"
            style={{
              fontSize: "clamp(34px, 4.6vw, 50px)",
              color: "var(--ink)",
              margin: "0 0 24px",
              textWrap: "balance",
            }}
          >
            <span style={{ display: "block" }}>Start at the first topic.</span>
            <span style={{ display: "block" }}>Finish at the last paper.</span>
          </h1>

          <p
            style={{
              fontSize: "clamp(17px, 1.7vw, 19px)",
              lineHeight: 1.6,
              color: "var(--ink-soft)",
              maxWidth: "50ch",
              margin: "0 0 32px",
            }}
          >
            A free, self-paced route through the CAT: the syllabus in order, a question set
            for every chapter, and the official past papers to sit when you are ready.
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              flexWrap: "wrap",
            }}
          >
            <Link href="/cat-prep" className="ed-cta">
              Open the syllabus
            </Link>
            <Link href="/cat-prep/pyq" className="ed-link-strong">
              or sit a past paper
            </Link>
          </div>

          {/* Footnote. Fills the column under the action so the hero balances against the
              plate, and answers the three objections a cold visitor arrives with. */}
          <p
            style={{
              marginTop: 36,
              paddingTop: 16,
              borderTop: "1px solid var(--rule-firm)",
              fontSize: 14,
              lineHeight: 1.6,
              color: "var(--ink-soft)",
              maxWidth: "46ch",
            }}
          >
            No sign-up, no advertisements, nothing paid. Built on{" "}
            {HOME_COUNTS.pyqPapers} official papers and {HOME_COUNTS.resourceLinks} free
            lessons.
            {NEWEST_PYQ && (
              <>
                {" "}
                Newest:{" "}
                <Link
                  href={NEWEST_PYQ.href}
                  style={{
                    color: "var(--accent-text)",
                    fontWeight: 500,
                    textDecoration: "underline",
                    textUnderlineOffset: 2,
                  }}
                >
                  {NEWEST_PYQ.label}
                </Link>
                .
              </>
            )}
          </p>
        </div>

        <RoadmapPreview />
      </div>
    </section>
  );
}
