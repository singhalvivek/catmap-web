// ContentUpdated — the visible "Updated 30 December 2026" line, from the same date the page's JSON-LD carries
import type { ContentDates } from "@/constants/contentDates";
import { formatISTDateFull } from "@/lib/dateIST";

export default function ContentUpdated({ dates }: { dates: ContentDates }) {
  return (
    <p className="nk-updated">
      Updated <time dateTime={dates.modified}>{formatISTDateFull(dates.modified)}</time>
    </p>
  );
}
