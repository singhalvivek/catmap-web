// robots — Next.js robots.txt route; names search and AI-citation bots, hides private routes, references sitemap
import type { MetadataRoute } from "next";
import { ENV } from "@/config/env";
import { buildRobotsRules } from "@/constants/crawlers";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: buildRobotsRules(),
    sitemap: `${ENV.SITE_URL}/sitemap.xml`,
  };
}
