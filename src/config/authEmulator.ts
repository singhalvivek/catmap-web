// authEmulator — whether this process uses the local Firebase Auth emulator: local e2e runs only, never a production build or Vercel
const PRODUCTION = "production";
/** The emulator must run on this machine: a host elsewhere would mean trusting tokens from another computer. */
const LOOPBACK_HOST = /^(127\.0\.0\.1|localhost|\[::1\]):\d+$/;

/**
 * Browser side. Next inlines both values at build time, so a production bundle drops the
 * emulator branch entirely, whatever the environment holds.
 */
export function clientAuthEmulatorHost(): string | null {
  if (process.env.NODE_ENV === PRODUCTION) return null;
  return process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || null;
}

/**
 * Server side. Emulator tokens are unsigned, so trusting them anywhere real would let anyone
 * sign in as anyone: a production build and any Vercel deployment refuse, even if the
 * variable is set there by mistake.
 */
export function serverAuthEmulatorHost(): string | null {
  if (process.env.NODE_ENV === PRODUCTION || process.env.VERCEL) return null;
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  return host && LOOPBACK_HOST.test(host) ? host : null;
}
