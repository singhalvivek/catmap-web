// FeedbackForm — the suggest-a-resource strip pinned to the bottom of the lesson reader
"use client";

import { trackEvent } from "@/app/components/analytics";
import { WHATSAPP_URL } from "@/constants/contact";

export default function FeedbackForm({ topicTitle }: { topicTitle: string }) {
  const message =
    `Hi! Suggestion for StudyNaksha\n\nSubtopic: ${topicTitle}\n\nSuggested resource:\n- Link: \n- Why it's better: \n- Any general feedback: `;
  const waUrl = `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`;

  return (
    <div className="nk-reader__foot">
      <p className="nk-reader__foot-text">
        Found a clearer explanation for this topic? Send it over and it gets reviewed.
      </p>
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("feedback_submitted", { subtopic_name: topicTitle, feedback_type: "suggestion" })}
        className="ed-btn"
        data-weight="secondary"
      >
        Suggest a better resource
      </a>
    </div>
  );
}
