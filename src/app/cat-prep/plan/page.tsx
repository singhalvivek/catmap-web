// page — the personal plan: what to do next, the goal and where the student stands, and which topics to work on now or later
import { Suspense } from "react";
import type { Metadata } from "next";
import MyPlan from "./MyPlan";

export const metadata: Metadata = {
  title: "Your plan",
  robots: { index: false, follow: false },
};

export default function MyPlanPage() {
  // MyPlan reads ?edit=chapters (the chapter picker), which needs a Suspense boundary to prerender.
  return (
    <Suspense>
      <MyPlan />
    </Suspense>
  );
}
