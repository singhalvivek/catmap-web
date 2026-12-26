// e2e-reset — POST /api/dev/e2e-reset: deletes a local e2e run's made-up students (.test addresses only) from the database and clears the emulator; 404 everywhere else
import { NextRequest, NextResponse } from "next/server";
import { serverAuthEmulatorHost } from "@/config/authEmulator";
import { ENV } from "@/config/env";
import { USER_DATA_COLLECTIONS } from "@/constants/collections";
import { TEST_ADDRESS, USER_PROFILES_COLLECTION } from "@/constants/userProfile";
import { getDb } from "@/lib/mongodb";

/** The emulator's documented stand-in for an admin credential; it means nothing to real Firebase. */
const EMULATOR_ADMIN_BEARER = "owner";
const PAGE_SIZE = 1000;
/**
 * The e2e scripts send this header. A page on another site cannot add it without a CORS preflight, which this route
 * never answers, so no web page the developer happens to open can trigger a reset.
 */
const E2E_RESET_HEADER = "x-e2e-reset";

type EmulatorPage = { users?: { localId: string; email?: string }[]; nextPageToken?: string };

/**
 * Every emulator account with a .test address. The address is checked too, not just the account's presence: anyone
 * who can reach the emulator could plant an account under a real student's uid.
 */
async function emulatorTestUids(host: string): Promise<string[]> {
  const uids: string[] = [];
  let pageToken: string | undefined;
  do {
    const query = new URLSearchParams({ maxResults: String(PAGE_SIZE), ...(pageToken ? { nextPageToken: pageToken } : {}) });
    const url = `http://${host}/identitytoolkit.googleapis.com/v1/projects/${ENV.FIREBASE_PROJECT_ID}/accounts:batchGet?${query}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${EMULATOR_ADMIN_BEARER}` } });
    if (!res.ok) throw new Error(`Auth emulator account list failed: ${res.status}`);
    const page = (await res.json()) as EmulatorPage;
    for (const user of page.users ?? []) if (user.email && TEST_ADDRESS.test(user.email)) uids.push(user.localId);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return uids;
}

async function clearEmulatorAccounts(host: string): Promise<void> {
  const res = await fetch(`http://${host}/emulator/v1/projects/${ENV.FIREBASE_PROJECT_ID}/accounts`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Auth emulator account wipe failed: ${res.status}`);
}

export async function POST(request: NextRequest) {
  const host = serverAuthEmulatorHost();
  if (!host) return new NextResponse(null, { status: 404 });
  if (!request.headers.has(E2E_RESET_HEADER)) return NextResponse.json({ error: `Send the ${E2E_RESET_HEADER} header` }, { status: 400 });

  try {
    const db = await getDb();
    // Emulator accounts cover students who never finished their profile; the .test sweep
    // catches profiles left by an earlier run whose emulator accounts are gone.
    const leftover = (await db
      .collection(USER_PROFILES_COLLECTION)
      .distinct("uid", { email: TEST_ADDRESS })) as string[];
    const uids = [...new Set([...(await emulatorTestUids(host)), ...leftover])];

    const deleted: Record<string, number> = {};
    for (const { name, uidField } of USER_DATA_COLLECTIONS) {
      deleted[name] = uids.length === 0 ? 0 : (await db.collection(name).deleteMany({ [uidField]: { $in: uids } })).deletedCount;
    }
    // Accounts go last, so a failed delete above leaves them listed for the next reset.
    await clearEmulatorAccounts(host);
    return NextResponse.json({ students: uids.length, deleted });
  } catch (err) {
    console.error("[POST /api/dev/e2e-reset]", err);
    return NextResponse.json({ error: "Reset failed" }, { status: 500 });
  }
}
