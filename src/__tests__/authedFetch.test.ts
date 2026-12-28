// authedFetch.test — the browser helper sends the signed-in user's ID token, and refuses to send anything when nobody is signed in
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const firebase = vi.hoisted(() => ({
  auth: {
    currentUser: null as { getIdToken: () => Promise<string> } | null,
    authStateReady: async () => {},
  },
}));
vi.mock("@/lib/firebase", () => firebase);

import { SignInRequiredError, authedFetch, bearerHeader } from "../app/cat-prep/lib/authedFetch";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  firebase.auth.currentUser = null;
});

describe("bearerHeader", () => {
  it("wraps the user's current ID token as a bearer credential", async () => {
    const user = { getIdToken: vi.fn().mockResolvedValue("tok") };
    expect(await bearerHeader(user as never)).toEqual({ Authorization: "Bearer tok" });
  });
});

describe("authedFetch", () => {
  it("sends the token and keeps the caller's other headers and options", async () => {
    firebase.auth.currentUser = { getIdToken: async () => "tok" };
    await authedFetch("/api/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(init.headers.get("Authorization")).toBe("Bearer tok");
    expect(init.headers.get("Content-Type")).toBe("application/json");
  });

  it("does not let a caller-supplied Authorization header win", async () => {
    firebase.auth.currentUser = { getIdToken: async () => "tok" };
    await authedFetch("/api/x", { headers: { Authorization: "Bearer someone-else" } });
    expect(fetchMock.mock.calls[0][1].headers.get("Authorization")).toBe("Bearer tok");
  });

  it("throws, and sends nothing, when nobody is signed in", async () => {
    await expect(authedFetch("/api/x")).rejects.toBeInstanceOf(SignInRequiredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
