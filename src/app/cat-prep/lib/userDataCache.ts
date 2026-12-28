// userDataCache — the last data each signed-in section loaded, per user, so a return visit shows it before Firebase answers (P013)
import { USER_CACHE_PREFIX, USER_CACHE_VERSION, type UserCacheName } from "@/constants/userCache";

/** Versioned, so an entry written before a shape changed is ignored rather than misread. */
type Envelope = { v: number; data: unknown };

function cacheKey(name: UserCacheName, uid: string, key?: string): string {
  return `${USER_CACHE_PREFIX}${name}_${uid}${key ? `_${key}` : ""}`;
}

export function readUserCache<T>(
  name: UserCacheName,
  uid: string,
  isValid: (value: unknown) => value is T,
  key?: string
): T | null {
  try {
    const raw = localStorage.getItem(cacheKey(name, uid, key));
    if (!raw) return null;
    const envelope: unknown = JSON.parse(raw);
    if (typeof envelope !== "object" || envelope === null) return null;
    const { v, data } = envelope as Partial<Envelope>;
    return v === USER_CACHE_VERSION && isValid(data) ? data : null;
  } catch {
    return null;
  }
}

export function writeUserCache(name: UserCacheName, uid: string, data: unknown, key?: string): void {
  try {
    const envelope: Envelope = { v: USER_CACHE_VERSION, data };
    localStorage.setItem(cacheKey(name, uid, key), JSON.stringify(envelope));
  } catch {
    // storage full or unavailable: the next visit waits for fresh data, as it did before
  }
}

function removeKeys(matches: (key: string) => boolean): void {
  try {
    Object.keys(localStorage)
      .filter(matches)
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // storage unavailable: nothing was cached
  }
}

/** Drops one section's entries for a user (every key of it), after a change that makes them stale. */
export function forgetUserCache(name: UserCacheName, uid: string): void {
  const base = cacheKey(name, uid);
  removeKeys((k) => k === base || k.startsWith(`${base}_`));
}

/** Drops every user's cached data; run on sign-out, so the next person on the browser sees none of it. */
export function clearUserCaches(): void {
  removeKeys((k) => k.startsWith(USER_CACHE_PREFIX));
}
