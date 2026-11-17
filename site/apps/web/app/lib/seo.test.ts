import { IDENTITY, PROJECTS } from "@portfolio/content";
import { describe, expect, it } from "vitest";
import { HOME_DESCRIPTION, HOME_TITLE, homeMeta, notFoundMeta, personJsonLd, projectMeta, siteUrl } from "./seo";

type M = Record<string, unknown>;
const find = (meta: M[], key: string, value: string) => meta.find((m) => m[key] === value);
const content = (meta: M[], key: string, value: string) => find(meta, key, value)?.content;

describe("siteUrl", () => {
  it("drops trailing slashes and is empty when unset", () => {
    expect(siteUrl("https://example.com/")).toBe("https://example.com");
    expect(siteUrl("  https://example.com  ")).toBe("https://example.com");
    expect(siteUrl("")).toBe("");
    expect(siteUrl(undefined)).toBe("");
  });
});

describe("home meta", () => {
  it("uses only content words", () => {
    expect(HOME_TITLE).toBe("Sourya | AI, software and systems");
    expect(HOME_DESCRIPTION).toBe(IDENTITY.hero.sub);
  });

  it("has absolute canonical and share URLs when the site URL is set", () => {
    const m = homeMeta("https://example.com") as M[];
    expect(find(m, "rel", "canonical")).toMatchObject({ tagName: "link", href: "https://example.com/" });
    expect(content(m, "property", "og:url")).toBe("https://example.com/");
    expect(content(m, "property", "og:image")).toBe("https://example.com/og/home.png");
    expect(content(m, "name", "twitter:card")).toBe("summary_large_image");
  });

  it("keeps URLs root-relative when the site URL is unset", () => {
    const m = homeMeta("") as M[];
    expect(find(m, "rel", "canonical")).toMatchObject({ href: "/" });
    expect(content(m, "property", "og:image")).toBe("/og/home.png");
  });

  it("carries a JSON-LD Person without an email", () => {
    const ld = (homeMeta("") as M[]).find((x) => "script:ld+json" in x)?.["script:ld+json"];
    expect(ld).toMatchObject({ "@type": "Person", name: "Sourya", jobTitle: "AI Automation Intern", worksFor: { name: "Eko" } });
    expect(JSON.stringify(ld)).not.toContain("@gmail");
    expect(JSON.stringify(ld)).not.toContain("mailto");
    expect(personJsonLd("https://example.com").url).toBe("https://example.com/");
    expect(personJsonLd("").sameAs).toEqual(Object.values(IDENTITY.links));
  });
});

describe("project meta", () => {
  it.each(PROJECTS.map((p) => [p.slug, p] as const))("%s: title, description and its own share picture", (slug, p) => {
    const m = projectMeta(p, "https://example.com") as M[];
    expect(find(m, "title", `${p.title} | Sourya`)).toBeTruthy();
    expect(content(m, "name", "description")).toBe(p.what);
    expect(find(m, "rel", "canonical")).toMatchObject({ href: `https://example.com/work/${slug}` });
    expect(content(m, "property", "og:image")).toBe(`https://example.com/og/${slug}.png`);
  });
});

describe("not-found meta", () => {
  it("is noindex with no canonical link", () => {
    const m = notFoundMeta() as M[];
    expect(content(m, "name", "robots")).toBe("noindex");
    expect(find(m, "rel", "canonical")).toBeUndefined();
  });
});
