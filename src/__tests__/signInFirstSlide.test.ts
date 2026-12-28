// signInFirstSlide.test — every sign-in location opens the slideshow on the slide for what the reader was about to do (P018)
import { describe, expect, it } from "vitest";
import { SIGN_IN_LOCATION, type SignInLocation } from "../constants/analyticsEvents";
import { FEATURE_SLIDE, firstSlideFor, type FeatureSlideId } from "../app/cat-prep/components/signin/featureSlides";

const EXPECTED: Record<SignInLocation, FeatureSlideId> = {
  [SIGN_IN_LOCATION.pyqMockGate]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.pyqMockReview]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.pyqAnalysis]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.header]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeCard]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeGate]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeReview]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.practiceStrip]: FEATURE_SLIDE.devices,
  [SIGN_IN_LOCATION.catPrepGate]: FEATURE_SLIDE.syllabus,
  [SIGN_IN_LOCATION.profile]: FEATURE_SLIDE.activity,
};

describe("firstSlideFor", () => {
  it.each(Object.values(SIGN_IN_LOCATION))("opens %s on its own slide", (location) => {
    expect(firstSlideFor(location)).toBe(EXPECTED[location]);
  });
});
