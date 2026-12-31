// CitationAnchor — server-rendered answer-first overview and FAQ (<details>) with matching FAQPage JSON-LD
import Link from "next/link";
import { JsonLd } from "@/app/components/JsonLd";
import type { CitationAnchorContent } from "@/lib/citationAnchor";
import { ANCHOR_TITLE_ID } from "@/constants/pageAnchors";

/** `structuredData` false leaves out the FAQPage JSON-LD: the map rebuilds this block in the browser for a topic it shows under another page's URL. */
export default function CitationAnchor({
  content,
  structuredData = true,
}: {
  content: CitationAnchorContent;
  structuredData?: boolean;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <section className="nk-anchor" aria-labelledby={ANCHOR_TITLE_ID}>
      {structuredData && <JsonLd data={jsonLd} />}
      <div className="nk-anchor__inner">
        <h2 id={ANCHOR_TITLE_ID} className="nk-anchor__title">
          {content.heading}
        </h2>
        <p className="nk-anchor__overview">{content.overview}</p>
        <ul className="nk-anchor__links">
          {content.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="ed-chip">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="nk-anchor__faqs">
          {content.faqs.map((f) => (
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
