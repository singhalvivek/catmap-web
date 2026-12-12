// Hero — home page opening: one claim, two actions, and the syllabus drawn as a route map
import Link from "next/link";
import RouteMap from "./RouteMap";
import { HOME_COUNTS, NEWEST_PYQ } from "@/app/lib/homeCounts";

export default function Hero() {
  return (
    <section data-section="hero" className="nk-hero">
      <div className="ed-shell">
        <div className="nk-hero__text">
          <div>
            <h1 className="display nk-hero__title">
              <span>Start at the first topic</span>
              <span>Finish at the last paper</span>
            </h1>
            <p className="nk-hero__sub">
              A free, self-paced route through the CAT: the syllabus in order, a question set
              for every chapter, and the official past papers to sit when you are ready.
            </p>
            <div className="nk-hero__actions">
              <Link href="/cat-prep" className="ed-btn nk-btn-lg" data-weight="primary">
                Open the syllabus
              </Link>
              <Link href="/cat-prep/pyq" className="ed-btn nk-btn-lg" data-weight="secondary">
                Sit a past paper
              </Link>
            </div>
          </div>

          {/* The three objections a cold visitor arrives with, answered beside the claim. */}
          <ul className="nk-hero__facts">
            <li>No sign-up, no advertisements, nothing paid</li>
            <li>
              {HOME_COUNTS.pyqPapers} official papers and {HOME_COUNTS.resourceLinks} free
              lessons
            </li>
            {NEWEST_PYQ && (
              <li>
                Newest paper: <Link href={NEWEST_PYQ.href}>{NEWEST_PYQ.label}</Link>
              </li>
            )}
          </ul>
        </div>

        <RouteMap />
      </div>
    </section>
  );
}
