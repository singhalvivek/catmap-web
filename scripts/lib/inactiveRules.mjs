// inactiveRules — who counts as inactive for the re-engagement segment, and what to change in Resend to match
//
// Pure functions, so the rules can be tested without a database or Resend. scripts/email-inactive-segment.mjs
// gathers the data and applies the result.

const DAY_MS = 86_400_000;

export const segmentName = (days) => `Inactive ${days}+ days`;

/** The newest of the given times; null if there are none. */
export function latest(...dates) {
  const times = dates.filter(Boolean).map((d) => new Date(d).getTime()).filter((t) => !Number.isNaN(t));
  return times.length > 0 ? new Date(Math.max(...times)) : null;
}

/**
 * When the person was last active: a site visit, any study attempt, or, failing those, when
 * they set up their profile. Signing up and never coming back is inactivity too.
 */
export function lastActiveAt(profile, lastAttemptAt) {
  return latest(profile.lastSeenAt, lastAttemptAt, profile.completedAt, profile.createdAt);
}

/**
 * Opted-in people not active for `days` days. `lastAttemptByUid` maps uid to their newest
 * attempt time across the study collections. Emails are lowercased: they are the key Resend
 * matches on.
 */
export function pickInactive(profiles, lastAttemptByUid, now, days) {
  const cutoff = now.getTime() - days * DAY_MS;
  return profiles
    .filter((p) => p.consents?.email?.granted === true && p.email)
    .map((p) => ({ uid: p.uid, email: p.email.toLowerCase(), lastActive: lastActiveAt(p, lastAttemptByUid.get(p.uid)) }))
    .filter((p) => p.lastActive !== null && p.lastActive.getTime() < cutoff);
}

/** What to add to and remove from the segment so its members equal `wanted`. */
export function diffMembers(wantedEmails, currentEmails) {
  const wanted = new Set(wantedEmails.map((e) => e.toLowerCase()));
  const current = new Set(currentEmails.map((e) => e.toLowerCase()));
  return {
    add: [...wanted].filter((e) => !current.has(e)).sort(),
    remove: [...current].filter((e) => !wanted.has(e)).sort(),
  };
}

/** For logs: enough to recognise an address, not enough to read it out. */
export function maskEmail(email) {
  const [user, domain = ""] = email.split("@");
  return `${user.slice(0, 2)}…@${domain}`;
}
