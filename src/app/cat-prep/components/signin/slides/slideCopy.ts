// slideCopy — the words on each feature slide: its dot name, card label, title and one sentence (P018)
import { FEATURE_SLIDE, type FeatureSlideId } from "../featureSlides";

export type SlideCopy = {
  /** Read out on the slide's dot: "Show slide 2 of 5: mock score". */
  name: string;
  /** The small label on the demo card, naming the part of the site it comes from. */
  card: string;
  /** Kept to 18 characters: on phones it heads the demo card, beside the Example tag. */
  title: string;
  text: string;
};

export const CAROUSEL_LABEL = "What an account unlocks";

export const EXAMPLE_TAG = "Example";

export const ROTATION_LABEL = { pause: "Pause the slides", play: "Play the slides" } as const;

export const SLIDE_COPY: Record<FeatureSlideId, SlideCopy> = {
  [FEATURE_SLIDE.streak]: {
    name: "streak",
    card: "Daily Dose",
    title: "Your daily streak",
    text: "Finish one short set a day and your streak counts every day you do.",
  },
  [FEATURE_SLIDE.mock]: {
    name: "mock score",
    card: "PYQ mock",
    title: "Real past-paper mocks",
    text: "Sit real CAT and XAT papers as timed mocks, then see where the marks went.",
  },
  [FEATURE_SLIDE.syllabus]: {
    name: "syllabus progress",
    card: "Syllabus",
    title: "Track the syllabus",
    text: "Mark topics done and watch each section's line fill up.",
  },
  [FEATURE_SLIDE.devices]: {
    name: "answers on every device",
    card: "Practice",
    title: "On every device",
    text: "Practise on your phone, carry on at your laptop. Your answers are on both.",
  },
  [FEATURE_SLIDE.activity]: {
    name: "activity",
    card: "Profile",
    title: "Your progress",
    text: "Your profile keeps every day you practised, with your mocks and topics read.",
  },
};

export function slideLabel(index: number, count: number): string {
  return `${index + 1} of ${count}`;
}

export function dotLabel(index: number, count: number, id: FeatureSlideId): string {
  return `Show slide ${slideLabel(index, count)}: ${SLIDE_COPY[id].name}`;
}
