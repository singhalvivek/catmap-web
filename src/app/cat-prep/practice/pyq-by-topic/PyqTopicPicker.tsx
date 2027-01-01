// PyqTopicPicker — choose CAT or XAT, one of its topics and any of its offered years; submits as a plain GET form
"use client";

import { useState } from "react";
import Form from "next/form";
import type { PyqExam, PyqSection, PyqTopicCounts } from "@/app/cat-prep/models/pyq";
import { PYQ_TOPIC_EXAM_SECTIONS, PYQ_TOPIC_EXAM_YEARS, getPyqTopic } from "@/constants/pyqTopics";
import { PYQ_EXAMS } from "@/constants/pyqPapers";
import { PYQ_TOPIC_PRACTICE } from "@/constants/routes";
import {
  listYears,
  pyqTopicGroups,
  questionCountLabel,
  topicCountForYears,
} from "@/lib/pyqTopicQuery";
import { trackEvent } from "@/app/components/analytics";
import PyqSectionBullet from "@/app/cat-prep/components/PyqSectionBullet";

function quickPicks(examYears: number[]) {
  return [
    { label: "Last 3", years: examYears.slice(0, 3) },
    { label: "Last 5", years: examYears.slice(0, 5) },
    { label: "All", years: examYears },
    { label: "Clear", years: [] },
  ];
}

// The tab a topic lives under, or the exam's first tab when nothing of it is picked yet.
function sectionOf(exam: PyqExam, topicSlug: string | null): PyqSection {
  const topic = getPyqTopic(topicSlug ?? "");
  return topic?.exam === exam ? topic.section : PYQ_TOPIC_EXAM_SECTIONS[exam][0].section;
}

