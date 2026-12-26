// bearerSecret — constant-time check of a machine caller's "Authorization: Bearer <secret>" header against a server secret
import { timingSafeEqual } from "node:crypto";
import { BEARER_PREFIX } from "@/constants/auth";

export function bearerMatches(header: string | null, secret: string): boolean {
  if (!header?.startsWith(BEARER_PREFIX)) return false;
  const given = Buffer.from(header.slice(BEARER_PREFIX.length));
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
