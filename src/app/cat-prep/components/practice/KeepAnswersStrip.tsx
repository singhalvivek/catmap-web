// KeepAnswersStrip — the practice players' one sign-in ask: after 5 checked answers, signed out, say they live on this device only
"use client";

import { useEffect, useState } from "react";
import { trackEvent } from "@/app/components/analytics";
import { useKeepAnswersPrompt } from "@/app/cat-prep/lib/keepAnswersPrompt";
import { ANALYTICS_EVENT } from "@/constants/analyticsEvents";
import SignInDialog from "../signin/SignInDialog";
import { SIGN_IN_PROMPT } from "../signin/signInScreen";

const PROMPT_NAME = "keep_answers";

// Once per stage per page load, however many players mount the strip.
const reportedStages = new Set<number>();

export default function KeepAnswersStrip() {
  const prompt = useKeepAnswersPrompt();
  const [signInOpen, setSignInOpen] = useState(false);
  const stage = prompt?.stage ?? null;
  const checkedCount = prompt?.checkedCount ?? 0;

  useEffect(() => {
    if (stage === null || reportedStages.has(stage)) return;
    reportedStages.add(stage);
    trackEvent(ANALYTICS_EVENT.signinPromptShown, { prompt: PROMPT_NAME, stage, checked_count: checkedCount });
  }, [stage, checkedCount]);

  // Signed in, the strip is gone before its dialog can close itself; clearing the flag keeps
  // the dialog from reopening on its own if the strip comes back after a sign-out.
  if (!prompt) {
    if (signInOpen) setSignInOpen(false);
    return null;
  }

  const { dismiss } = prompt;
  const notNow = () => {
    trackEvent(ANALYTICS_EVENT.signinPromptDismissed, { prompt: PROMPT_NAME, stage: prompt.stage });
    dismiss();
  };

  return (
    <aside className="keep-strip" aria-label="Keep your answers">
      <p className="keep-strip__title">
        Your {prompt.checkedCount} checked answers are saved on this device only.
      </p>
      <p className="keep-strip__body">
        Sign in with Google to keep them on any phone or laptop and see them in your profile. No
        password, and we never post anything.
      </p>
      <div className="keep-strip__actions">
        <button type="button" className="ed-btn" data-weight="primary" onClick={() => setSignInOpen(true)}>
          Keep my answers
        </button>
        <button type="button" className="ed-btn" data-weight="quiet" onClick={notNow}>
          Not now
        </button>
      </div>
      {signInOpen && <SignInDialog prompt={SIGN_IN_PROMPT.practiceStrip} onClose={() => setSignInOpen(false)} />}
    </aside>
  );
}
