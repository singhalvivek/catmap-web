// PyqInlineContent — a past-paper block's scraped text with its images at their original positions, and a shared passage above its questions; no client code, so the print view renders them on the server

import type { PyqSolvedQuestion } from "@/app/cat-prep/models/pyq";
import type { PyqComprehensionGroup } from "@/lib/pyqPresentation";
import { interleaveImages } from "@/lib/interleaveImages";
import { inlineLoneMath } from "@/lib/mathDelimiters";

// Falls back to text-then-appended-images when a block has no positions (see interleaveImages).
// Text is a plain node: MathJax reads it from the DOM. With `showImages` false the text still
// renders (crawlers read it) but no image is requested. `eager` is for the print view, where a
// lazy image below the fold may not have loaded when the page is printed.
export default function PyqInlineContent({
  text,
  imageUrls,
  imagePositions,
  textClass,
  showImages = true,
  eager = false,
}: {
  text: string | null;
  imageUrls: string[];
  imagePositions?: number[];
  textClass: string;
  showImages?: boolean;
  eager?: boolean;
}) {
  const items = interleaveImages(text ?? "", imageUrls ?? [], imagePositions);
  return (
    <>
      {items.map((item) =>
        item.kind === "text" ? (
          <p key={item.key} className={textClass}>
            {inlineLoneMath(item.value)}
          </p>
        ) : showImages ? (
          // image origin is scraper-supplied and unknown at build time — next/image
          // needs pre-configured remotePatterns, so a plain img is used here
          // eslint-disable-next-line @next/next/no-img-element
          <img key={item.key} src={item.url} alt="" loading={eager ? "eager" : "lazy"} className="nk-pq__img" />
        ) : null
      )}
    </>
  );
}

/** A passage shared by consecutive questions, once above them; nothing for a standalone question. */
export function PyqPassage({
  group,
  eager = false,
}: {
  group: PyqComprehensionGroup<PyqSolvedQuestion>;
  eager?: boolean;
}) {
  if (!group.comprehensionText) return null;
  const first = group.questions[0].questionNumber;
  const last = group.questions[group.questions.length - 1].questionNumber;
  return (
    <div className="nk-pq-passage">
      {/* XAT has caselets with a single question: "question 48", not "questions 48–48". */}
      <h3 className="nk-pq-passage__title">
        {first === last ? `Passage for question ${first}` : `Passage for questions ${first}–${last}`}
      </h3>
      <PyqInlineContent
        text={group.comprehensionText}
        imageUrls={group.comprehensionImages}
        imagePositions={group.comprehensionImagePositions}
        textClass="nk-pq-passage__text"
        eager={eager}
      />
    </div>
  );
}
