// resend — POST /api/webhooks/resend: Resend reports contact changes; an unsubscribe there withdraws updates consent here
import { NextRequest, NextResponse } from "next/server";
import { requiredServerEnv } from "@/config/requireEnv";
import { verifyResendWebhook } from "@/lib/email/verifyResendWebhook";
import { findUidByEmail, withdrawUpdatesConsent } from "@/lib/userProfileQueries";
import { CONSENT_SOURCE } from "@/constants/userProfile";

const CONTACT_UPDATED = "contact.updated";
const CONTACT_DELETED = "contact.deleted";

type ContactEvent = {
  type?: string;
  created_at?: string;
  data?: { email?: string; unsubscribed?: boolean };
};

/** When Resend saw the change; a missing or unreadable time counts as now. */
function occurredAt(event: ContactEvent): Date {
  const at = event.created_at ? new Date(event.created_at) : null;
  return at && !Number.isNaN(at.getTime()) ? at : new Date();
}

/**
 * Someone who unsubscribes from a broadcast, or is removed from the list in Resend's
 * dashboard, has withdrawn: the profile must say so, or the Profile page would still show
 * them as subscribed. A re-subscribe in Resend is not taken as consent; that only comes
 * from the box on the site.
 */
function isWithdrawal(event: ContactEvent): boolean {
  if (event.type === CONTACT_DELETED) return true;
  return event.type === CONTACT_UPDATED && event.data?.unsubscribed === true;
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  try {
    const valid = verifyResendWebhook(
      rawBody,
      {
        id: request.headers.get("svix-id"),
        timestamp: request.headers.get("svix-timestamp"),
        signature: request.headers.get("svix-signature"),
      },
      requiredServerEnv("RESEND_WEBHOOK_SECRET"),
    );
    if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

    const event = JSON.parse(rawBody) as ContactEvent;
    const email = event.data?.email;
    if (email && isWithdrawal(event)) {
      const uid = await findUidByEmail(email);
      const source =
        event.type === CONTACT_DELETED ? CONSENT_SOURCE.emailListRemoved : CONSENT_SOURCE.emailUnsubscribe;
      if (uid) await withdrawUpdatesConsent(uid, source, occurredAt(event));
    }
    // Acknowledge everything verified, handled or not, so Resend doesn't retry it.
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/webhooks/resend]", err);
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
