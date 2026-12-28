// authedFetch — fetch that carries the signed-in user's Firebase ID token, for the API routes that act on one user's data
import type { User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { BEARER_PREFIX } from "@/constants/auth";

/** Nobody is signed in, so there is no token to send. */
export class SignInRequiredError extends Error {}

/** `getIdToken()` returns the cached token and refreshes it once it has expired. */
export async function bearerHeader(user: User): Promise<{ Authorization: string }> {
  return { Authorization: `${BEARER_PREFIX}${await user.getIdToken()}` };
}

export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  // Pages act on the remembered user before Firebase has answered (P013); a request made in
  // that window waits for the answer rather than failing as signed out.
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw new SignInRequiredError("authedFetch needs a signed-in user");
  const headers = new Headers(init.headers);
  headers.set("Authorization", (await bearerHeader(user)).Authorization);
  return fetch(input, { ...init, headers });
}
