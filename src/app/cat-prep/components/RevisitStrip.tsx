// RevisitStrip — on the Daily Dose and Practice pages, the signed-in student's wrong answers that are due for another try today
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { fetchMyReviews } from "@/app/cat-prep/plan/review/reviewApi";
import { reviewHref, type ReviewFrom } from "@/app/cat-prep/plan/review/reviewReturn";

export default function RevisitStrip({ from }: { from: ReviewFrom }) {
  const [due, setDue] = useState(0);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        setDue(0);
        return;
      }
      fetchMyReviews(u)
        .then((res) => setDue(res.count))
        .catch(() => setDue(0));
    });
  }, []);

  if (due === 0) return null;

  return (
    <section className="continue revisit" aria-labelledby="revisit-heading">
      <div className="continue__head">
        <h2 id="revisit-heading" className="ed-kicker" style={{ margin: 0 }}>
          Questions to revisit
        </h2>
        <span className="continue__count">{due} due today</span>
      </div>
      <div className="revisit__row">
        <p className="revisit__body">
          Questions you got wrong, back for another try. Each returns a day after you miss it, then after 3, 7 and 21 days.
        </p>
        <Link href={reviewHref(from)} className="ed-btn" data-weight="primary">
          Try {due === 1 ? "it" : "them"}
        </Link>
      </div>
    </section>
  );
}
