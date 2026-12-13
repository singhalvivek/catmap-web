// LegalPage — shared layout for the privacy policy and terms of service: a page head, then one reading column
import type { ReactNode } from "react";
import Header from "@/app/cat-prep/components/Header";
import Footer from "@/app/cat-prep/components/Footer";
import { CONTACT_EMAIL, GITHUB_ISSUES_URL, WHATSAPP_URL } from "@/constants/contact";

/** Both documents carry the same date; bump it whenever either one changes. */
export const LEGAL_LAST_UPDATED = "12 December 2026";

export function LegalPage({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--paper)" }}>
      <Header />

      <header className="nk-head">
        <div className="nk-head__inner">
          <h1 className="display nk-head__title">{title}</h1>
          <p className="nk-head__meta">{summary}</p>
          <p className="legal-updated">Last updated {LEGAL_LAST_UPDATED}</p>
        </div>
      </header>

      <div className="legal">
        <div className="nk-read">
          {children}

          <LegalSection heading="Contact">
            <p>
              Questions or requests about this document, or about your data, can be emailed to{" "}
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>, sent on{" "}
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
              , or raised as an issue on{" "}
              <a href={GITHUB_ISSUES_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              . We aim to reply within 30 days.
            </p>
          </LegalSection>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="legal-section">
      <h2>{heading}</h2>
      {children}
    </section>
  );
}
