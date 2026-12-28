// shortLinks — the tagged short links (/ig, /yt, /x, /fb, /tg, /wa, /li, /q) used in bios, posts and answers, as Next redirects
import { HOME_PATH, HOW_TO_PREPARE_PATH, LEARN_INDEX, PYQ_INDEX, PYQ_TOPIC_PRACTICE } from "./routes";

/** Every short link is tagged with this campaign, so they can be told apart from full UTM URLs in ads and stories. */
export const SHORT_LINK_CAMPAIGN = "shortlink";

type Channel = { source: string; medium: string; landing: string };

// Bio and channel links land on the past papers, the strongest reason to visit; a person
// sent a link directly (WhatsApp, LinkedIn) lands on the home page, which explains the site.
export const SHORT_LINK_CHANNELS: Record<string, Channel> = {
  ig: { source: "instagram", medium: "bio", landing: PYQ_INDEX },
  yt: { source: "youtube", medium: "bio", landing: PYQ_INDEX },
  x: { source: "x", medium: "bio", landing: PYQ_INDEX },
  fb: { source: "facebook", medium: "bio", landing: PYQ_INDEX },
  tg: { source: "telegram", medium: "social", landing: PYQ_INDEX },
  wa: { source: "whatsapp", medium: "dm", landing: HOME_PATH },
  li: { source: "linkedin", medium: "social", landing: HOME_PATH },
  q: { source: "quora", medium: "answer", landing: LEARN_INDEX },
};

/** `/<channel>/<key>` opens a named page instead of the channel's default, e.g. /q/pyq. */
export const SHORT_LINK_KEYS: Record<string, string> = {
  roadmap: LEARN_INDEX,
  pyq: PYQ_INDEX,
  topic: PYQ_TOPIC_PRACTICE,
  prep: HOW_TO_PREPARE_PATH,
};

export type ShortLinkRedirect = { source: string; destination: string; permanent: false };

function tagged(channel: Channel, landing: string, content?: string): string {
  const params = [
    `utm_source=${channel.source}`,
    `utm_medium=${channel.medium}`,
    `utm_campaign=${SHORT_LINK_CAMPAIGN}`,
    ...(content ? [`utm_content=${content}`] : []),
  ];
  return `${landing}?${params.join("&")}`;
}

/**
 * Temporary (307) redirects, so a destination can change later without browsers caching the
 * old one for good. Named keys come before the catch-all segment, which keeps the channel's
 * landing page and records the segment as utm_content (e.g. /ig/percentile for one reel).
 */
export function shortLinkRedirects(): ShortLinkRedirect[] {
  return Object.entries(SHORT_LINK_CHANNELS).flatMap(([slug, channel]) => [
    { source: `/${slug}`, destination: tagged(channel, channel.landing), permanent: false },
    ...Object.entries(SHORT_LINK_KEYS).map(([key, landing]) => ({
      source: `/${slug}/${key}`,
      destination: tagged(channel, landing, key),
      permanent: false as const,
    })),
    {
      source: `/${slug}/:content([a-z0-9-]{1,40})`,
      destination: tagged(channel, channel.landing, ":content"),
      permanent: false,
    },
  ]);
}
