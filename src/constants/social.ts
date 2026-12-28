// social — StudyNaksha's own social accounts, shared by the footer, the roadmap's Telegram button and the Organization sameAs

export const TELEGRAM_URL = "https://t.me/studynaksha";

type SocialProfile = { label: string; url: string };

export const SOCIAL_PROFILES: readonly SocialProfile[] = [
  { label: "Instagram", url: "https://www.instagram.com/studynaksha_/" },
  { label: "YouTube", url: "https://www.youtube.com/@studynaksha_in" },
  { label: "X", url: "https://x.com/studynaksha" },
  { label: "Facebook", url: "https://www.facebook.com/profile.php?id=61598270185542" },
  { label: "Telegram", url: TELEGRAM_URL },
];
