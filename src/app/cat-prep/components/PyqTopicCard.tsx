// PyqTopicCard — the Practice tab's link to past-paper questions drilled one topic at a time
import Link from "next/link";
import { PYQ_TOPIC_PRACTICE } from "@/constants/routes";
import { PYQ_TOPIC_EARLIEST_YEAR, PYQ_TOPIC_LATEST_YEAR } from "@/constants/pyqTopics";

export default function PyqTopicCard() {
  return (
    <div className="np-next__aside">
      <Link href={PYQ_TOPIC_PRACTICE} className="np-next__aside-link">
        Past-paper questions by topic
      </Link>
      <span className="np-next__meta">
        One topic across the {PYQ_TOPIC_EARLIEST_YEAR}–{PYQ_TOPIC_LATEST_YEAR} papers
      </span>
    </div>
  );
}
