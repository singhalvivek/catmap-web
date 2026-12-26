// ReviewSession — the review page: signs the student in, loads today's due re-tries, plays them one at a time and ends on a short summary
"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import SignInPanel from "@/app/cat-prep/components/SignInPanel";
import { signInErrorMessage, signInWithGoogle } from "@/app/cat-prep/lib/googleSignIn";
import { SIGN_IN_LOCATION } from "@/constants/analyticsEvents";
import { LEARN_INDEX, MY_PLAN_PATH } from "@/constants/routes";
import type { ReviewItem } from "@/app/cat-prep/models/review";
import ReviewQuestion, { type ReviewOutcome } from "./ReviewQuestion";
import { fetchMyReviews } from "./reviewApi";
import { reviewReturn, type ReviewReturn } from "./reviewReturn";

type Status = "loading" | "unauthenticated" | "error" | "ready";

const SCHEDULE_LINE = "Questions you get wrong come back here a day later, then after 3, 7 and 21 days, until they stick.";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function summaryLine(outcomes: ReviewOutcome[]): string {
  const graded = outcomes.filter((o) => o.correct !== null);
  const right = graded.filter((o) => o.correct).length;
  const missed = graded.length - right;
  if (graded.length === 0) return "These were already checked today.";
  if (missed === 0) return `All ${graded.length} right. They come back later, a longer gap each time.`;
  const head = `${right} of ${graded.length} right.`;
  if (right === 0) return `${head} ${missed === 1 ? "It comes" : "They all come"} back tomorrow for another go.`;
  const back = missed === 1 ? "The one you missed comes" : `The ${missed} you missed come`;
  return `${head} ${back} back tomorrow; the rest come back later, a longer gap each time.`;
}

function BackLink({ back }: { back: ReviewReturn }) {
  return (
    <div className="gate__actions">
      <Link href={back.href} className="ed-btn" data-weight="primary">
        {back.label}
      </Link>
    </div>
  );
}

export default function ReviewSession() {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [outcomes, setOutcomes] = useState<ReviewOutcome[]>([]);
  const [signInError, setSignInError] = useState<string | null>(null);
  // Read once the page is in the browser: Daily Dose and Practice link here with ?from= so the way back returns there.
  const [back, setBack] = useState<ReviewReturn>(() => reviewReturn(""));

  const load = useCallback(async (u: User) => {
    try {
      const res = await fetchMyReviews(u);
      setItems(res.items);
      setOutcomes([]);
      setStatus("ready");
    } catch (err) {
      console.error("[ReviewSession] load failed:", err);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setBack(reviewReturn(window.location.search));
      setUser(u);
      if (!u) {
        setStatus("unauthenticated");
        return;
      }
      load(u);
    });
  }, [load]);

  const handleSignIn = async () => {
    setSignInError(null);
    try {
      await signInWithGoogle(SIGN_IN_LOCATION.plan);
    } catch (err) {
      setSignInError(signInErrorMessage(err));
    }
  };

  const shell = (body: ReactNode, meta?: string) => (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />
      <header className="nk-head">
        <div className="nk-head__inner">
          <ol className="nk-crumbs">
            <li><Link href={LEARN_INDEX}>Syllabus</Link></li>
            <li><Link href={MY_PLAN_PATH}>My plan</Link></li>
            <li aria-current="page">Reviews</li>
          </ol>
          <h1 className="display nk-head__title">Your reviews</h1>
          {meta && <p className="nk-head__meta">{meta}</p>}
        </div>
      </header>
      <div className="np-shell">{body}</div>
      <Footer />
    </div>
  );

  if (status === "loading") {
    return (
      <>
        <Header />
        <div className="pf-loading">
          <p>Loading your reviews…</p>
        </div>
      </>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
        <Header />
        <SignInPanel
          title="Your reviews"
          reason={`${SCHEDULE_LINE} Sign in to see the ones due today.`}
          error={signInError}
          onSignIn={() => void handleSignIn()}
          backHref={back.href}
          backLabel={back.label}
        />
        <Footer />
      </div>
    );
  }

  if (status === "error" || !user) {
    return shell(<p className="pf-note">Could not load your reviews. Refresh to try again.</p>);
  }

  if (items.length === 0) {
    return shell(
      <div className="gate">
        <h2 className="display gate__title">No reviews due</h2>
        <p className="gate__reason">{SCHEDULE_LINE}</p>
        <BackLink back={back} />
      </div>
    );
  }

  const current = items[outcomes.length];
  if (!current) {
    return shell(
      <div className="gate">
        <h2 className="display gate__title">Done for today</h2>
        <p className="gate__reason">{summaryLine(outcomes)}</p>
        <BackLink back={back} />
      </div>
    );
  }

  return shell(
    <ReviewQuestion
      key={current.qid}
      user={user}
      item={current}
      position={outcomes.length + 1}
      total={items.length}
      onDone={(o) => {
        setOutcomes((prev) => [...prev, o]);
        window.scrollTo({ top: 0 });
      }}
    />,
    `${plural(items.length, "question", "questions")} you got wrong before, back for another go`
  );
}
