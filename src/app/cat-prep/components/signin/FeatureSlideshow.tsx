// FeatureSlideshow — what an account unlocks, as a slideshow of small live demos beside the sign-in (P018)
"use client";

import { useEffect, useRef, useState, type ComponentType, type FocusEvent, type PointerEvent, type TouchEvent } from "react";
import { FEATURE_SLIDE, FEATURE_SLIDE_ORDER, type FeatureSlideId } from "./featureSlides";
import { usePageHidden, useReducedMotion, type DemoProps } from "./slides/demoMotion";
import { CAROUSEL_LABEL, EXAMPLE_TAG, ROTATION_LABEL, SLIDE_COPY, dotLabel, slideLabel } from "./slides/slideCopy";
import {
  SLIDE_ADVANCE_MS,
  isRotating,
  liveMode,
  showSlide,
  startRotation,
  stepSlide,
  swipeStep,
} from "./slides/slideRotation";
import ActivityDemo from "./slides/ActivityDemo";
import DevicesDemo from "./slides/DevicesDemo";
import MockDemo from "./slides/MockDemo";
import StreakDemo from "./slides/StreakDemo";
import SyllabusDemo from "./slides/SyllabusDemo";

const DEMO: Record<FeatureSlideId, ComponentType<DemoProps>> = {
  [FEATURE_SLIDE.streak]: StreakDemo,
  [FEATURE_SLIDE.mock]: MockDemo,
  [FEATURE_SLIDE.syllabus]: SyllabusDemo,
  [FEATURE_SLIDE.devices]: DevicesDemo,
  [FEATURE_SLIDE.activity]: ActivityDemo,
};

const SLIDE_COUNT = FEATURE_SLIDE_ORDER.length;

const MOUSE_POINTER = "mouse";

export default function FeatureSlideshow({ first }: { first: FeatureSlideId }) {
  const reducedMotion = useReducedMotion();
  const pageHidden = usePageHidden();
  const [rotation, setRotation] = useState(() => startRotation(FEATURE_SLIDE_ORDER, first));
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const rotating = isRotating({ hovered, focused, stopped, pageHidden, reducedMotion });

  useEffect(() => {
    if (!rotating) return;
    const timer = setTimeout(() => setRotation((current) => stepSlide(current, 1)), SLIDE_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [rotating, rotation.index]);

  // A touch also fires pointerenter with no pointerleave to follow, which would pause for good.
  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType === MOUSE_POINTER) setHovered(true);
  }

  function onBlur(event: FocusEvent<HTMLElement>) {
    const next = event.relatedTarget;
    if (!(next instanceof Node && event.currentTarget.contains(next))) setFocused(false);
  }

  function onTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const step = swipeStep(touch.clientX - start.x, touch.clientY - start.y);
    if (step !== 0) setRotation((current) => stepSlide(current, step));
  }

  return (
    <section
      className="feature-slides"
      aria-roledescription="carousel"
      aria-label={CAROUSEL_LABEL}
      onPointerEnter={onPointerEnter}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <div
        className="fs-viewport"
        aria-live={liveMode(rotating)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {FEATURE_SLIDE_ORDER.map((id, i) => {
          const active = i === rotation.index;
          const copy = SLIDE_COPY[id];
          const Demo = DEMO[id];
          return (
            <div
              key={id}
              className="fs-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={slideLabel(i, SLIDE_COUNT)}
              aria-hidden={!active}
              data-active={active}
            >
              <div className="fs-stage">
                <div className="fs-card" aria-hidden="true">
                  <div className="fs-card__head">
                    <span className="fs-card__label">{copy.card}</span>
                    <span className="fs-card__title">{copy.title}</span>
                    <span className="nk-tag fs-card__tag">{EXAMPLE_TAG}</span>
                  </div>
                  <div className="fs-card__body">
                    <Demo key={rotation.runs[i]} playing={active && !reducedMotion} />
                  </div>
                </div>
              </div>
              <div className="fs-words">
                <p className="fs-title">{copy.title}</p>
                <p className="fs-text">{copy.text}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="fs-controls">
        {!reducedMotion && (
          <button
            type="button"
            className="fs-toggle"
            aria-label={stopped ? ROTATION_LABEL.play : ROTATION_LABEL.pause}
            onClick={() => setStopped(!stopped)}
          >
            <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
              {stopped ? <path d="M3 1.5v9l7.5-4.5z" /> : <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />}
            </svg>
          </button>
        )}
        <div className="fs-dots">
          {FEATURE_SLIDE_ORDER.map((id, i) => (
            <button
              key={id}
              type="button"
              className="fs-dot"
              aria-label={dotLabel(i, SLIDE_COUNT, id)}
              aria-current={i === rotation.index ? "true" : undefined}
              onClick={() => setRotation((current) => showSlide(current, i))}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
