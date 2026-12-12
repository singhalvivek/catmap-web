// useProfileSetupPrompt — decides whether a signed-in user should see the one-time profile prompt, and retries a failed email-list sync
"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { fetchMyProfile, saveMyProfile } from "./meApi";
import { PROFILE_ACTION } from "@/constants/userProfile";

const CHECKED_KEY_PREFIX = "sn_profile_checked_";

/**
 * Every page mounts the Header, so without the session flag every navigation would cost a
 * token refresh and an API call just to learn, again, that the profile exists. The same
 * once-a-session check is where a save that didn't reach Resend's contact list gets another try.
 */
export function useProfileSetupPrompt(user: User | null) {
  const [promptFor, setPromptFor] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const key = `${CHECKED_KEY_PREFIX}${user.uid}`;
    if (sessionStorage.getItem(key)) return;

    let cancelled = false;
    fetchMyProfile(user)
      .then((profile) => {
        if (cancelled) return;
        if (!profile.exists) {
          setPromptFor(user.uid);
          return;
        }
        sessionStorage.setItem(key, "1");
        if (profile.emailListSyncPending) {
          saveMyProfile(user, { action: PROFILE_ACTION.retrySync }).catch(() => undefined);
        }
      })
      .catch((err) => console.error("[useProfileSetupPrompt]", err));
    return () => {
      cancelled = true;
    };
  }, [user]);

  function dismissPrompt() {
    if (promptFor) sessionStorage.setItem(`${CHECKED_KEY_PREFIX}${promptFor}`, "1");
    setPromptFor(null);
  }

  return { showPrompt: user !== null && promptFor === user.uid, dismissPrompt };
}
