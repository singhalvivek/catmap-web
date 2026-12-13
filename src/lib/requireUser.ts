// requireUser — resolves the signed-in user from a request's bearer token, or the error response to return
import { NextRequest, NextResponse } from "next/server";
import {
  InvalidTokenError,
  KeysUnavailableError,
  verifyIdToken,
  type VerifiedUser,
} from "@/lib/verifyIdToken";
import { BEARER_PREFIX } from "@/constants/auth";

const signInRequired = () => NextResponse.json({ error: "Sign in required" }, { status: 401 });

/**
 * Never throws, so a route can call it before its own try. A bad token is the caller's
 * problem (401); being unable to check a token is ours (503), and must not read as
 * "you're signed out".
 */
export async function requireUser(
  request: NextRequest,
): Promise<{ user: VerifiedUser } | { response: NextResponse }> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith(BEARER_PREFIX)) return { response: signInRequired() };
  try {
    return { user: await verifyIdToken(header.slice(BEARER_PREFIX.length)) };
  } catch (err) {
    if (err instanceof InvalidTokenError) return { response: signInRequired() };
    console.error("[requireUser]", err);
    const status = err instanceof KeysUnavailableError ? 503 : 500;
    return { response: NextResponse.json({ error: "Could not check sign-in" }, { status }) };
  }
}
