// resendEmail — sends one email through Resend's single-send API, and refuses to from a local e2e run; server-side only
import { requiredServerEnv } from "@/config/requireEnv";
import { serverAuthEmulatorHost } from "@/config/authEmulator";

const EMAILS_URL = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 8000;

export type OutgoingEmail = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  /** Resend drops a second send with the same key within 24 hours, so a retried or doubled run mails no one twice. */
  idempotencyKey: string;
};

export async function sendEmail(email: OutgoingEmail): Promise<void> {
  // Students in a local e2e run are made up; callers should never get here, and this is the last stop if one does.
  if (serverAuthEmulatorHost()) throw new Error("Refusing to send email from a local e2e run");
  const { idempotencyKey, ...body } = email;
  const res = await fetch(EMAILS_URL, {
    method: "POST",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${requiredServerEnv("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Resend emails ${res.status}: ${await res.text()}`);
}
