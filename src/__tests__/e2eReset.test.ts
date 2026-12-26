// e2eReset.test — the local e2e reset route exists only in emulator mode, and never in a production build or on Vercel
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("@/lib/mongodb", () => ({ getDb }));

const PUBLIC_ENV = [
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
];

beforeAll(() => {
  for (const name of PUBLIC_ENV) vi.stubEnv(name, "x");
});

afterEach(() => {
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("NODE_ENV", "test");
  getDb.mockClear();
});

describe("POST /api/dev/e2e-reset", () => {
  it.each([
    ["without the emulator", {}],
    ["in a production build", { FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", NODE_ENV: "production" }],
    ["on Vercel", { FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", VERCEL: "1" }],
    ["with an emulator on another machine", { FIREBASE_AUTH_EMULATOR_HOST: "10.0.0.5:9099" }],
  ])("is a 404 %s and never opens the database", async (_label, env: Record<string, string>) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const { POST } = await import("@/app/api/dev/e2e-reset/route");
    const request = new NextRequest("http://127.0.0.1:3100/api/dev/e2e-reset", { method: "POST", headers: { "x-e2e-reset": "1" } });
    expect((await POST(request)).status).toBe(404);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("refuses a call without the e2e header, before touching the database", async () => {
    vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "127.0.0.1:9099");
    const { POST } = await import("@/app/api/dev/e2e-reset/route");
    expect((await POST(new NextRequest("http://127.0.0.1:3100/api/dev/e2e-reset", { method: "POST" }))).status).toBe(400);
    expect(getDb).not.toHaveBeenCalled();
  });
});
