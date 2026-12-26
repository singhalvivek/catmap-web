// verifyIdToken.test — Firebase ID-token checks against a locally generated key and a stubbed Google key endpoint
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const PROJECT = "test-project";
const KID = "key-1";

const PUBLIC_ENV = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
];

type Verify = typeof import("../lib/verifyIdToken");
let mod: Verify;
let privateKey: CryptoKey;
let publicJwk: JsonWebKey;
let fetchMock: ReturnType<typeof vi.fn>;

const b64url = (v: object | Uint8Array) =>
  Buffer.from(v instanceof Uint8Array ? v : JSON.stringify(v)).toString("base64url");

async function sign(claims: object, header: object = { alg: "RS256", kid: KID }): Promise<string> {
  const input = `${b64url(header)}.${b64url(claims)}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(input));
  return `${input}.${b64url(new Uint8Array(sig))}`;
}

function claims(overrides: object = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: PROJECT,
    iss: `https://securetoken.google.com/${PROJECT}`,
    sub: "uid-123",
    iat: now - 10,
    exp: now + 3600,
    auth_time: now - 20,
    email: "Asha@Example.com",
    email_verified: true,
    name: "Asha Rao",
    ...overrides,
  };
}

beforeAll(async () => {
  for (const name of PUBLIC_ENV) vi.stubEnv(name, "x");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", PROJECT);
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  privateKey = pair.privateKey;
  publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
});

beforeEach(async () => {
  vi.resetModules();
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ keys: [{ ...publicJwk, kid: KID, alg: "RS256", use: "sig" }] }), {
      headers: { "cache-control": "public, max-age=3600" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  mod = await import("../lib/verifyIdToken");
});

