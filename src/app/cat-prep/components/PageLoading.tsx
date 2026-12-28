// PageLoading — the full-page "Loading…" the timed-test, review and analysis pages show while they cannot tell what to show yet
export default function PageLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--paper)" }}>
      <p className="ed-muted" style={{ fontSize: 15 }}>Loading…</p>
    </div>
  );
}
