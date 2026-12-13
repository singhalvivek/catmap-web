// crawlers — robots.txt groups: search and AI-citation bots, and the private paths none of them may fetch
import type { MetadataRoute } from "next";

export const CRAWLER_DISALLOW = [
  "/api/",
  "/__/auth",
  "/cat-prep/profile",
  "/cat-prep/analysis-preview",
  "/cat-prep/pyq/*/mock",
  "/cat-prep/pyq/*/analysis",
  "/cat-prep/daily-dose/challenge/review",
] as const;

export const CITATION_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
] as const;

type RobotsRule = Extract<MetadataRoute.Robots["rules"], unknown[]>[number];

export const ALLOW_ALL = "/";

/** A named group replaces `*` for the bots it names, so the citation group repeats the full disallow list. */
export function buildRobotsRules(): RobotsRule[] {
  const disallow = [...CRAWLER_DISALLOW];
  return [
    { userAgent: [...CITATION_CRAWLERS], allow: ALLOW_ALL, disallow },
    { userAgent: "*", allow: ALLOW_ALL, disallow },
  ];
}
