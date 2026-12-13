// DailyDoseSection — the Daily Dose tab's body: today's set, then why a daily set works
import DailyChallengeCard from "./DailyChallengeCard";

export default function DailyDoseSection() {
  return (
    <div className="nk-dd">
      <DailyChallengeCard />

      <section  aria-labelledby="dd-why-heading">
        <h2 id="dd-why-heading" className="display nk-dd-why__title">
          Why one set a day beats cramming
        </h2>
        <div className="nk-read nk-dd-why__body">
          <p>
            CAT rewards consistency, not bursts. A few focused minutes every day build the reading
            speed, vocabulary and calculation fluency that decide your percentile.
          </p>
          <p>
            A short timed set keeps section pacing and accuracy from going rusty between full
            mocks, and the streak turns &ldquo;I should study&rdquo; into &ldquo;I already did
            today&rdquo;.
          </p>
        </div>
      </section>
    </div>
  );
}
