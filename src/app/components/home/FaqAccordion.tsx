// FaqAccordion — expandable FAQ list; the only interactive block on the home page
"use client";

import { useState } from "react";
import { HOME_FAQS } from "@/constants/homeFaqs";
import { trackEvent } from "@/app/components/analytics";

type Props = {
  /** Distinguishes preview traffic from the live home page in GA4. */
  page: string;
};

export default function FaqAccordion({ page }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div>
      {HOME_FAQS.map((faq) => {
        const isOpen = openId === faq.id;
        return (
          <div key={faq.id} className="ed-row">
            <h3 style={{ margin: 0 }}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-answer-${faq.id}`}
                onClick={() => {
                  const opening = !isOpen;
                  setOpenId(opening ? faq.id : null);
                  if (opening) {
                    trackEvent("faq_expanded", {
                      faq_id: faq.id,
                      faq_question: faq.question.slice(0, 100),
                      page,
                    });
                  }
                }}
                className="nk-faq__q"
              >
                <span>{faq.question}</span>
                <span aria-hidden="true" className="nk-faq__sign">
                  {isOpen ? "−" : "+"}
                </span>
              </button>
            </h3>

            {/* Grid-rows collapse: no max-height to outgrow, so a long answer at a narrow
                width cannot be clipped the way the old 200px cap clipped it. */}
            <div className="ed-collapse" data-open={isOpen} id={`faq-answer-${faq.id}`}>
              <div>
                <p className="nk-faq__a">
                  {faq.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
