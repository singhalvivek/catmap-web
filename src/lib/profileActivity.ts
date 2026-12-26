// profileActivity — server-side aggregation of a user's Mongo-tracked activity for the dashboard.
// Pulls mocks, daily challenges and PYQ one-by-one practice (all carry a server timestamp)
// into a per-day activity map + totals + a current streak. Firestore-tracked activity (lectures,
// percentyl practice) is layered on the client.

import { getDb } from "./mongodb";
import { PYQ_ATTEMPTS_COLLECTION, PYQ_PRACTICE_SESSIONS_COLLECTION, QUIZ_ATTEMPTS_COLLECTION } from "@/constants/collections";
import type { DayActivity, ProfileActivity } from "@/app/cat-prep/models/profile";

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

type QResp = { given: number | null };
type Section = { responses?: Record<string, QResp> };
type MockDoc = { createdAt: Date; totalQuestions?: number; analysis?: { attempted?: number } | null };
type QuizDoc = { createdAt: Date; result?: { sections?: Section[] } };
type SessEvent = { type: string; q?: number; value?: string };
type SessDoc = { createdAt: Date; events?: SessEvent[]; questionIds?: string[] };

function countAnswered(sections: Section[] | undefined): number {
  return (sections ?? []).reduce(
    (sum, sec) => sum + Object.values(sec.responses ?? {}).filter((r) => r.given !== null && r.given !== undefined).length,
    0
  );
}

export async function fetchProfileActivity(uid: string): Promise<ProfileActivity> {
  const db = await getDb();
  const [mocks, quizzes, sessions] = await Promise.all([
    db.collection<MockDoc>(PYQ_ATTEMPTS_COLLECTION).find({ userId: uid }, { projection: { createdAt: 1, totalQuestions: 1, "analysis.attempted": 1 } }).toArray(),
    db.collection<QuizDoc>(QUIZ_ATTEMPTS_COLLECTION).find({ userId: uid }, { projection: { createdAt: 1, result: 1 } }).toArray(),
    db.collection<SessDoc>(PYQ_PRACTICE_SESSIONS_COLLECTION).find({ uid }, { projection: { createdAt: 1, events: 1, questionIds: 1 } }).toArray(),
  ]);

  const map = new Map<string, DayActivity>();
  const get = (k: string): DayActivity => {
    let d = map.get(k);
    if (!d) { d = { date: k, mocks: 0, daily: 0, practice: 0, questions: 0, total: 0 }; map.set(k, d); }
    return d;
  };

  for (const m of mocks) {
    const d = get(dayKey(new Date(m.createdAt)));
    d.mocks++;
    d.questions += m.analysis?.attempted ?? m.totalQuestions ?? 0;
  }
  for (const q of quizzes) {
    const d = get(dayKey(new Date(q.createdAt)));
    d.daily++;
    d.questions += countAnswered(q.result?.sections);
  }
  for (const s of sessions) {
    const d = get(dayKey(new Date(s.createdAt)));
    d.practice++;
    const answered = new Set((s.events ?? []).filter((e) => e.type === "answer" && e.value !== "").map((e) => e.q)).size;
    d.questions += answered || (s.questionIds?.length ?? 0);
  }

  const days = [...map.values()]
    .map((d) => ({ ...d, total: d.mocks + d.daily + d.practice }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const active = new Set(days.filter((d) => d.total > 0).map((d) => d.date));
  const today = new Date();
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const dt = new Date(today);
    dt.setUTCDate(today.getUTCDate() - i);
    if (active.has(dayKey(dt))) streak++;
    else if (i > 0) break; // an empty today is allowed; a gap after that ends the streak
  }

  return {
    days,
    totals: {
      mocks: mocks.length,
      daily: quizzes.length,
      practice: sessions.length,
      questions: days.reduce((s, d) => s + d.questions, 0),
      activeDays: active.size,
      streak,
    },
  };
}
