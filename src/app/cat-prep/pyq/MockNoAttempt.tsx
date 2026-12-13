// MockNoAttempt — what the analysis and review pages show before this paper's mock has been sat
import Link from "next/link";

export default function MockNoAttempt({ paperSlug, reason }: { paperSlug: string; reason: string }) {
  return (
    <div className="gate">
      <h1 className="display gate__title">No attempt yet</h1>
      <p className="gate__reason">{reason}</p>
      <div className="gate__actions">
        <Link href={`/cat-prep/pyq/${paperSlug}/mock`} className="ed-btn" data-weight="primary">
          Sit the mock
        </Link>
        <Link href={`/cat-prep/pyq/${paperSlug}`} className="ed-btn" data-weight="quiet">
          Read the paper instead
        </Link>
      </div>
    </div>
  );
}
