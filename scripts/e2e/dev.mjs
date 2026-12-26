// dev.mjs — starts the Firebase Auth emulator and a second Next dev server wired to it, for local e2e runs
//
// Usage:  npm run dev:e2e          (leaves `npm run dev` on :3000 alone)
//
// The site on http://localhost:3100 signs in through the emulator: no Google account, no
// password. Students made there are fake, and land in the database named in .env.local:
// `npm run e2e:plan` (or POST /api/dev/e2e-reset) deletes them again. Resend is skipped, and
// unsigned emulator tokens are refused by any production build or Vercel deployment
// (src/config/authEmulator.ts).
import { spawn, spawnSync } from "node:child_process";
import { createConnection } from "node:net";
import nextEnv from "@next/env";
import { E2E_PORT, EMULATOR_HOST, EMULATOR_PORT } from "./config.mjs";

/** Pinned, so every run uses the emulator this harness was checked against. */
const FIREBASE_TOOLS = "firebase-tools@16.0.1";
const WAIT_STEP_MS = 500;
/** The first run downloads firebase-tools (about two minutes); later runs start in seconds. */
const EMULATOR_START_TIMEOUT_MS = 300_000;

nextEnv.loadEnvConfig(process.cwd(), true);
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
if (!projectId || !/^[a-z0-9-]+$/.test(projectId)) {
  throw new Error("NEXT_PUBLIC_FIREBASE_PROJECT_ID (from .env.local) is missing or not a Firebase project id");
}

const children = [];

/** One command line, all of it ours: npx is a .cmd file on Windows, so it needs the shell. */
function run(commandLine, env = {}) {
  const child = spawn(commandLine, { stdio: "inherit", shell: true, env: { ...process.env, ...env } });
  children.push(child);
  child.on("exit", (code) => {
    console.log(`[e2e] "${commandLine}" exited (${code}); stopping`);
    stopAll(code ?? 1);
  });
  return child;
}

// Killing the shell alone would leave the emulator and Next running under it on Windows.
function killTree(child) {
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  else child.kill();
}

function stopAll(code) {
  for (const child of children) if (child.exitCode === null) killTree(child);
  process.exit(code);
}

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = createConnection({ host: EMULATOR_HOST, port }, () => {
      socket.end();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
  });
}

async function waitForPort(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await portOpen(port)) return;
    await new Promise((r) => setTimeout(r, WAIT_STEP_MS));
  }
  throw new Error(`Nothing listening on ${EMULATOR_HOST}:${port} after ${timeoutMs / 1000}s`);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

run(`npx --yes ${FIREBASE_TOOLS} emulators:start --only auth --project ${projectId}`);
try {
  await waitForPort(EMULATOR_PORT, EMULATOR_START_TIMEOUT_MS);
} catch (err) {
  console.error(`[e2e] ${err.message}`);
  stopAll(1);
}
console.log(`[e2e] Auth emulator up on ${EMULATOR_HOST}:${EMULATOR_PORT}; starting the site on :${E2E_PORT}`);

const emulator = `${EMULATOR_HOST}:${EMULATOR_PORT}`;
// Loopback only: this server trusts unsigned emulator tokens and talks to the real database, so nothing else on the
// network may reach it.
run(`npx next dev -H ${EMULATOR_HOST} -p ${E2E_PORT}`, {
  FIREBASE_AUTH_EMULATOR_HOST: emulator,
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: emulator,
});
