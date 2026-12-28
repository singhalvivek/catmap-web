// featureSlides — the slides beside the sign-in and which one a sign-in opens on, by where it was asked for (P018)
import { SIGN_IN_LOCATION, type SignInLocation } from "@/constants/analyticsEvents";

export const FEATURE_SLIDE = {
  streak: "streak",
  mock: "mock",
  syllabus: "syllabus",
  devices: "devices",
  activity: "activity",
} as const;

export type FeatureSlideId = (typeof FEATURE_SLIDE)[keyof typeof FEATURE_SLIDE];

export const FEATURE_SLIDE_ORDER: readonly FeatureSlideId[] = [
  FEATURE_SLIDE.streak,
  FEATURE_SLIDE.mock,
  FEATURE_SLIDE.syllabus,
  FEATURE_SLIDE.devices,
  FEATURE_SLIDE.activity,
];

/** The slide that shows what the reader was about to do, first. */
const FIRST_SLIDE: Record<SignInLocation, FeatureSlideId> = {
  [SIGN_IN_LOCATION.header]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeCard]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeGate]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.dailyChallengeReview]: FEATURE_SLIDE.streak,
  [SIGN_IN_LOCATION.pyqMockGate]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.pyqMockReview]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.pyqAnalysis]: FEATURE_SLIDE.mock,
  [SIGN_IN_LOCATION.catPrepGate]: FEATURE_SLIDE.syllabus,
  [SIGN_IN_LOCATION.practiceGate]: FEATURE_SLIDE.devices,
  [SIGN_IN_LOCATION.practiceStrip]: FEATURE_SLIDE.devices,
  [SIGN_IN_LOCATION.profile]: FEATURE_SLIDE.activity,
};

export function firstSlideFor(location: SignInLocation): FeatureSlideId {
  return FIRST_SLIDE[location];
}
