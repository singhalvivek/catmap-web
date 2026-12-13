// DailyDoseCardShell — the frame of today's set on Daily Dose: a named header with the date, then the body
import type { ReactNode } from "react";

export default function DailyDoseCardShell({
  name,
  date,
  badge,
  children,
}: {
  /** The card's own name. A heading, so navigating by heading reaches today's set. */
  name: string;
  date: string;
  /** Sits beside the date when the card has a state worth announcing. */
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="nk-dd-today">
      <div className="nk-dd-today__head">
        <h2 className="nk-dd-today__name">{name}</h2>
        <span className="nk-dd-today__date" suppressHydrationWarning>
          {date}
        </span>
        {badge}
      </div>
      <div className="nk-dd-today__body">{children}</div>
    </section>
  );
}

/** The {title, sub, action} row most card states are. */
export function DailyDoseCardRow({
  title,
  sub,
  action,
  muted = false,
}: {
  title: string;
  sub: ReactNode;
  action?: ReactNode;
  /** For the states where there is nothing to do, so the title does not shout. */
  muted?: boolean;
}) {
  return (
    <div className="nk-dd-today__row">
      <div className="nk-dd-today__text">
        <p className="nk-dd-today__title" data-muted={muted}>
          {title}
        </p>
        <p className="nk-dd-today__sub">{sub}</p>
      </div>
      {action}
    </div>
  );
}

export function DailyDoseCardSkeleton() {
  return (
    <div className="nk-dd-today__row" aria-hidden="true">
      <div className="nk-dd-today__text">
        <span className="ed-skeleton" style={{ width: "58%", height: 16 }} />
        <span className="ed-skeleton" style={{ width: "34%", height: 12, marginTop: 8 }} />
      </div>
      <span className="ed-skeleton" style={{ width: 120, height: 40 }} />
    </div>
  );
}
