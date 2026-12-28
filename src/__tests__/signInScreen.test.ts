// signInScreen.test — each Sign in button's dialog opens with its own heading and reason at its own location, and the dialog closes on success or for the open-in-browser prompt and stays open otherwise
import { describe, expect, it } from "vitest";
import { SIGN_IN_LOCATION } from "../constants/analyticsEvents";
import { InAppBrowserError, IN_APP_BROWSER } from "../app/cat-prep/lib/inAppBrowser";
import { DIALOG_STEP, SIGN_IN_PROMPT, dialogStepAfter } from "../app/cat-prep/components/signin/signInScreen";

const prompts = Object.values(SIGN_IN_PROMPT);
const known: string[] = Object.values(SIGN_IN_LOCATION);

describe("SIGN_IN_PROMPT", () => {
  it("keeps each button's sign-in location as it was", () => {
    expect(SIGN_IN_PROMPT.header.location).toBe(SIGN_IN_LOCATION.header);
    expect(SIGN_IN_PROMPT.dailyChallengeCard.location).toBe(SIGN_IN_LOCATION.dailyChallengeCard);
    expect(SIGN_IN_PROMPT.practiceStrip.location).toBe(SIGN_IN_LOCATION.practiceStrip);
    expect(SIGN_IN_PROMPT.topicMarking.location).toBe(SIGN_IN_LOCATION.catPrepGate);
  });

  it("gives every button a different location, so GA4 can tell them apart", () => {
    const locations = prompts.map((p) => p.location);
    expect(new Set(locations).size).toBe(locations.length);
    for (const location of locations) expect(known).toContain(location);
  });

  it("gives every button its own heading and a reason of one or two sentences", () => {
    const titles = prompts.map((p) => p.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const { title, reason } of prompts) {
      expect(title.trim()).not.toBe("");
      const sentences = reason.split(/[.!?](?:\s|$)/).filter((s) => s.trim() !== "");
      expect(sentences.length).toBeGreaterThanOrEqual(1);
      expect(sentences.length).toBeLessThanOrEqual(2);
    }
  });
});

describe("dialogStepAfter", () => {
  it("closes and reports success after a sign-in", () => {
    expect(dialogStepAfter({ ok: true })).toBe(DIALOG_STEP.signedIn);
  });

  it("closes for the open-in-browser prompt, which takes over", () => {
    const error = new InAppBrowserError(IN_APP_BROWSER.instagram);
    expect(dialogStepAfter({ ok: false, error })).toBe(DIALOG_STEP.close);
  });

  it("stays open after any other failure, to show why and try again", () => {
    expect(dialogStepAfter({ ok: false, error: new Error("network") })).toBe(DIALOG_STEP.stay);
    expect(dialogStepAfter({ ok: false, error: "closed" })).toBe(DIALOG_STEP.stay);
  });
});
