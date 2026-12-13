// SurfaceList — the five product surfaces as a station information board
import Link from "next/link";
import { HOME_SURFACES } from "@/constants/homeSurfaces";

export default function SurfaceList() {
  return (
    <section data-section="surfaces" className="nk-section nk-wrap">
      <div className="nk-board__head">
        <h2 className="display nk-h2">What runs on this map</h2>
        <p className="nk-note">
          All five are free. Reading and practising are open; sign in only for the timed mock,
          the Daily Dose, and to tick topics off
        </p>
      </div>

      <div className="nk-board">
        <div className="nk-board__cols" aria-hidden="true">
          <span>Service</span>
          <span>What you get</span>
          <span>Size</span>
          <span>Account</span>
        </div>
        <ol className="nk-board__rows">
          {HOME_SURFACES.map((surface) => (
            <li key={surface.id}>
              <Link href={surface.href} className="nk-board__row">
                <span className="nk-board__name">{surface.label}</span>
                <span className="nk-board__blurb">{surface.blurb}</span>
                <span className="nk-board__meta">{surface.meta}</span>
                <span className="nk-board__account">{surface.account}</span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
