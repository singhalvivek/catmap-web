// page — the spaced re-try player: questions the student first got wrong, back after 1, 3, 7 and 21 days
import type { Metadata } from "next";
import ReviewSession from "./ReviewSession";

export const metadata: Metadata = {
  title: "Your reviews",
  robots: { index: false, follow: false },
};

export default function ReviewPage() {
  return <ReviewSession />;
}
