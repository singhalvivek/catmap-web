// ComprehensionBlock — renders the reading passage with its images placed inline
import type { Comprehension } from "../../../models/dailyChallenge";
import MathText from "./MathText";
import InlineImageText from "./InlineImageText";

export default function ComprehensionBlock({
  comprehension,
}: {
  comprehension: Comprehension;
}) {
  return (
    <div
      style={{
        background: "var(--paper-sunk)",
        border: "1px solid var(--rule)",
        borderLeft: "3px solid var(--rule-firm)",
        borderRadius: 8,
        padding: "16px 20px",
        marginBottom: 18,
        textAlign: "left",
      }}
    >
      <span
        className="font-bold"
        style={{
          fontSize: 10.5,
          letterSpacing: "0.6px",
          textTransform: "uppercase",
          color: "var(--accent-text)",
          display: "block",
          marginBottom: 12,
        }}
      >
        Passage
      </span>
      <InlineImageText
        text={comprehension.text}
        imageUrls={comprehension.imageUrls}
        imagePositions={comprehension.imagePositions}
        imgAlt="Passage illustration"
        imgStyle={{ maxWidth: "100%", borderRadius: 6, marginBottom: 12 }}
        renderParagraph={(segment, key) => (
          <p
            key={key}
            style={{
              fontSize: 14.5,
              color: "var(--ink)",
              lineHeight: 1.8,
              margin: "0 0 12px",
              textAlign: "left",
              whiteSpace: "pre-line",
            }}
          >
            <MathText text={segment} />
          </p>
        )}
      />
    </div>
  );
}
