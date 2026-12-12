// verifyResendWebhook.test — the Svix signature check on Resend webhooks: valid, tampered, stale and rotated signatures
import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyResendWebhook } from "../lib/email/verifyResendWebhook";

const KEY = Buffer.from("test-webhook-key-not-used-anywhere-else");
const SECRET = `whsec_${KEY.toString("base64")}`;
const NOW = 1_765_000_000;
const ID = "msg_test";
const BODY = JSON.stringify({ type: "contact.updated", data: { email: "a@b.com", unsubscribed: true } });

function sign(body: string, timestamp: number, key: Buffer = KEY): string {
  return `v1,${createHmac("sha256", key).update(`${ID}.${timestamp}.${body}`).digest("base64")}`;
}

const headers = (signature: string, timestamp: number = NOW) => ({
  id: ID,
  timestamp: String(timestamp),
  signature,
});

describe("verifyResendWebhook", () => {
  it("accepts a correctly signed delivery", () => {
    expect(verifyResendWebhook(BODY, headers(sign(BODY, NOW)), SECRET, NOW)).toBe(true);
  });

  it("rejects a changed body", () => {
    const forged = BODY.replace("a@b.com", "victim@b.com");
    expect(verifyResendWebhook(forged, headers(sign(BODY, NOW)), SECRET, NOW)).toBe(false);
  });

  it("rejects a signature made with another secret", () => {
    const other = sign(BODY, NOW, Buffer.from("another-key"));
    expect(verifyResendWebhook(BODY, headers(other), SECRET, NOW)).toBe(false);
  });

  it("rejects a delivery older than five minutes, even if signed", () => {
    const old = NOW - 6 * 60;
    expect(verifyResendWebhook(BODY, headers(sign(BODY, old), old), SECRET, NOW)).toBe(false);
  });

  it("accepts any one matching signature among several (secret rotation)", () => {
    const rotated = `v1,${Buffer.from("nope").toString("base64")} ${sign(BODY, NOW)}`;
    expect(verifyResendWebhook(BODY, headers(rotated), SECRET, NOW)).toBe(true);
  });

  it("rejects missing headers and a malformed secret without throwing", () => {
    expect(verifyResendWebhook(BODY, { id: null, timestamp: String(NOW), signature: sign(BODY, NOW) }, SECRET, NOW)).toBe(false);
    expect(verifyResendWebhook(BODY, headers(sign(BODY, NOW)), "not-a-whsec", NOW)).toBe(false);
    expect(verifyResendWebhook(BODY, headers("v1,"), SECRET, NOW)).toBe(false);
  });
});
