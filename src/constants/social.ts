// social — StudyNaksha's own social accounts, shared by the footer, the roadmap's Telegram button and the Organization sameAs

export const TELEGRAM_URL = "https://t.me/studynaksha";

export type SocialNetwork = "instagram" | "youtube" | "x" | "facebook" | "telegram";

type SocialProfile = { network: SocialNetwork; label: string; url: string };

export const SOCIAL_PROFILES: readonly SocialProfile[] = [
  { network: "instagram", label: "Instagram", url: "https://www.instagram.com/studynaksha_/" },
  { network: "youtube", label: "YouTube", url: "https://www.youtube.com/@studynaksha_in" },
  { network: "x", label: "X", url: "https://x.com/studynaksha" },
  { network: "facebook", label: "Facebook", url: "https://www.facebook.com/profile.php?id=61598270185542" },
  { network: "telegram", label: "Telegram", url: TELEGRAM_URL },
];
