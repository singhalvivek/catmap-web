// dailyChallengeCardStatus — which state the Daily Dose card shows, from today's set, who is signed in and this device's result (P013)
import type { AuthSession } from "./authSession";

export type CardStatus = "pending" | "absent" | "login" | "cta" | "done";

/**
 * `hasSet` is undefined while today's set loads. Who is signed in matters only once the set is
 * known, and a signed-in reader with no result on this device sees "take it" at once; if the
 * server then has one from another device, the card switches to done.
 */
export function cardStatusFor(
  hasSet: boolean | undefined,
  authStatus: AuthSession["status"],
  hasResult: boolean
): CardStatus {
  if (hasSet === undefined || authStatus === "unknown") return "pending";
  if (!hasSet) return "absent";
  if (authStatus === "signed_out") return "login";
  return hasResult ? "done" : "cta";
}
