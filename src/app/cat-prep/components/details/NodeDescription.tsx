// NodeDescription — what the subtopic covers, set at reading size
"use client";

export default function NodeDescription({ originalDesc }: { originalDesc: string }) {
  return (
    <section className="nk-reader__section">
      <h3 className="nk-reader__label">What it covers</h3>
      {originalDesc ? (
        <p className="nk-reader__prose">{originalDesc}</p>
      ) : (
        <p className="nk-reader__empty">No description yet</p>
      )}
    </section>
  );
}
