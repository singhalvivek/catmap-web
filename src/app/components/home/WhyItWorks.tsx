// WhyItWorks — the distraction-free argument: one statement, then the plain facts behind it
import { GITHUB_URL } from "@/constants/contact";

export default function WhyItWorks() {
  return (
    <section data-section="why_it_works" className="nk-section nk-wrap nk-why">
      <h2 className="nk-why__label">Why it is built this way</h2>

      {/* Preserved near-verbatim from the old page: the one line on it that reads as written
          by a person, and the only claim a competitor would have to build something to copy. */}
      <p className="nk-why__lead">
        Every lesson is embedded right inside the syllabus. No recommended videos, no Shorts, no
        autoplay into cat videos at midnight.
      </p>

      <div className="nk-why__cols">
        <p>
          The lectures you need are already on the internet and already free. What is missing is
          the order to watch them in, and somewhere to watch them that is not trying to keep you
          watching.
        </p>
        <p>
          Nothing here is paid, and there are no advertisements. The lessons are other
          people&apos;s work, chosen and ordered against the syllabus; the papers are the real
          ones. The code is{" "}
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
            public on GitHub
          </a>{" "}
          if you want to see how any of it works.
        </p>
      </div>
    </section>
  );
}
