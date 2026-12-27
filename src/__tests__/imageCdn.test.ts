// imageCdn.test — signed CloudFront links for PYQ images: signature verifies, alphabet, rewrite scope, missing key
import { generateKeyPairSync, createVerify } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signCloudFrontUrl, deliveryUrl, deliveryUrls } from "../lib/imageCdn";
import {
  S3_IMAGE_ORIGIN,
  IMAGE_CDN_ORIGIN,
  IMAGE_CDN_KEY_PAIR_ID,
  IMAGE_CDN_LINK_EXPIRES_EPOCH_S,
  IMAGE_CDN_PRIVATE_KEY_ENV,
} from "../constants/imageCdn";

// A throwaway pair generated per run; never the real signing key.
const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

const fromCloudFrontBase64 = (s: string) =>
  Buffer.from(s.replace(/-/g, "+").replace(/_/g, "=").replace(/~/g, "/"), "base64");

function cannedPolicy(url: string, expires: number): string {
  return `{"Statement":[{"Resource":"${url}","Condition":{"DateLessThan":{"AWS:EpochTime":${expires}}}}]}`;
}

describe("signCloudFrontUrl", () => {
  const url = "https://d111111abcdef8.cloudfront.net/cracku_pyq/cat-2025-slot-1/q%2012.png";

  it("appends Expires, Signature and Key-Pair-Id, with a signature over CloudFront's canned policy", () => {
    const signed = new URL(signCloudFrontUrl(url, "KTEST", 2082758400, privateKey));
    expect(signed.searchParams.get("Expires")).toBe("2082758400");
    expect(signed.searchParams.get("Key-Pair-Id")).toBe("KTEST");
    const signature = fromCloudFrontBase64(signed.searchParams.get("Signature") ?? "");
    const ok = createVerify("RSA-SHA1").update(cannedPolicy(url, 2082758400)).verify(publicKey, signature);
    expect(ok).toBe(true);
  });

  it("uses CloudFront's alphabet, never + = or /", () => {
    for (let i = 0; i < 20; i++) {
      const raw = signCloudFrontUrl(`${url}?v=${i}`, "KTEST", 2082758400, privateKey);
      const signature = raw.split("Signature=")[1].split("&")[0];
      expect(signature).not.toMatch(/[+=/]/);
    }
  });

  it("keeps an existing query string", () => {
    expect(signCloudFrontUrl(`${url}?a=1`, "K", 1, privateKey)).toContain("?a=1&Expires=1&");
  });
});

describe("deliveryUrl", () => {
  afterEach(() => vi.unstubAllEnvs());

  // Each case uses its own key: deliveryUrl memoises per process, so a reused key would skip signing.
  function expectSignedFor(out: string, cdnUrl: string) {
    expect(out.startsWith(`${cdnUrl}?Expires=${IMAGE_CDN_LINK_EXPIRES_EPOCH_S}&`)).toBe(true);
    expect(out.endsWith(`&Key-Pair-Id=${IMAGE_CDN_KEY_PAIR_ID}`)).toBe(true);
    const signature = fromCloudFrontBase64(new URL(out).searchParams.get("Signature") ?? "");
    const policy = cannedPolicy(cdnUrl, IMAGE_CDN_LINK_EXPIRES_EPOCH_S);
    expect(createVerify("RSA-SHA1").update(policy).verify(publicKey, signature)).toBe(true);
  }

  it("rewrites our bucket's links to a CDN link signed for that exact CDN URL", () => {
    vi.stubEnv(IMAGE_CDN_PRIVATE_KEY_ENV, privateKey);
    const key = "cracku_pyq/p/Import%20tariff%20chart.png";
    expectSignedFor(deliveryUrl(`${S3_IMAGE_ORIGIN}${key}`), `${IMAGE_CDN_ORIGIN}${key}`);
  });

  it("signs a raw space the way the browser will request it", () => {
    vi.stubEnv(IMAGE_CDN_PRIVATE_KEY_ENV, privateKey);
    const out = deliveryUrl(`${S3_IMAGE_ORIGIN}cracku_pyq/p/Screenshot 3.11 PM.png`);
    expectSignedFor(out, `${IMAGE_CDN_ORIGIN}cracku_pyq/p/Screenshot%203.11%20PM.png`);
  });

  it("treats a missing list as no images", () => {
    expect(deliveryUrls(undefined)).toEqual([]);
  });

  it("accepts a PEM stored with literal \\n", () => {
    vi.stubEnv(IMAGE_CDN_PRIVATE_KEY_ENV, privateKey.replace(/\n/g, "\\n"));
    expect(() => deliveryUrl(`${S3_IMAGE_ORIGIN}cracku_pyq/p/escaped.png`)).not.toThrow();
  });

  it("leaves other hosts untouched and needs no key for them", () => {
    vi.stubEnv(IMAGE_CDN_PRIVATE_KEY_ENV, "");
    expect(deliveryUrls(["https://cracku.in/x.png", "https://www.indiabix.com/y.gif"])).toEqual([
      "https://cracku.in/x.png",
      "https://www.indiabix.com/y.gif",
    ]);
  });

  it("fails loudly when the key is missing", () => {
    vi.stubEnv(IMAGE_CDN_PRIVATE_KEY_ENV, "");
    expect(() => deliveryUrl(`${S3_IMAGE_ORIGIN}cracku_pyq/p/never-signed.png`)).toThrow(IMAGE_CDN_PRIVATE_KEY_ENV);
  });
});
