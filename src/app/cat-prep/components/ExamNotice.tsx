// ExamNotice — a one-message page around a timed test: masthead, title, reason, actions
import type { ReactNode } from "react";
import Header from "./Header";
import Footer from "./Footer";

/** No challenge today, resume a draft, nothing to review yet, for the daily challenge and the
 *  PYQ mock: the same gate shape as sign-in. */
export default function ExamNotice({
  title,
  reason,
  children,
}: {
  title: string;
  reason: ReactNode;
  /** The actions row. */
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <div className="gate">
        <h1 className="display gate__title">{title}</h1>
        <p className="gate__reason">{reason}</p>
        <div className="gate__actions">{children}</div>
      </div>
      <Footer />
    </div>
  );
}
