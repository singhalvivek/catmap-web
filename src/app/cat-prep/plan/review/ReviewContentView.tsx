// ReviewContentView — one block of a re-try's content: practice HTML, or past-paper text with LaTeX and its images in place, plus any SVG figure
"use client";

import { useRef, type CSSProperties } from "react";
import type { ReviewContent } from "@/app/cat-prep/models/review";
import { useMathJax } from "@/app/cat-prep/lib/useMathJax";
import InlineImageText from "@/app/cat-prep/daily-dose/challenge/components/InlineImageText";
import MathText from "@/app/cat-prep/daily-dose/challenge/components/MathText";

const IMG_STYLE: CSSProperties = { display: "block", maxWidth: "100%", margin: "8px 0", borderRadius: 8 };

/** Practice questions are stored as HTML that may carry LaTeX, so they are typeset once they are in the page. */
function HtmlMath({ html }: { html: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useMathJax(ref, html);
  return <span ref={ref} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function ReviewContentView({
  content,
  textClass,
  inline = false,
}: {
  content: ReviewContent;
  /** The class for each paragraph, so each surface keeps the players' type. */
  textClass?: string;
  /** Inside an option button, where only phrasing content belongs: paragraphs become spans. */
  inline?: boolean;
}) {
  const Para = inline ? "span" : "p";
  return (
    <>
      {content.html ? (
        <Para className={textClass}>
          <HtmlMath html={content.text} />
        </Para>
      ) : (
        <InlineImageText
          text={content.text}
          imageUrls={content.imageUrls}
          imagePositions={content.imagePositions}
          imgAlt=""
          imgStyle={IMG_STYLE}
          renderParagraph={(segment, key) => (
            <Para key={key} className={textClass} style={inline ? { display: "block" } : undefined}>
              <MathText text={segment} />
            </Para>
          )}
        />
      )}
      {content.svg && <div className="svg-diagram np-solution__figure" dangerouslySetInnerHTML={{ __html: content.svg }} />}
    </>
  );
}
