// collections — names of the MongoDB collections more than one module reads or writes, and which hold a student's own data
import { USER_PROFILES_COLLECTION } from "./userProfile";

export const PYQ_QUESTIONS_COLLECTION = "cracku_pyq_questions";
export const PYQ_ATTEMPTS_COLLECTION = "pyq_attempts";
/** One section of a past paper taken on its own: the personal plan's starting sectionals. */
export const PYQ_SECTION_ATTEMPTS_COLLECTION = "pyq_section_attempts";
export const QUIZ_ATTEMPTS_COLLECTION = "quiz_attempts";
export const PRACTICE_QUESTIONS_COLLECTION = "percentyl_practice_questions";
export const PRACTICE_RCS_COLLECTION = "percentyl_rcs";
export const PRACTICE_DILR_SETS_COLLECTION = "percentyl_dilr_sets";
export const ANSWER_LOG_COLLECTION = "answer_log";
export const LEARNER_META_COLLECTION = "learner_meta";
export const STUDY_PLANS_COLLECTION = "study_plans";
export const PYQ_PRACTICE_SESSIONS_COLLECTION = "pyq_practice_sessions";
/** One row per student and topic: when they learned it from the plan's lessons, said they knew it, or revised it. */
export const TOPIC_LEARNING_COLLECTION = "topic_learning";
/** One document: what the whole cohort's log teaches the plan (difficulty calibration, hours per topic). No personal data. */
export const COHORT_STATS_COLLECTION = "cohort_stats";
/** One row per plan reminder email decided (sent or held out), for spacing them and measuring their effect. */
export const PLAN_REMINDERS_COLLECTION = "plan_reminders";

/**
 * Every collection that holds one student's own data, and the field that names the student.
 * A local e2e reset deletes the made-up students' rows from each of these, so a new
 * per-student collection belongs here too.
 */
export const USER_DATA_COLLECTIONS: readonly { name: string; uidField: string }[] = [
  { name: USER_PROFILES_COLLECTION, uidField: "uid" },
  { name: ANSWER_LOG_COLLECTION, uidField: "uid" },
  { name: LEARNER_META_COLLECTION, uidField: "_id" },
  { name: STUDY_PLANS_COLLECTION, uidField: "uid" },
  { name: PYQ_ATTEMPTS_COLLECTION, uidField: "userId" },
  { name: PYQ_SECTION_ATTEMPTS_COLLECTION, uidField: "userId" },
  { name: QUIZ_ATTEMPTS_COLLECTION, uidField: "userId" },
  { name: PYQ_PRACTICE_SESSIONS_COLLECTION, uidField: "uid" },
  { name: PLAN_REMINDERS_COLLECTION, uidField: "uid" },
  { name: TOPIC_LEARNING_COLLECTION, uidField: "uid" },
];
