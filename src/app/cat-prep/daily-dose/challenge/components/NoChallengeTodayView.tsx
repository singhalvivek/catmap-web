// NoChallengeTodayView — empty state when no test exists for today's date
import Link from "next/link";
import ChallengeNotice from "../../ChallengeNotice";
import { PRACTICE_INDEX } from "@/constants/routes";
import { formatISTDateLong } from "@/lib/dateIST";

export default function NoChallengeTodayView({ date }: { date: string }) {
  return (
    <ChallengeNotice
      title="No challenge today"
      reason={`There is no set for ${formatISTDateLong(date)}. A new one is published every day, so check back tomorrow. A practice set keeps the habit going until then.`}
    >
      <Link href={PRACTICE_INDEX} className="ed-btn" data-weight="primary">
        Practise instead
      </Link>
      <Link href="/cat-prep" className="ed-btn" data-weight="quiet">
        Back to the syllabus
      </Link>
    </ChallengeNotice>
  );
}
