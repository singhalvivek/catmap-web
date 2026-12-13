// Hero — home page opening: one claim, two actions, and the syllabus drawn as a metro diagram
import Link from "next/link";
import LineDiagram from "./LineDiagram";

export default function Hero() {
  return (
    <section data-section="hero" className="nk-hero">
      <div className="nk-wrap nk-hero__text">
        <h1 className="display nk-hero__title">Every CAT topic, in order, to the real past papers</h1>
        <div>
          <p className="nk-hero__sub">
            The syllabus laid out as three lines, one per section. Start at the first station of
            any line and work along it to where all three meet: the official papers, with full
            solutions. Free to read, no sign-up.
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
      </div>

      <div className="nk-wrap">
        <LineDiagram />
      </div>
    </section>
  );
}
