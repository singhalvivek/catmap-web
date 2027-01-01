// page — /cat-prep/practice/pyq-by-topic: every CAT past-paper question on one topic, from the years you pick; XAT's picker is /cat-prep/practice/xat-pyq-by-topic
import PyqTopicHub, { pyqTopicHubMetadata, type PyqTopicSearchParams } from "./PyqTopicHub";

export const metadata = pyqTopicHubMetadata("CAT");

export default function PyqByTopicPage({ searchParams }: { searchParams: PyqTopicSearchParams }) {
  return <PyqTopicHub exam="CAT" searchParams={searchParams} />;
}
