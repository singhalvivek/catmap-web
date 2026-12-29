// revision/[subtopicId] — GET /api/revision/<subtopicId>: one subtopic's revision notes with "Asked in", prerendered for the lesson reader
import { NextResponse } from "next/server";
import data from "@/app/cat-prep/data.json";
import type { Node } from "@/app/cat-prep/models/node";
import { revisionNotesView } from "@/app/cat-prep/lib/revision";

// Built once per subtopic at build time, so opening a subtopic from the roadmap costs a static file.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return (data as Node[])
    .filter((n) => n.type === "SUBTOPIC")
    .map((n) => ({ subtopicId: String(n.id) }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ subtopicId: string }> }) {
  const { subtopicId } = await params;
  const notes = revisionNotesView(Number(subtopicId));
  return notes
    ? NextResponse.json(notes)
    : NextResponse.json({ error: "No revision notes for this subtopic" }, { status: 404 });
}
