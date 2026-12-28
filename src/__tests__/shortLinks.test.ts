// shortLinks.test — the short links redirect to the week pack's pages with the channel's UTM tags
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { SHORT_LINK_CHANNELS, shortLinkRedirects } from "../constants/shortLinks";

const redirects = shortLinkRedirects();
const destinationOf = (source: string) => redirects.find((r) => r.source === source)?.destination;

describe("shortLinkRedirects", () => {
  it("sends each channel link to its landing page with source, medium and campaign", () => {
    expect(destinationOf("/ig")).toBe(
      "/cat-prep/pyq?utm_source=instagram&utm_medium=bio&utm_campaign=shortlink"
    );
    expect(destinationOf("/yt")).toBe(
      "/cat-prep/pyq?utm_source=youtube&utm_medium=bio&utm_campaign=shortlink"
    );
    expect(destinationOf("/x")).toBe("/cat-prep/pyq?utm_source=x&utm_medium=bio&utm_campaign=shortlink");
    expect(destinationOf("/fb")).toBe(
      "/cat-prep/pyq?utm_source=facebook&utm_medium=bio&utm_campaign=shortlink"
    );
    expect(destinationOf("/tg")).toBe(
      "/cat-prep/pyq?utm_source=telegram&utm_medium=social&utm_campaign=shortlink"
    );
    expect(destinationOf("/wa")).toBe("/?utm_source=whatsapp&utm_medium=dm&utm_campaign=shortlink");
    expect(destinationOf("/li")).toBe("/?utm_source=linkedin&utm_medium=social&utm_campaign=shortlink");
    expect(destinationOf("/q")).toBe("/cat-prep?utm_source=quora&utm_medium=answer&utm_campaign=shortlink");
  });

  it("opens a named key's page and records the key as utm_content", () => {
    expect(destinationOf("/q/topic")).toBe(
      "/cat-prep/practice/pyq-by-topic?utm_source=quora&utm_medium=answer&utm_campaign=shortlink&utm_content=topic"
    );
    expect(destinationOf("/tg/roadmap")).toBe(
      "/cat-prep?utm_source=telegram&utm_medium=social&utm_campaign=shortlink&utm_content=roadmap"
    );
    expect(destinationOf("/q/prep")).toBe(
      "/cat-prep/how-to-prepare?utm_source=quora&utm_medium=answer&utm_campaign=shortlink&utm_content=prep"
    );
    expect(destinationOf("/x/roadmap")).toBe(
      "/cat-prep?utm_source=x&utm_medium=bio&utm_campaign=shortlink&utm_content=roadmap"
    );
    expect(destinationOf("/fb/topic")).toBe(
      "/cat-prep/practice/pyq-by-topic?utm_source=facebook&utm_medium=bio&utm_campaign=shortlink&utm_content=topic"
    );
  });

  it("puts each named key before its channel's catch-all, which Next would otherwise match first", () => {
    for (const slug of Object.keys(SHORT_LINK_CHANNELS)) {
      const catchAll = redirects.findIndex((r) => r.source.startsWith(`/${slug}/:content`));
      const keyed = redirects.findIndex((r) => r.source === `/${slug}/pyq`);
      expect(keyed).toBeGreaterThanOrEqual(0);
      expect(keyed).toBeLessThan(catchAll);
    }
  });

  it("keeps any other segment on the landing page as utm_content", () => {
    expect(destinationOf("/ig/:content([a-z0-9-]{1,40})")).toBe(
      "/cat-prep/pyq?utm_source=instagram&utm_medium=bio&utm_campaign=shortlink&utm_content=:content"
    );
    expect(destinationOf("/yt/:content([a-z0-9-]{1,40})")).toBe(
      "/cat-prep/pyq?utm_source=youtube&utm_medium=bio&utm_campaign=shortlink&utm_content=:content"
    );
  });

  it("uses temporary redirects only", () => {
    expect(redirects.every((r) => r.permanent === false)).toBe(true);
  });

  it("never shadows a real top-level route or public file", () => {
    const appDir = join(process.cwd(), "src", "app");
    // Route groups, e.g. src/app/(marketing)/ig, also serve at /ig.
    const groups = readdirSync(appDir).filter((name) => /^\(.+\)$/.test(name));
    for (const slug of Object.keys(SHORT_LINK_CHANNELS)) {
      for (const dir of [appDir, ...groups.map((group) => join(appDir, group)), join(process.cwd(), "public")]) {
        expect(existsSync(join(dir, slug)), `${dir}/${slug}`).toBe(false);
      }
    }
  });
});
