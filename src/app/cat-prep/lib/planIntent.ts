// planIntent — remembers, for this tab, that the student asked for their plan before signing in, so sign-in (popup or a phone's redirect) and the profile steps end on the plan
const KEY = "sn_plan_intent";

/** Fired when the plan's goal changes outside the plan page (the profile window), so an open plan reloads. */
export const PLAN_CHANGED_EVENT = "sn:plan-changed";

export function setPlanIntent(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // storage unavailable — the student opens the plan from the menu instead
  }
}

export function hasPlanIntent(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Reads and forgets the intent. */
export function takePlanIntent(): boolean {
  const had = hasPlanIntent();
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing stored either
  }
  return had;
}
