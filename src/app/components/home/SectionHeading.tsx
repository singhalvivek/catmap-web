// SectionHeading — shared heading block for the home page sections
type Props = {
  eyebrow: string;
  title: string;
  note?: string;
  /** False when the parent section owns the full-width rule, as in a split layout. */
  rule?: boolean;
};

export default function SectionHeading({ eyebrow, title, note, rule = true }: Props) {
  return (
    <div>
      {rule && <div style={{ height: 3, background: "var(--ink)", marginBottom: 20 }} />}

      <p className="ed-kicker" style={{ margin: "0 0 8px" }}>
        {eyebrow}
      </p>

      <h2
        className="display"
        style={{
          fontSize: "clamp(30px, 3.8vw, 42px)",
          color: "var(--ink)",
          margin: 0,
        }}
      >
        {title}
      </h2>

      {note && (
        <p
          style={{
            fontSize: 16,
            lineHeight: 1.6,
            color: "var(--ink-soft)",
            margin: "12px 0 0",
            maxWidth: "58ch",
          }}
        >
          {note}
        </p>
      )}
    </div>
  );
}