describe("verifyIdToken", () => {
  it("accepts a valid token and lowercases the email", async () => {
    await expect(mod.verifyIdToken(await sign(claims()))).resolves.toEqual({
      uid: "uid-123",
      email: "asha@example.com",
      name: "Asha Rao",
    });
  });

  it("caches Google's keys", async () => {
    await mod.verifyIdToken(await sign(claims()));
    await mod.verifyIdToken(await sign(claims()));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["another project", { aud: "other" }],
    ["another issuer", { iss: "https://securetoken.google.com/other" }],
    ["expired", { exp: Math.floor(Date.now() / 1000) - 3600 }],
    ["issued in the future", { iat: Math.floor(Date.now() / 1000) + 3600 }],
    ["no subject", { sub: "" }],
    ["an over-long subject", { sub: "x".repeat(129) }],
    ["no auth_time", { auth_time: undefined }],
    ["an unverified email", { email_verified: false }],
    ["no email", { email: undefined }],
  ])("rejects a token with %s", async (_label, overrides) => {
    await expect(mod.verifyIdToken(await sign(claims(overrides)))).rejects.toBeInstanceOf(
      mod.InvalidTokenError,
    );
  });

  it("rejects a tampered payload", async () => {
    const [h, , s] = (await sign(claims())).split(".");
    const forged = `${h}.${b64url(claims({ sub: "someone-else" }))}.${s}`;
    await expect(mod.verifyIdToken(forged)).rejects.toBeInstanceOf(mod.InvalidTokenError);
  });

  it.each([
    ["alg none", `${b64url({ alg: "none", kid: KID })}.${b64url(claims())}.`],
    ["a null header", `${Buffer.from("null").toString("base64url")}.x.y`],
    ["two parts", "a.b"],
    ["non-JSON", "!!!.@@@.###"],
  ])("rejects %s as an invalid token, not a crash", async (_label, token) => {
    await expect(mod.verifyIdToken(token)).rejects.toBeInstanceOf(mod.InvalidTokenError);
  });

  it("refetches keys for an unknown kid at most once a minute", async () => {
    await mod.verifyIdToken(await sign(claims()));
    const unknown = await sign(claims(), { alg: "RS256", kid: "unknown" });
    await expect(mod.verifyIdToken(unknown)).rejects.toBeInstanceOf(mod.InvalidTokenError);
    await expect(mod.verifyIdToken(unknown)).rejects.toBeInstanceOf(mod.InvalidTokenError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe("after a failed key fetch", () => {
    const down = async () => new Response("down", { status: 503 });
    afterEach(() => vi.useRealTimers());

    it("does not ask Google again inside the back-off, and fails as unavailable", async () => {
      fetchMock.mockImplementation(down);
      const jwt = await sign(claims());
      await expect(mod.verifyIdToken(jwt)).rejects.toBeInstanceOf(mod.KeysUnavailableError);
      await expect(mod.verifyIdToken(jwt)).rejects.toBeInstanceOf(mod.KeysUnavailableError);
      await expect(mod.verifyIdToken(await sign(claims(), { alg: "RS256", kid: "other" }))).rejects.toBeInstanceOf(
        mod.KeysUnavailableError,
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("fetches again once the back-off has passed, and then caches as usual", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      fetchMock.mockImplementationOnce(down);
      const jwt = await sign(claims());
      await expect(mod.verifyIdToken(jwt)).rejects.toBeInstanceOf(mod.KeysUnavailableError);
      vi.advanceTimersByTime(29_000);
      await expect(mod.verifyIdToken(jwt)).rejects.toBeInstanceOf(mod.KeysUnavailableError);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(2_000);
      await expect(mod.verifyIdToken(await sign(claims()))).resolves.toMatchObject({ uid: "uid-123" });
      await mod.verifyIdToken(await sign(claims()));
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("keeps verifying with an expired key it already holds, without fetching", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      fetchMock.mockImplementationOnce(async () =>
        new Response(JSON.stringify({ keys: [{ ...publicJwk, kid: KID, alg: "RS256", use: "sig" }] }), {
          headers: { "cache-control": "public, max-age=60" },
        }),
      );
      await mod.verifyIdToken(await sign(claims()));
      vi.advanceTimersByTime(61_000);
      fetchMock.mockImplementation(down);
      await expect(mod.verifyIdToken(await sign(claims()))).resolves.toMatchObject({ uid: "uid-123" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      await expect(mod.verifyIdToken(await sign(claims()))).resolves.toMatchObject({ uid: "uid-123" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("still reports a bad token as invalid, not unavailable", async () => {
      fetchMock.mockImplementation(down);
      await expect(mod.verifyIdToken(await sign(claims()))).rejects.toBeInstanceOf(mod.KeysUnavailableError);
      await expect(mod.verifyIdToken("not.a.jwt")).rejects.toBeInstanceOf(mod.InvalidTokenError);
    });
  });

  it("reports an unreachable key endpoint as unavailable, not as a bad token", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("down", { status: 503 }));
    await expect(mod.verifyIdToken(await sign(claims()))).rejects.toBeInstanceOf(
      mod.KeysUnavailableError,
    );
  });
});

describe("verifyIdToken with the local Auth emulator", () => {
  const EMULATOR_HOST = "127.0.0.1:9099";
  const unsigned = (overrides: object = {}) => `${b64url({ alg: "none", typ: "JWT" })}.${b64url(claims(overrides))}.`;

  afterEach(() => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("NODE_ENV", "test");
  });

  it("accepts an unsigned emulator token in a local run, without asking Google for keys", async () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", EMULATOR_HOST);
    await expect(mod.verifyIdToken(unsigned())).resolves.toMatchObject({ uid: "uid-123" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("still checks the claims of an emulator token", async () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", EMULATOR_HOST);
    await expect(mod.verifyIdToken(unsigned({ aud: "other" }))).rejects.toBeInstanceOf(mod.InvalidTokenError);
    await expect(mod.verifyIdToken(unsigned({ email_verified: false }))).rejects.toBeInstanceOf(mod.InvalidTokenError);
  });

  it.each([
    ["a production build", "NODE_ENV", "production"],
    ["a Vercel deployment", "VERCEL", "1"],
  ])("rejects an unsigned token in %s, even with the emulator variable set", async (_label, name, value) => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", EMULATOR_HOST);
    vi.stubEnv(name, value);
    await expect(mod.verifyIdToken(unsigned())).rejects.toBeInstanceOf(mod.InvalidTokenError);
  });
});
