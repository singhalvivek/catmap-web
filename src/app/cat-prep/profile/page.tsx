// page — the learner profile / activity dashboard
import type { Metadata } from "next";
import ProfileDashboard from "./ProfileDashboard";

export const metadata: Metadata = {
  title: "Your Profile — StudyNaksha",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <ProfileDashboard />;
}
