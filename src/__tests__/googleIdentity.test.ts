// googleIdentity.test — GIS loads only on registered origins with a client ID; a refusal is a dismissal, a setup fault is a failure, and a request that throws still settles
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/config/env", () => ({
  ENV: { SITE_URL: "https://studynaksha.com" },
  GOOGLE_OAUTH_CLIENT_ID: "client-1",
}));

type TokenConfig = {
  callback: (response: { access_token?: string; error?: string }) => void;
  error_callback: (error: { type: string }) => void;
};
let config: TokenConfig;
const requestAccessToken = vi.fn();
const appended: { src: string; onload?: () => void }[] = [];

async function load(origin: string) {
  vi.resetModules();
  appended.length = 0;
  vi.stubGlobal("document", {
    createElement: () => ({}),
    head: { appendChild: (el: { src: string; onload?: () => void }) => appended.push(el) },
  });
  vi.stubGlobal("window", {
    location: { origin },
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (c: TokenConfig) => {
            config = c;
            return { requestAccessToken };
          },
        },
      },
    },
  });
  const gis = await import("../app/cat-prep/lib/googleIdentity");
  gis.preloadGoogleIdentity();
  appended[0]?.onload?.();
  return gis;
}

beforeEach(() => {
  requestAccessToken.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("preloadGoogleIdentity", () => {
  it("loads on the site and on local dev, once", async () => {
    const gis = await load("https://studynaksha.com");
    gis.preloadGoogleIdentity();
    expect(appended).toHaveLength(1);
    expect(gis.isGoogleIdentityReady()).toBe(true);
    expect((await load("http://localhost:3000")).isGoogleIdentityReady()).toBe(true);
  });

  it("stays off on origins the OAuth client doesn't list", async () => {
    for (const origin of ["https://staging.studynaksha.com", "https://catmap-web.vercel.app"]) {
      const gis = await load(origin);
      expect(appended).toHaveLength(0);
      expect(gis.isGoogleIdentityReady()).toBe(false);
    }
  });
});

describe("requestGoogleAccessToken", () => {
  it("resolves with the token", async () => {
    const gis = await load("https://studynaksha.com");
    const token = gis.requestGoogleAccessToken();
    config.callback({ access_token: "t1" });
    await expect(token).resolves.toBe("t1");
  });

  it("treats a closed window or a refusal as dismissed, and a setup fault as failed", async () => {
    const gis = await load("https://studynaksha.com");
    const closed = gis.requestGoogleAccessToken();
    config.error_callback({ type: "popup_closed" });
    await expect(closed).rejects.toMatchObject({ kind: "dismissed" });

    const denied = gis.requestGoogleAccessToken();
    config.callback({ error: "access_denied" });
    await expect(denied).rejects.toMatchObject({ kind: "dismissed" });

    const misconfigured = gis.requestGoogleAccessToken();
    config.callback({ error: "invalid_scope" });
    await expect(misconfigured).rejects.toMatchObject({ kind: "failed", detail: "invalid_scope" });

    const blocked = gis.requestGoogleAccessToken();
    config.error_callback({ type: "popup_failed_to_open" });
    await expect(blocked).rejects.toMatchObject({ kind: "popup_failed_to_open" });
  });

  it("settles when the request itself throws", async () => {
    const gis = await load("https://studynaksha.com");
    requestAccessToken.mockImplementation(() => {
      throw new Error("boom");
    });
    const error = await gis.requestGoogleAccessToken().catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: "failed", detail: "boom" });
  });
});
