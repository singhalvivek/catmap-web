// learningQueries — server-side: when a student learned, said they knew, or revised each plan topic
import { getDb } from "./mongodb";
import { TOPIC_LEARNING_COLLECTION } from "@/constants/collections";
import { LEARNING_MODES, type LearningMode, type TopicLearning } from "@/app/cat-prep/models/learner";

type LearningDoc = { uid: string; topicKey: string } & Partial<Record<LearningMode, Date>>;

let indexReady: Promise<void> | null = null;

async function learning() {
  const collection = (await getDb()).collection<LearningDoc>(TOPIC_LEARNING_COLLECTION);
  indexReady ??= collection
    .createIndex({ uid: 1, topicKey: 1 }, { unique: true, name: "uid_topic" })
    .then(() => undefined)
    .catch((err) => {
      indexReady = null;
      throw err;
    });
  await indexReady;
  return collection;
}

export async function fetchTopicLearning(uid: string): Promise<TopicLearning> {
  const docs = await (await learning()).find({ uid }).toArray();
  return Object.fromEntries(
    docs.map((d) => [d.topicKey, Object.fromEntries(LEARNING_MODES.flatMap((m) => (d[m] ? [[m, d[m]!.toISOString()]] : [])))])
  );
}

/** Records the latest time the student did this; a revision after a later bad set is a new one. */
export async function saveTopicLearning(uid: string, topicKey: string, mode: LearningMode, now: Date = new Date()): Promise<void> {
  await (await learning()).updateOne({ uid, topicKey }, { $set: { [mode]: now }, $setOnInsert: { uid, topicKey } }, { upsert: true });
}
