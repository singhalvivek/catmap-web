// FeatureSlideshow — what an account unlocks, as a slideshow of small live demos beside the sign-in (P018; placeholder until the slides land)
"use client";

import type { FeatureSlideId } from "./featureSlides";

export default function FeatureSlideshow({ first }: { first: FeatureSlideId }) {
  return <div className="feature-slides" data-first={first} aria-hidden="true" />;
}
