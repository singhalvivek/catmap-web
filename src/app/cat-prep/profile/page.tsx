// page — the learner profile: progress on each line, activity, mock scores and your details
import type { Metadata } from "next";
import data from "../data.json";
import { buildTree } from "../lib/buildTree";
import type { Node } from "../models/node";
import ProfileDashboard from "./ProfileDashboard";

export const metadata: Metadata = {
  title: "Your Profile — StudyNaksha",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  // The syllabus tree is built here so the client gets the three sections, not data.json.
  const sections = buildTree(data as Node[])[0]?.children ?? [];
  return <ProfileDashboard sections={sections} />;
}
