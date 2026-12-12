// verifyResendWebhook — checks the Svix signature Resend puts on every webhook, without the svix library
import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET_PREFIX = "whsec_";
const SIGNATURE_VERSION = "v1,";
/** Svix's own default: a delivery older or newer than this is treated as a replay. */
const TOLERANCE_S = 5 * 60;

export type WebhookHeaders = {
  id: string | null;
  timestamp: string | null;
  signature: string | null;
};

/**
 * The signed content is `${id}.${timestamp}.${rawBody}`, HMAC-SHA256 with the base64
 * secret after its `whsec_` prefix. The header may carry several space-separated
 * signatures (during secret rotation); any one matching is enough. `rawBody` must be the
 * body exactly as received: re-serialised JSON would not match.
 */
export function verifyResendWebhook(
  rawBody: string,
  headers: WebhookHeaders,
  secret: string,
  nowS: number = Math.floor(Date.now() / 1000),
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature || !secret.startsWith(SECRET_PREFIX)) return false;

  const sentAt = Number(timestamp);
  if (!Number.isInteger(sentAt) || Math.abs(nowS - sentAt) > TOLERANCE_S) return false;

  const key = Buffer.from(secret.slice(SECRET_PREFIX.length), "base64");
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${rawBody}`).digest();

  return signature
    .split(" ")
    .filter((s) => s.startsWith(SIGNATURE_VERSION))
    .some((s) => {
      const given = Buffer.from(s.slice(SIGNATURE_VERSION.length), "base64");
      return given.length === expected.length && timingSafeEqual(given, expected);
    });
}
