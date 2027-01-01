// RoadmapHero — the banner above every roadmap surface: title, nav, and the mode's progress
import RoadmapNav from "./RoadmapNav";
import ContentUpdated from "@/app/components/ContentUpdated";
import type { ContentDates } from "@/constants/contentDates";
import ModeProgressBar from "./ModeProgressBar";
import DailyDoseStreakBanner from "./DailyDoseStreakBanner";
import type { Mode } from "../models/mode";
import type { PyqExam } from "../models/pyq";
import { HOME_COUNTS, PYQ_YEAR_RANGE } from "@/app/lib/homeCounts";
import { XAT_EARLIEST_YEAR, XAT_LATEST_YEAR, XAT_PAPERS } from "@/constants/pyqPapers";

/**
 * Copy per mode, as data. This replaced two parallel four-branch ternaries inline in the
 * markup — the kind of repeated conditional the no-magic-strings rule exists to prevent,
 * and the reason adding a fifth surface previously meant editing two expressions in two
 * places and hoping they stayed aligned.
 */
const MODE_COPY: Record<Mode, { title: string; subtitle: string }> = {
  learn: {
    title: "The CAT syllabus, in order",
    subtitle: `${HOME_COUNTS.sections} sections, ${HOME_COUNTS.topics} topics and ${HOME_COUNTS.subtopics} subtopics, each laid out in the order to study it, with the lessons inside every subtopic`,
  },
  practice: {
    title: "CAT Practice",
    subtitle: "Topic-wise practice questions across VARC, DILR and Quant",
  },
  "daily-dose": {
    title: "Your Daily Dose",
    subtitle: "One short timed set a day, to keep your pacing warm between full mocks",
  },
  pyq: {
    title: "CAT Previous Year Papers",
    // Was "Every official CAT paper from 1990 to 2025", which is not true: there are 39
    // papers covering 24 years, with 1992-95 and 2009-16 absent. The count is derived so
    // it cannot drift from the data the page lists.
    subtitle: `${HOME_COUNTS.pyqPapers} official papers, ${PYQ_YEAR_RANGE}. Read one with full solutions, or take it as a timed mock.`,
  },
};

/** XAT's past papers have a page of their own; the other surfaces are CAT's only. */
const XAT_PYQ_COPY = {
  kicker: "XAT preparation",
  title: "XAT Previous Year Papers",
  subtitle: `${XAT_PAPERS.length} papers, ${XAT_EARLIEST_YEAR} to ${XAT_LATEST_YEAR}, as XLRI set them. Read one with full solutions, or take it as a timed mock on XAT's own clock and marking.`,
};
const CAT_KICKER = "CAT preparation";

export type RoadmapHeroProps = {
  mode: Mode;
  /** The nav only renders once a subject is resolved, as it did before the extraction. */
  showNav: boolean;
  learn: { done: number; total: number };
  practice: { done: number; total: number };
  pyq: { solved: number; target: number };
  /** Which exam's past papers the pyq surface lists. */
  pyqExam?: PyqExam;
  /** Replaces the mode's title: a topic or subtopic page is headed by its own name, not the syllabus's. */
  heading?: string | null;
  /** Shown as the "Updated" line when the page passes its content dates. */
  updated?: ContentDates | null;
  /** "p" while a node is open in the reader, whose title is then the page's one h1. */
  headingAs?: "h1" | "p";
};

export default function RoadmapHero({ mode, showNav, learn, practice, pyq, pyqExam = "CAT", heading, updated, headingAs = "h1" }: RoadmapHeroProps) {
  const isXat = mode === "pyq" && pyqExam === "XAT";
  const copy = isXat ? XAT_PYQ_COPY : MODE_COPY[mode];
  const Heading = headingAs;

  return (
    <>
      <div className="roadmap-hero">
        <div className="roadmap-hero__inner">
          <p className="ed-kicker" style={{ margin: "0 0 12px" }}>
            {isXat ? XAT_PYQ_COPY.kicker : CAT_KICKER}
          </p>
          <Heading className="display roadmap-hero__title">{heading ?? copy.title}</Heading>
          <p className="roadmap-hero__subtitle">{copy.subtitle}</p>
          {updated && <ContentUpdated dates={updated} />}

          {/* Overall progress — contextual to the active mode. */}
          <div className="roadmap-hero__progress">
        {mode === "daily-dose" ? (
          <DailyDoseStreakBanner />
        ) : mode === "learn" ? (
          // A 0/61 bar is the first data a new reader would meet, and it says nothing yet.
          learn.done > 0 && (
            <ModeProgressBar
              current={learn.done}
              total={learn.total}
              label="subtopics"
              infoText="Counts subtopics you've marked complete in Learn mode."
            />
          )
        ) : mode === "practice" ? (
          // Same rule as Learn: a 0/95 bar says nothing to someone who has not started.
          practice.done > 0 && (
          <ModeProgressBar
            current={practice.done}
            total={practice.total}
            label="sets practised"
            infoText="A set counts once you've attempted every question in it — a Quant chapter, a DILR set, or an RC passage."
          />
          )
        ) : (
          pyq.solved > 0 && (
          <ModeProgressBar
            current={pyq.solved}
            total={pyq.target}
            label="PYQ solved"
            infoText="~20 official questions gives solid hands-on exposure to the real exam's format. Both Practice and Mock Test answers count."
          />
          )
        )}
          </div>
        </div>
      </div>

      {/*
        Sticky surface switcher, a SIBLING of the hero rather than a child of it: a sticky
        element only sticks within its parent's box, so nested in the hero it unpinned the
        moment the hero scrolled past. Here the parent is the page root, so it stays under
        the masthead the whole way down — previously the only way back to Practice or Past
        papers from deep in a surface was scrolling to the top.
      */}
      {showNav && (
        <div className="roadmap-navbar sticky-under-header">
          <div className="roadmap-navbar__inner">
            <RoadmapNav />
          </div>
        </div>
      )}
    </>
  );
}
