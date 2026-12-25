// userProfile — types for the learner's profile details and their per-channel marketing consent
import type {
  ConsentChannel,
  ConsentSource,
  CurrentStatus,
  PROFILE_ACTION,
  TargetExam,
} from "@/constants/userProfile";

export type ConsentState = {
  granted: boolean;
  at: Date;
  text: string;
};

export type ConsentEntry = ConsentState & {
  channel: ConsentChannel;
  source: ConsentSource;
  /** For WhatsApp, the number the decision covers. */
  whatsapp?: string | null;
};

export type ProfileDetails = {
  name: string;
  targetExam: TargetExam;
  targetYear: number;
  currentStatus: CurrentStatus;
  /** E.164 Indian mobile. Required in the form; null only on a skipped profile's view. */
  whatsapp: string | null;
};

/** What the form submits: the details plus the one updates box, stored per channel. */
export type ProfileInput = Omit<ProfileDetails, "whatsapp"> & {
  whatsapp: string;
  updatesConsent: boolean;
};

export type UserProfileDoc = Partial<ProfileDetails> & {
  uid: string;
  email: string;
  /** The CAT percentile the student is aiming for; asked after the details, and the personal plan works towards it. */
  targetPercentile?: number;
  consents?: Partial<Record<ConsentChannel, ConsentState>>;
  consentLog?: ConsentEntry[];
  completedAt?: Date;
  skippedAt?: Date;
  /** Set on every save until Resend's contact list has been told. */
  emailListSyncPending?: boolean;
  /** Last time a signed-in visit checked the profile; read by scripts/email-inactive-segment.mjs. */
  lastSeenAt?: Date;
  /** A subscription change decided on the site and not yet sent to Resend; absent if none. */
  emailListPendingUnsubscribed?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** The consent state a form was showing when the user pressed Save. */
export type ConsentBasis = Pick<ProfileInput, "updatesConsent">;

/** What GET /api/me/profile returns to the browser. */
export type ProfileView = {
  exists: boolean;
  completed: boolean;
  details: Partial<ProfileDetails>;
  targetPercentile: number | null;
  updatesConsent: boolean;
  /** The last save has not reached Resend's contact list yet; the browser asks for a retry. */
  emailListSyncPending: boolean;
};

export type ProfileSaveRequest =
  | { action: typeof PROFILE_ACTION.save; profile: ProfileInput; consentBasis: ConsentBasis }
  | { action: typeof PROFILE_ACTION.skip }
  | { action: typeof PROFILE_ACTION.retrySync };
