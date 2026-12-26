// session.mjs — Playwright helpers for local e2e runs: a browser on the e2e site, fake students signed in through the Auth emulator, screenshots and the reset
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { E2E_BASE_URL, E2E_OUT_DIR, TEST_EMAIL_DOMAIN } from "./config.mjs";

/** The installed Chrome, so no Playwright browser download is needed. It starts with an empty profile. */
const BROWSER_CHANNEL = "chrome";
const PAGE_LOAD_TIMEOUT_MS = 120_000;
const UI_TIMEOUT_MS = 60_000;
// Analytics would count every e2e page view as a real visit.
const BLOCKED_HOSTS = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/;

export const DEVICES = {
  desktop: { viewport: { width: 1366, height: 900 } },
  phone: devices["Pixel 7"],
};

export function launchBrowser() {
  return chromium.launch({ channel: BROWSER_CHANNEL });
}

/** A fresh, signed-out browser context (its own storage) on the e2e site. */
export async function openPage(browser, device = "desktop") {
  const context = await browser.newContext({ ...DEVICES[device], baseURL: E2E_BASE_URL });
  context.setDefaultTimeout(UI_TIMEOUT_MS);
  await context.route(BLOCKED_HOSTS, (route) => route.abort());
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`[page error] ${err.message}`));
  return page;
}

export function goto(page, path) {
  return page.goto(path, { waitUntil: "load", timeout: PAGE_LOAD_TIMEOUT_MS });
}

let counter = 0;
/** A made-up student. The .test address marks them for the reset, whatever happens to the emulator. */
export function fakeStudent(label = "student") {
  counter += 1;
  const slug = `${label}-${Date.now().toString(36)}-${counter}`;
  return { name: `Test ${label}`, email: `${slug}@${TEST_EMAIL_DOMAIN}` };
}

/**
 * Clicks a Google sign-in control, then fills the emulator's own sign-in window (it stands in
 * for Google's) with a new account for this student.
 */
export async function signInThroughEmulator(page, trigger, student) {
  const [popup] = await Promise.all([page.waitForEvent("popup"), trigger.click()]);
  await popup.waitForLoadState("load");
  await popup.getByRole("button", { name: "Add new account" }).click();
  await popup.locator("#email-input").fill(student.email);
  await popup.locator("#display-name-input").fill(student.name);
  await Promise.all([
    popup.waitForEvent("close", { timeout: UI_TIMEOUT_MS }),
    popup.getByRole("button", { name: /sign in with google/i }).click(),
  ]);
}

/** Deletes every fake student from the database and the emulator. Call before and after a run. */
export async function resetStudents() {
  // The header keeps other web pages from triggering a reset (see the route).
  const res = await fetch(`${E2E_BASE_URL}/api/dev/e2e-reset`, { method: "POST", headers: { "x-e2e-reset": "1" } });
  if (!res.ok) throw new Error(`Reset failed (${res.status}). Is \`npm run dev:e2e\` running?`);
  return res.json();
}

export async function screenshot(page, name, { fullPage = true } = {}) {
  mkdirSync(E2E_OUT_DIR, { recursive: true });
  const path = join(E2E_OUT_DIR, `${name}.png`);
  await page.screenshot({ path, fullPage });
  console.log(`[shot] ${path}`);
  return path;
}
