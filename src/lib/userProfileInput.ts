// userProfileInput — validates and normalises the profile form; shared by the browser and the API
import {
  CURRENT_STATUSES,
  NAME_MAX_LENGTH,
  TARGET_EXAMS,
  targetYearOptions,
  type CurrentStatus,
  type TargetExam,
} from "@/constants/userProfile";
import type { ProfileInput } from "@/app/cat-prep/models/userProfile";

export type ProfileField = keyof ProfileInput;
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export type ParseResult =
  | { ok: true; value: ProfileInput }
  | { ok: false; errors: ProfileErrors };

const INDIA_COUNTRY_CODE = "+91";
const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * Accepts the ways people actually type an Indian mobile: spaces, dashes, brackets, a
 * leading 0, 91 or +91. Returns E.164 (+91XXXXXXXXXX), or null if it isn't a valid mobile.
 */
export function normalizeIndianMobile(raw: string): string | null {
  let digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return INDIAN_MOBILE.test(digits) ? `${INDIA_COUNTRY_CODE}${digits}` : null;
}

function isTargetExam(v: unknown): v is TargetExam {
  return typeof v === "string" && (TARGET_EXAMS as readonly string[]).includes(v);
}

function isCurrentStatus(v: unknown): v is CurrentStatus {
  return typeof v === "string" && CURRENT_STATUSES.some((s) => s.value === v);
}

/**
 * The single rulebook for the form. The browser runs it to show errors as the user types;
 * the API runs it again on the raw body, and that run is the one that counts.
 * `storedYear` is the year already on the profile, which stays valid after its sitting passes.
 */
export function parseProfileInput(
  raw: unknown,
  now: Date = new Date(),
  storedYear?: number,
): ParseResult {
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const errors: ProfileErrors = {};

  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2) errors.name = "Please enter your name.";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Keep it under ${NAME_MAX_LENGTH} characters.`;

  if (!isTargetExam(body.targetExam)) errors.targetExam = "Choose the exam you're aiming for.";

  const year = Number(body.targetYear);
  if (!targetYearOptions(now, storedYear).includes(year)) errors.targetYear = "Choose the year you'll sit it.";

  if (!isCurrentStatus(body.currentStatus)) errors.currentStatus = "Tell us where you are right now.";

  const whatsappRaw = typeof body.whatsapp === "string" ? body.whatsapp.trim() : "";
  const whatsapp = whatsappRaw ? normalizeIndianMobile(whatsappRaw) : null;
  if (!whatsappRaw) errors.whatsapp = "Enter your WhatsApp number.";
  else if (!whatsapp) errors.whatsapp = "Enter a 10-digit Indian mobile number.";

  const updatesConsent = body.updatesConsent === true;

  if (Object.keys(errors).length > 0 || !whatsapp) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      targetExam: body.targetExam as TargetExam,
      targetYear: year,
      currentStatus: body.currentStatus as CurrentStatus,
      whatsapp,
      updatesConsent,
    },
  };
}
