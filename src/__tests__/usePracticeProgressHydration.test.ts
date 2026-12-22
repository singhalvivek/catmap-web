// usePracticeProgressHydration.test — the sign-in pull runs once per account per page load, never signed out, and retries after a failed read
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "firebase/auth";

const hydrate = vi.hoisted(() => vi.fn());
vi.mock("react", () => ({ useEffect: (effect: () => void) => effect() }));
vi.mock("../app/cat-prep/lib/practiceProgressStore", () => ({ hydrateLocalFromFirestore: hydrate }));
vi.mock("firebase/auth", () => ({ getAdditionalUserInfo: vi.fn(), signInWithPopup: vi.fn(), signOut: vi.fn().mockResolvedValue(undefined) }));
vi.mock("firebase/app", () => ({ FirebaseError: class extends Error {} }));
vi.mock("@/lib/firebase", () => ({ auth: {}, googleProvider: {} }));
vi.mock("@/app/components/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("../app/cat-prep/lib/googleIdentity", () => ({}));

type Hook = typeof import("../app/cat-prep/lib/usePracticeProgressHydration").usePracticeProgressHydration;
let usePracticeProgressHydration: Hook;
const user = (uid: string) => ({ uid }) as User;
const flush = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(async () => {
  hydrate.mockReset();
  hydrate.mockResolvedValue(0);
  // The record of pulled accounts is module state, so each test starts from a fresh module.
  vi.resetModules();
  ({ usePracticeProgressHydration } = await import("../app/cat-prep/lib/usePracticeProgressHydration"));
});

describe("usePracticeProgressHydration", () => {
  it("reads nothing while signed out", () => {
    usePracticeProgressHydration(null);
    expect(hydrate).not.toHaveBeenCalled();
  });

  it("pulls once per account, however many pages mount the header", async () => {
    usePracticeProgressHydration(user("u1"));
    await flush();
    usePracticeProgressHydration(user("u1"));
    usePracticeProgressHydration(user("u1"));
    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(hydrate).toHaveBeenCalledWith("u1");
  });

  it("pulls again for a different account on the same page load", async () => {
    usePracticeProgressHydration(user("u1"));
    usePracticeProgressHydration(user("u2"));
    expect(hydrate.mock.calls.map((c) => c[0])).toEqual(["u1", "u2"]);
  });

  it("pulls again for the same account after an explicit sign-out, since sign-in never reloads the page", async () => {
    const { signOutOfGoogle } = await import("../app/cat-prep/lib/googleSignIn");
    usePracticeProgressHydration(user("u1"));
    await flush();
    await signOutOfGoogle();
    usePracticeProgressHydration(user("u1"));
    expect(hydrate).toHaveBeenCalledTimes(2);
  });

  it("does not treat a signed-out render as a sign-out, which every page's header starts with", async () => {
    usePracticeProgressHydration(user("u1"));
    await flush();
    usePracticeProgressHydration(null);
    usePracticeProgressHydration(user("u1"));
    expect(hydrate).toHaveBeenCalledTimes(1);
  });

  it("retries after a failed read, but not after a successful one that found nothing new", async () => {
    hydrate.mockResolvedValueOnce(null);
    usePracticeProgressHydration(user("u1"));
    await flush();
    usePracticeProgressHydration(user("u1"));
    await flush();
    expect(hydrate).toHaveBeenCalledTimes(2);
    usePracticeProgressHydration(user("u1"));
    expect(hydrate).toHaveBeenCalledTimes(2);
  });
});
