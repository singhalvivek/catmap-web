// verifyIdToken — checks a Firebase ID token's signature and claims on the server, without firebase-admin (local Auth emulator tokens only in an e2e run)
import { ENV } from "@/config/env";
import { serverAuthEmulatorHost } from "@/config/authEmulator";

const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ISSUER_PREFIX = "https://securetoken.google.com/";
const EXPECTED_ALG = "RS256";
/** What the Auth emulator puts in its tokens' header: it signs nothing. */
const EMULATOR_ALG = "none";
/** Tolerated difference between our clock and Google's, in seconds. */
const CLOCK_SKEW_S = 60;
const FALLBACK_KEY_TTL_MS = 60 * 60 * 1000;
/** An unknown kid can't make us refetch more often than this; anyone can send one. */
const MIN_REFETCH_INTERVAL_MS = 60 * 1000;
/** Firebase uids are at most 128 characters. */
const MAX_UID_LENGTH = 128;
/** Every user route waits on this fetch, so a hung Google response must not hold them all. */
const JWKS_FETCH_TIMEOUT_MS = 5000;
/** After a failed key fetch, don't ask Google again for this long: every user route waits on it. */
const FAILED_FETCH_BACKOFF_MS = 30 * 1000;

export type VerifiedUser = {
  uid: string;
  email: string;
  name: string | null;
};

export class InvalidTokenError extends Error {}

/** Google's keys could not be fetched; the token may be fine, so this is not a 401. */
export class KeysUnavailableError extends Error {}

type Jwk = JsonWebKey & { kid: string };
type JwtHeader = { alg?: string; kid?: string };
type JwtClaims = {
  aud?: string;
  iss?: string;
  sub?: string;
  exp?: number;
  iat?: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
};

type KeyCache = { keys: Map<string, CryptoKey>; expiresAt: number; fetchedAt: number };
let keyCache: KeyCache | null = null;
let inFlight: Promise<KeyCache> | null = null;
let lastFailedFetchAt: number | null = null;

function maxAgeMs(cacheControl: string | null): number {
  const match = cacheControl?.match(/max-age=(\d+)/);
  return match ? Number(match[1]) * 1000 : FALLBACK_KEY_TTL_MS;
}

async function fetchKeys(): Promise<KeyCache> {
  const res = await fetch(JWKS_URL, { signal: AbortSignal.timeout(JWKS_FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  const imported = new Map<string, CryptoKey>();
  for (const jwk of keys) {
    imported.set(
      jwk.kid,
      await crypto.subtle.importKey(
        "jwk",
        jwk,
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      ),
    );
  }
  const now = Date.now();
  return { keys: imported, expiresAt: now + maxAgeMs(res.headers.get("cache-control")), fetchedAt: now };
}

/** One fetch at a time, however many requests are waiting on it. */
function refreshKeys(): Promise<KeyCache> {
  inFlight ??= fetchKeys()
    .then((fresh) => {
      lastFailedFetchAt = null;
      return (keyCache = fresh);
    })
    .catch((err: unknown) => {
      lastFailedFetchAt = Date.now();
      throw err;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Google rotates these keys every few hours and says for how long each response is good in
 * Cache-Control. A kid we haven't seen forces a refetch, so a rotation mid-cache still
 * works, but at most once a minute, so junk tokens can't turn into a stream of calls to
 * Google. If a refetch fails, keys we already hold keep working: a key Google has just
 * rotated out still verifies the tokens it signed. A failed fetch is also remembered for
 * FAILED_FETCH_BACKOFF_MS, so an outage is not a stream of calls to Google (the one-minute
 * rule above is what limits junk key ids while Google is up); with no key held, requests
 * fail fast as "unavailable" until it passes.
 */
async function signingKey(kid: string): Promise<CryptoKey> {
  const now = Date.now();
  const cached = keyCache?.keys.get(kid);
  const fresh = keyCache !== null && now < keyCache.expiresAt;
  if (cached && fresh) return cached;
  if (!cached && keyCache && fresh && now - keyCache.fetchedAt < MIN_REFETCH_INTERVAL_MS) {
    throw new InvalidTokenError("Unknown signing key");
  }
  // A negative gap means the clock stepped back since the failure; treat that as over.
  const sinceFailure = lastFailedFetchAt === null ? Infinity : now - lastFailedFetchAt;
  if (sinceFailure >= 0 && sinceFailure < FAILED_FETCH_BACKOFF_MS) {
    if (cached) return cached;
    throw new KeysUnavailableError("Google's signing keys could not be fetched recently");
  }

  try {
    const key = (await refreshKeys()).keys.get(kid);
    if (!key) throw new InvalidTokenError("Unknown signing key");
    return key;
  } catch (err) {
    if (err instanceof InvalidTokenError) throw err;
    if (cached) return cached;
    throw new KeysUnavailableError(String(err));
  }
}

function decodePart<T extends object>(part: string): Partial<T> {
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    throw new InvalidTokenError("Malformed token");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InvalidTokenError("Malformed token");
  }
  return value as Partial<T>;
}

export async function verifyIdToken(token: string): Promise<VerifiedUser> {
  const parts = token.split(".");
  if (parts.length !== 3) throw new InvalidTokenError("Malformed token");
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodePart<JwtHeader>(headerPart);
  // An unsigned emulator token is let through only where serverAuthEmulatorHost allows it,
  // and still has to pass every claim check below.
  const emulatorToken = header.alg === EMULATOR_ALG && serverAuthEmulatorHost() !== null;
  if (!emulatorToken) {
    if (header.alg !== EXPECTED_ALG || !header.kid) throw new InvalidTokenError("Bad header");
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      await signingKey(header.kid),
      Buffer.from(signaturePart, "base64url"),
      new TextEncoder().encode(`${headerPart}.${payloadPart}`),
    );
    if (!valid) throw new InvalidTokenError("Bad signature");
  }

  const claims = decodePart<JwtClaims>(payloadPart);
  const now = Math.floor(Date.now() / 1000);
  const projectId = ENV.FIREBASE_PROJECT_ID;
  if (claims.aud !== projectId) throw new InvalidTokenError("Wrong audience");
  if (claims.iss !== `${ISSUER_PREFIX}${projectId}`) throw new InvalidTokenError("Wrong issuer");
  if (typeof claims.sub !== "string" || !claims.sub || claims.sub.length > MAX_UID_LENGTH) {
    throw new InvalidTokenError("Bad subject");
  }
  if (typeof claims.exp !== "number" || claims.exp + CLOCK_SKEW_S < now) {
    throw new InvalidTokenError("Expired");
  }
  if (typeof claims.iat !== "number" || claims.iat - CLOCK_SKEW_S > now) {
    throw new InvalidTokenError("Issued in the future");
  }
  if (typeof claims.auth_time !== "number" || claims.auth_time - CLOCK_SKEW_S > now) {
    throw new InvalidTokenError("Bad auth time");
  }
  if (typeof claims.email !== "string" || !claims.email || claims.email_verified !== true) {
    throw new InvalidTokenError("No verified email");
  }

  return { uid: claims.sub, email: claims.email.toLowerCase(), name: typeof claims.name === "string" ? claims.name : null };
}
