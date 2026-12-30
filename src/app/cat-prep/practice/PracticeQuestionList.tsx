// PracticeQuestionList — every question of a practice set as server HTML, for readers who want the whole set at a glance and for crawlers, which do not run the player
import type { DilrQuestion, OptionsMap, PracticeQuestion, RcQuestion } from "@/app/cat-prep/models/practice";

export type PracticeListItem = {
  number: number;
  /** Stored HTML, as the player renders it; MathJax typesets any TeX on load. */
  html: string;
  options: OptionsMap | null;
  /** A para-jumble numbers its sentences 1–4, as the player does; an MCQ letters its options. */
  numbered?: boolean;
  /** Where "Practise this question" goes; omitted when the player has no per-question link. */
  href?: string;
};

const LETTERS = ["A", "B", "C", "D"] as const;
const PREVIEW_CHARS = 110;

/** The question's opening words as plain text, for the folded row; the full HTML sits inside once. */
export function questionPreview(html: string): string {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS).trimEnd()}…` : text;
}

/** A chapter's questions as the player numbers them (1 to n), each linking to `?q=`, which the player opens. */
export function practiceListItems(questions: PracticeQuestion[]): PracticeListItem[] {
  return questions.map((q, i) => ({
    number: i + 1,
    html: q.question,
    options: q.options,
    numbered: q.question_type === "jumble",
    href: `?q=${i + 1}`,
  }));
}

/** A DILR set's or an RC passage's questions; those players have no per-question link, so the rows carry none. */
export function setListItems(questions: (DilrQuestion | RcQuestion)[]): PracticeListItem[] {
  return questions.map((q) => ({ number: q.number, html: q.question, options: q.options }));
}

/**
 * The player sends only the question on screen, so a crawler saw one question of twenty and
 * rated the page thin. This list is server-rendered with every question and its options;
 * answers and explanations stay behind the player's Check answer, as before.
 */
export default function PracticeQuestionList({
  heading,
  items,
}: {
  heading: string;
  items: PracticeListItem[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="np-qlist" aria-labelledby="np-qlist-title">
      <h2 id="np-qlist-title" className="np-qlist__title">
        {heading}
      </h2>
      <ol className="np-qlist__items">
        {items.map((item) => (
          <li key={item.number} className="np-qlist__item">
            <details>
              <summary className="np-qlist__summary">
                <span className="np-qlist__num">Q{item.number}</span>
                <span className="np-qlist__preview">{questionPreview(item.html)}</span>
              </summary>
              <div className="np-qlist__body">
                <div className="np-qlist__text" dangerouslySetInnerHTML={{ __html: item.html }} />
                {item.options && (
                  <ol className="np-qlist__options">
                    {LETTERS.map((letter, i) => (
                      <li key={letter}>
                        <span className="np-qlist__letter">{item.numbered ? i + 1 : letter}</span>
                        <span dangerouslySetInnerHTML={{ __html: item.options?.[letter] ?? "" }} />
                      </li>
                    ))}
                  </ol>
                )}
                {item.href && (
                  <a href={item.href} className="np-qlist__practise">
                    Practise this question
                  </a>
                )}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
