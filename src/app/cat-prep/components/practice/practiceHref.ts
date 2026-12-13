// practiceHref — the one spelling of a practice chapter's route, by section
import { RC_CHAPTER_SLUG, type PracticeSubject } from "@/constants/practiceChapters";

export function practiceChapterHref(
  section: PracticeSubject["section"],
  topicSlug: string,
  chapterSlug: string
): string {
  if (section === "Quant") return `/cat-prep/practice/quant/${topicSlug}/${chapterSlug}`;
  if (section === "DILR") return `/cat-prep/practice/dilr/${chapterSlug}/1`;
  if (chapterSlug === RC_CHAPTER_SLUG) return `/cat-prep/practice/varc/${RC_CHAPTER_SLUG}/1`;
  // Odd One Out, Para Jumbles, Para Summary. The topic slug is deliberately absent: every
  // VARC chapter hangs off one topic, so it added a segment carrying no meaning.
  return `/cat-prep/practice/varc/${chapterSlug}`;
}
