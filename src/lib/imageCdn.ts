// imageCdn — turns stored S3 image links into signed CloudFront links; server-side only
import { createSign } from "node:crypto";
import { requiredServerEnv } from "@/config/requireEnv";
import {
  S3_IMAGE_ORIGIN,
  IMAGE_CDN_ORIGIN,
  IMAGE_CDN_KEY_PAIR_ID,
  IMAGE_CDN_LINK_EXPIRES_EPOCH_S,
  IMAGE_CDN_PRIVATE_KEY_ENV,
} from "@/constants/imageCdn";

// CloudFront's own URL-safe alphabet for signed URLs, not RFC 4648 base64url.
function cloudFrontBase64(bytes: Buffer): string {
  return bytes.toString("base64").replace(/\+/g, "-").replace(/=/g, "_").replace(/\//g, "~");
}

/**
 * A canned-policy signed URL. CloudFront canned policies are signed with RSA-SHA1 over this
 * exact JSON (no whitespace), and the URL must be the one the browser will request.
 */
export function signCloudFrontUrl(
  url: string,
  keyPairId: string,
  expiresEpochS: number,
  privateKeyPem: string,
): string {
  const policy = JSON.stringify({
    Statement: [{ Resource: url, Condition: { DateLessThan: { "AWS:EpochTime": expiresEpochS } } }],
  });
  const signature = createSign("RSA-SHA1").update(policy).sign(privateKeyPem);
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}Expires=${expiresEpochS}&Signature=${cloudFrontBase64(signature)}&Key-Pair-Id=${keyPairId}`;
}

// Hosting dashboards often store a PEM with literal "\n" in place of newlines.
function privateKey(): string {
  return requiredServerEnv(IMAGE_CDN_PRIVATE_KEY_ENV).replace(/\\n/g, "\n");
}

// Links are deterministic (fixed expiry), so each is signed once per server process.
const signedByS3Url = new Map<string, string>();

/** The link the browser should load: a signed CloudFront link for our bucket, anything else as is. */
export function deliveryUrl(url: string): string {
  if (!url.startsWith(S3_IMAGE_ORIGIN)) return url;
  const known = signedByS3Url.get(url);
  if (known) return known;
  // The signature must cover the exact URL the browser requests, so a raw space or non-ASCII
  // character in an older stored key is percent-encoded the way the browser will encode it.
  const cdnUrl = new URL(IMAGE_CDN_ORIGIN + url.slice(S3_IMAGE_ORIGIN.length)).href;
  const signed = signCloudFrontUrl(cdnUrl, IMAGE_CDN_KEY_PAIR_ID, IMAGE_CDN_LINK_EXPIRES_EPOCH_S, privateKey());
  signedByS3Url.set(url, signed);
  return signed;
}

// Some older docs have no imageUrls field; the client already treats that as no images.
export function deliveryUrls(urls: readonly string[] | undefined): string[] {
  return (urls ?? []).map(deliveryUrl);
}
