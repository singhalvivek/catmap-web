// plan-flow.mjs — e2e smoke of a new student's way into the personal plan: sign in, both profile pages, the plan's first step; screenshots per device
//
// Usage:  npm run dev:e2e     (in one terminal)
//         npm run e2e:plan    (in another; screenshots land in .e2e/)
//
// Fake students only, deleted before and after the run.
import { fakeStudent, goto, launchBrowser, openPage, resetStudents, screenshot, signInThroughEmulator } from "./session.mjs";

const PLAN_PATH = "/cat-prep/plan";
const TARGET = "95";
const PHONE_NUMBER = "9876543210";

async function newStudentReachesPlan(browser, device) {
  const page = await openPage(browser, device);
  const student = fakeStudent(device);
  await goto(page, PLAN_PATH);
  await screenshot(page, `${device}-1-signed-out`);

  await signInThroughEmulator(page, page.getByRole("button", { name: "Sign in with Google" }).last(), student);

  const dialog = page.getByRole("dialog");
  await dialog.getByText("1 of 2").waitFor();
  // Each label wraps its <select>, so the accessible names run into the option text.
  await dialog.locator('select[id$="-targetExam"]').selectOption("CAT");
  await dialog.locator('select[id$="-targetYear"]').selectOption({ index: 1 });
  await dialog.locator('select[id$="-currentStatus"]').selectOption({ index: 1 });
  await dialog.getByLabel("WhatsApp number").fill(PHONE_NUMBER);
  await screenshot(page, `${device}-2-profile-details`, { fullPage: false });
  await dialog.getByRole("button", { name: "Next" }).click();

  await dialog.getByText("2 of 2").waitFor();
  await dialog.getByLabel("Target percentile").fill(TARGET);
  await screenshot(page, `${device}-3-profile-goal`, { fullPage: false });
  await dialog.getByRole("button", { name: "Save and see my plan" }).click();

  await page.waitForURL(`**${PLAN_PATH}**`);
  await dialog.waitFor({ state: "detached" });
  await page.getByText(TARGET, { exact: false }).first().waitFor();
  await screenshot(page, `${device}-4-plan-first-step`);
  await page.context().close();
}

console.log("[e2e] reset:", JSON.stringify(await resetStudents()));
const browser = await launchBrowser();
let failed = false;
try {
  for (const device of ["desktop", "phone"]) {
    await newStudentReachesPlan(browser, device);
    console.log(`[e2e] ${device}: new student reached the plan`);
  }
} catch (err) {
  failed = true;
  console.error("[e2e] FAILED:", err.message);
} finally {
  await browser.close();
  console.log("[e2e] reset:", JSON.stringify(await resetStudents()));
}
process.exitCode = failed ? 1 : 0;
