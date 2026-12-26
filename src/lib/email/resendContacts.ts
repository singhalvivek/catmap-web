// resendContacts — keeps a person's entry in Resend's contact list in step with their updates consent (skipped in a local e2e run); server-side only
import { requiredServerEnv } from "@/config/requireEnv";
import { serverAuthEmulatorHost } from "@/config/authEmulator";

const CONTACTS_URL = "https://api.resend.com/contacts";
const REQUEST_TIMEOUT_MS = 8000;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE = 422;

export type ContactSync = {
  email: string;
  firstName: string | null;
  /**
   * Set only when consent changed on the site and that change hasn't reached Resend yet.
   * Left out otherwise, so an ordinary save never overrides an unsubscribe made in Resend
   * whose webhook we may have missed.
   */
  unsubscribed?: boolean;
};

function request(method: "POST" | "PATCH", url: string, body?: object): Promise<Response> {
  return fetch(url, {
    method,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    headers: {
      // Contacts need a Full access key; a Sending access key gets 401 restricted_api_key.
      Authorization: `Bearer ${requiredServerEnv("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function fail(res: Response): Promise<never> {
  throw new Error(`Resend contacts ${res.status}: ${await res.text()}`);
}

const contactUrl = (email: string) => `${CONTACTS_URL}/${encodeURIComponent(email)}`;

/**
 * Broadcasts go to a segment, and a contact created without one is in none, so it would
 * never receive one. Adding an existing member again is not an error worth failing on.
 */
async function addToSegment(email: string): Promise<void> {
  const segmentId = requiredServerEnv("RESEND_SEGMENT_ID");
  const res = await request("POST", `${contactUrl(email)}/segments/${encodeURIComponent(segmentId)}`);
  if (!res.ok && res.status !== HTTP_CONFLICT) return fail(res);
}

/**
 * Update by email first, since the address is the one key both sides share. Only someone
 * who has just opted in is ever created: a person who said no never enters the list, and
 * marking a contact we don't hold as unsubscribed has nothing to do.
 */
export async function syncContact(contact: ContactSync): Promise<void> {
  // Students in a local e2e run are made up: their addresses must never reach the mailing list.
  if (serverAuthEmulatorHost()) return;
  const fields: { first_name?: string; unsubscribed?: boolean } = {
    first_name: contact.firstName?.split(/\s+/)[0] || undefined,
  };
  if (contact.unsubscribed !== undefined) fields.unsubscribed = contact.unsubscribed;
  const subscribing = contact.unsubscribed === false;

  const updated = await request("PATCH", contactUrl(contact.email), fields);
  if (!updated.ok) {
    if (updated.status !== HTTP_NOT_FOUND) return fail(updated);
    if (!subscribing) return;

    const created = await request("POST", CONTACTS_URL, { email: contact.email, ...fields });
    if (!created.ok) {
      // Another request created it between our PATCH and POST; update that one instead.
      if (created.status !== HTTP_CONFLICT && created.status !== HTTP_UNPROCESSABLE) return fail(created);
      const retried = await request("PATCH", contactUrl(contact.email), fields);
      if (!retried.ok) return fail(retried);
    }
  }
  if (subscribing) await addToSegment(contact.email);
}
