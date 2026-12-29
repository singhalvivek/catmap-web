// PyqFormatHistory — why CAT has no papers for 2009–2016, a timeline of the format since 2008, and FAQs with FAQPage JSON-LD
import Link from "next/link";
import { JsonLd } from "@/app/components/JsonLd";
import {
  CAT_FORMAT_ERAS,
  CAT_FORMAT_FAQS,
  CAT_FORMAT_HISTORY_COPY as COPY,
  catFormatYearsLabel,
  type CatFormatEra,
} from "@/constants/catFormatHistory";
import { PYQ_PAPERS, pyqPaperSearchName, type PyqPaperMeta } from "@/constants/pyqPapers";
import { PYQ_INDEX } from "@/constants/routes";

const HEADING_ID = "pyq-format-history-title";
const CAPTION_ID = "pyq-format-history-caption";

/** The era's papers grouped by year, oldest first, slots in order. */
function papersByYear(era: CatFormatEra): { year: number; papers: PyqPaperMeta[] }[] {
  const inEra = PYQ_PAPERS.filter((p) => p.examYear >= era.from && p.examYear <= era.to);
  const years = [...new Set(inEra.map((p) => p.examYear))].sort((a, b) => a - b);
  return years.map((year) => ({
    year,
    papers: inEra.filter((p) => p.examYear === year).sort((a, b) => (a.examSlot ?? 0) - (b.examSlot ?? 0)),
  }));
}

function EraPapers({ era }: { era: CatFormatEra }) {
  return (
    <ul className="np-format-history__papers">
      {papersByYear(era).map(({ year, papers }) => (
        <li key={year}>
          {papers.length === 1 && papers[0].examSlot === null ? (
            <Link href={`${PYQ_INDEX}/${papers[0].slug}`} prefetch={false}>
              CAT {year} paper
            </Link>
          ) : (
            <>
              <span className="np-format-history__year">{year}</span>
              {papers.map((p) => (
                <Link
                  key={p.slug}
                  href={`${PYQ_INDEX}/${p.slug}`}
                  prefetch={false}
                  aria-label={pyqPaperSearchName(p)}
                >
                  Slot {p.examSlot}
                </Link>
              ))}
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function PyqFormatHistory() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: CAT_FORMAT_FAQS.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <section className="nk-anchor" aria-labelledby={HEADING_ID}>
      <JsonLd data={jsonLd} />
      <div className="nk-anchor__inner">
        <h2 id={HEADING_ID} className="nk-anchor__title">
          {COPY.heading}
        </h2>
        <p className="nk-anchor__overview">{COPY.answer}</p>
        {/* Focusable so a keyboard can scroll the table sideways on a phone. */}
        <div className="np-format-history__scroll" role="region" aria-labelledby={CAPTION_ID} tabIndex={0}>
          <table className="np-topic-index__table np-format-history__table">
            <caption id={CAPTION_ID}>{COPY.caption}</caption>
            <thead>
              <tr>
                <th scope="col">Years</th>
                <th scope="col">Questions</th>
                <th scope="col">Time</th>
                <th scope="col">Sections</th>
                <th scope="col">What changed</th>
                <th scope="col">Papers</th>
              </tr>
            </thead>
            <tbody>
              {CAT_FORMAT_ERAS.map((era) => (
                <tr key={era.from}>
                  <th scope="row">{catFormatYearsLabel(era)}</th>
                  <td className="np-format-history__num">{era.questions}</td>
                  <td className="np-format-history__num">
                    {era.minutes} min
                    {era.durationNote && <span className="np-format-history__aside">{era.durationNote}</span>}
                  </td>
                  <td className="np-format-history__sections">{era.sections}</td>
                  <td className="np-format-history__notes">{era.notes}</td>
                  {era.papersReleased ? (
                    <td>
                      <EraPapers era={era} />
                    </td>
                  ) : (
                    <td data-state="inert">{COPY.notReleased}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="nk-anchor__faqs">
          {CAT_FORMAT_FAQS.map((f) => (
            <details key={f.question} className="guide-faq">
              <summary className="guide-faq__q">
                <span>{f.question}</span>
                <span className="guide-faq__mark" aria-hidden="true" />
              </summary>
              <p className="guide-faq__a">{f.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