export default function PyqTopicPicker({
  counts,
  initialExam,
  initialTopic,
  initialYears,
  collapsed,
}: {
  /** Both exams' counts: their topic slugs never collide. */
  counts: PyqTopicCounts;
  /** The picked topic's exam, or the exam to open on when none is picked. */
  initialExam: PyqExam;
  initialTopic: string | null;
  initialYears: number[];
  /** A set is showing below, so the picker starts as a one-line summary of it. */
  collapsed: boolean;
}) {
  const [isOpen, setIsOpen] = useState(!collapsed);
  const [exam, setExam] = useState(initialExam);
  const [topicSlug, setTopicSlug] = useState(initialTopic);
  const [years, setYears] = useState(initialYears);
  const [section, setSection] = useState(sectionOf(initialExam, initialTopic));
  const topic = topicSlug ? getPyqTopic(topicSlug) : undefined;
  const examYears = PYQ_TOPIC_EXAM_YEARS[exam];

  const total = topic ? topicCountForYears(counts, topic.slug, years) : 0;
  // With no year picked yet, a topic's count is over every offered year, so the chips
  // still say which topics are worth choosing.
  const countYears = years.length > 0 ? years : examYears;

  if (!isOpen && topic) {
    return (
      <div className="pyq-picker" data-collapsed="true">
        <p className="pyq-picker__summary">
          <strong>{topic.name}</strong> · {topic.exam} {listYears(years)} · {questionCountLabel(total)}
        </p>
        <button type="button" className="ed-btn" data-weight="secondary" onClick={() => setIsOpen(true)}>
          Change topic or years
        </button>
      </div>
    );
  }

  function toggleYear(year: number) {
    setYears((prev) =>
      prev.includes(year)
        ? prev.filter((y) => y !== year)
        : examYears.filter((y) => y === year || prev.includes(y))
    );
  }

  // A topic is one exam's, so moving to the other exam lets it go; picked years stay where that exam has them.
  function switchExam(next: PyqExam) {
    setExam(next);
    setSection(sectionOf(next, topicSlug));
    if (topic?.exam !== next) setTopicSlug(null);
    setYears((prev) => PYQ_TOPIC_EXAM_YEARS[next].filter((y) => prev.includes(y)));
  }

  function cancel() {
    setExam(initialExam);
    setTopicSlug(initialTopic);
    setYears(initialYears);
    setSection(sectionOf(initialExam, initialTopic));
    setIsOpen(false);
  }

  const status = !topic
    ? "Choose a topic."
    : years.length === 0
      ? "Choose at least one year."
      : total === 0
        ? `No ${topic.name} questions in ${topic.exam} ${listYears(years)}. Add another year.`
        : `${questionCountLabel(total)} from ${topic.exam} ${listYears(years)}.`;

  return (
    <Form
      action={PYQ_TOPIC_PRACTICE}
      className="pyq-picker"
      onSubmit={() => {
        if (topic) {
          trackEvent("pyq_topic_set_started", {
            topic: topic.slug,
            years: years.join(","),
            questions: total,
          });
        }
      }}
    >
      <fieldset className="pyq-picker__field">
        <legend className="pyq-picker__legend np-step">
          <span className="np-step__num" aria-hidden="true">1</span>
          Choose a topic
        </legend>
        <div className="pyq-picker__chips pyq-picker__exams" role="group" aria-label="Exam">
          {PYQ_EXAMS.map((e) => (
            <button
              key={e}
              type="button"
              className="ed-chip"
              data-selected={exam === e}
              aria-pressed={exam === e}
              onClick={() => switchExam(e)}
            >
              {e}
            </button>
          ))}
        </div>
        <div className="pyq-picker__chips" role="group" aria-label={`${exam} section`}>
          {PYQ_TOPIC_EXAM_SECTIONS[exam].map((s) => (
            <button
              key={s.section}
              type="button"
              className="ed-chip np-section-chip"
              data-selected={section === s.section}
              aria-pressed={section === s.section}
              onClick={() => setSection(s.section)}
            >
              <PyqSectionBullet section={s.section} size="sm" labelled={false} />
              {s.label}
            </button>
          ))}
        </div>
        <p className="pyq-picker__hint">
          Counts are for {years.length > 0 ? "the years you picked" : `all ${examYears.length} ${exam} years`}.
        </p>

        {/* Every section's radios stay in the form, only hidden, so a topic picked under
            Quant is still submitted after a look at VARC. */}
        {PYQ_TOPIC_EXAM_SECTIONS[exam].map((s) => (
          <div key={s.section} hidden={s.section !== section}>
            {pyqTopicGroups(s.section).map(({ group, topics }) => (
              <div key={group} className="pyq-picker__group">
                <p className="pyq-picker__group-name">{group}</p>
                <div className="pyq-picker__chips">
                  {topics.map((t) => {
                    const count = topicCountForYears(counts, t.slug, countYears);
                    const checked = t.slug === topicSlug;
                    return (
                      <label
                        key={t.slug}
                        className="ed-chip"
                        data-selected={checked}
                        data-state={count === 0 ? "inert" : undefined}
                      >
                        <input
                          type="radio"
                          name="topic"
                          value={t.slug}
                          checked={checked}
                          onChange={() => setTopicSlug(t.slug)}
                          className="ed-sr-only"
                        />
                        {t.name}
                        <span className="pyq-picker__count">{count}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
      </fieldset>

      <fieldset className="pyq-picker__field">
        <legend className="pyq-picker__legend np-step">
          <span className="np-step__num" aria-hidden="true">2</span>
          Choose the years
        </legend>
        <div className="pyq-picker__chips">
          {examYears.map((year) => {
            const checked = years.includes(year);
            return (
              <label key={year} className="ed-chip" data-selected={checked}>
                <input
                  type="checkbox"
                  name="year"
                  value={year}
                  checked={checked}
                  onChange={() => toggleYear(year)}
                  className="ed-sr-only"
                />
                {year}
                {topic && <span className="pyq-picker__count">{counts[topic.slug]?.[year] ?? 0}</span>}
              </label>
            );
          })}
        </div>
        <div className="pyq-picker__quick">
          {quickPicks(examYears).map((pick) => (
            <button
              key={pick.label}
              type="button"
              className="ed-btn"
              data-weight="quiet"
              onClick={() => setYears(pick.years)}
            >
              {pick.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="pyq-picker__submit">
        <button type="submit" className="ed-btn" data-weight="primary" disabled={total === 0}>
          Start practice
        </button>
        {collapsed && (
          <button type="button" className="ed-btn" data-weight="quiet" onClick={cancel}>
            Cancel
          </button>
        )}
        <p className="pyq-picker__status" aria-live="polite">
          {status}
        </p>
      </div>
    </Form>
  );
}
