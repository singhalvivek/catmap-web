// page — /cat-prep/practice/xat-pyq-by-topic: every XAT past-paper question on one topic, from the years you pick; each topic's own page lives under /cat-prep/practice/pyq-by-topic
import PyqTopicHub, { pyqTopicHubMetadata, type PyqTopicSearchParams } from "../pyq-by-topic/PyqTopicHub";

export const metadata = pyqTopicHubMetadata("XAT");

export default function XatPyqByTopicPage({ searchParams }: { searchParams: PyqTopicSearchParams }) {
  return <PyqTopicHub exam="XAT" searchParams={searchParams} />;
}
