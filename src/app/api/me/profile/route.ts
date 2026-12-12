// profile — GET/PUT /api/me/profile: the signed-in user's details and updates consent; PUT keeps Resend's contact list in step
import { after, NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/requireUser";
import { parseProfileInput } from "@/lib/userProfileInput";
import {
  ConsentConflictError,
  getProfileDoc,
  markEmailListSynced,
  touchLastSeen,
  saveProfile,
  skipProfile,
  toProfileView,
} from "@/lib/userProfileQueries";
import { syncContact } from "@/lib/email/resendContacts";
import { CONSENT_SOURCE, PROFILE_ACTION } from "@/constants/userProfile";
import type { ConsentBasis, UserProfileDoc } from "@/app/cat-prep/models/userProfile";

export async function GET(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;

  const { uid } = auth.user;
  try {
    const doc = await getProfileDoc(uid);
    // The Header asks once per browser session, so this is a visit record, not a page count.
    if (doc) {
      after(() =>
        touchLastSeen(uid).catch((err) => console.error("[GET /api/me/profile] lastSeenAt failed", err)),
      );
    }
    return NextResponse.json(toProfileView(doc));
  } catch (err) {
    console.error("[GET /api/me/profile]", err);
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

/**
 * Runs after the response, so a slow Resend never holds up "Saving…". Re-reads the profile
 * first, so it sends the latest state even if another save landed meanwhile. Never throws:
 * on failure the pending flag stays set, and the browser asks for a retry on a later visit
 * (ProfileView.emailListSyncPending).
 */
async function syncEmailList(uid: string): Promise<void> {
  try {
    const doc = await getProfileDoc(uid);
    if (!doc?.emailListSyncPending) return;
    await syncContact({
      email: doc.email,
      firstName: doc.name ?? null,
      unsubscribed: doc.emailListPendingUnsubscribed,
    });
    await markEmailListSynced(doc);
  } catch (err) {
    console.error("[PUT /api/me/profile] email list sync failed", err);
  }
}

function parseBasis(raw: unknown): ConsentBasis | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { updatesConsent } = raw as Record<string, unknown>;
  return typeof updatesConsent === "boolean" ? { updatesConsent } : null;
}

export async function PUT(request: NextRequest) {
  const auth = await requireUser(request);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  try {
    let doc: UserProfileDoc | null;
    if (body.action === PROFILE_ACTION.skip) {
      doc = await skipProfile(user);
    } else if (body.action === PROFILE_ACTION.retrySync) {
      doc = await getProfileDoc(user.uid);
      if (!doc) return NextResponse.json({ error: "No profile" }, { status: 404 });
    } else if (body.action === PROFILE_ACTION.save) {
      const basis = parseBasis(body.consentBasis);
      if (!basis) return NextResponse.json({ error: "Missing consentBasis" }, { status: 400 });
      const existing = await getProfileDoc(user.uid);
      const parsed = parseProfileInput(body.profile, new Date(), existing?.targetYear);
      if (!parsed.ok) return NextResponse.json({ errors: parsed.errors }, { status: 400 });
      const source =
        body.source === CONSENT_SOURCE.profilePage
          ? CONSENT_SOURCE.profilePage
          : CONSENT_SOURCE.profileSetup;
      doc = await saveProfile(user, parsed.value, basis, source);
    } else {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }

    after(() => syncEmailList(user.uid));
    return NextResponse.json(toProfileView(doc));
  } catch (err) {
    if (err instanceof ConsentConflictError) {
      return NextResponse.json({ error: "Consent changed elsewhere" }, { status: 409 });
    }
    console.error("[PUT /api/me/profile]", err);
    return NextResponse.json({ error: "Failed to save profile" }, { status: 500 });
  }
}
