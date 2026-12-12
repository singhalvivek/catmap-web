// SurfaceList — the five product surfaces as stops on one line
import Link from "next/link";
import { HOME_SURFACES } from "@/constants/homeSurfaces";
import SectionHeading from "./SectionHeading";

export default function SurfaceList() {
  return (
    <section data-section="surfaces" className="nk-section">
      <SectionHeading
        title="What is inside"
        note="All of it is free, and three of the five need no account at all."
      />

      <ol className="nk-stops">
        {HOME_SURFACES.map((surface) => (
          <li key={surface.id}>
            <Link href={surface.href} className="nk-stops__link">
              <span className="nk-station" aria-hidden="true" />
              <span>
                <span className="nk-stops__title">{surface.label}</span>
                <span className="nk-stops__blurb">{surface.blurb}</span>
                {surface.signIn && <span className="nk-stops__note">{surface.signIn}</span>}
              </span>
              <span className="nk-stops__meta">{surface.meta}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
