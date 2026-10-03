import { IDENTITY, type Project } from "@portfolio/content";
import type { MetaDescriptor } from "react-router";

// Phase 9b: per-page search and share tags. Words only from @portfolio/content.
// The site's public address comes from VITE_SITE_URL (set at build time, Phase 10). While it is unset (dev, CI)
// every URL here stays a root-relative path, so nothing points at a wrong host; the canonical link and og:url
// are then relative too (browsers and crawlers resolve them against the page).

type Meta = MetaDescriptor;

/** The site's origin without a trailing slash, or "" while VITE_SITE_URL is unset. */
export function siteUrl(raw: string | undefined = import.meta.env.VITE_SITE_URL as string | undefined): string {
  const v = raw?.trim() ?? "";
  return v.replace(/\/+$/, "");
}

export const absolute = (path: string, base = siteUrl()) => `${base}${path}`;

export const SHARE_W = 1200;
export const SHARE_H = 630;
/** The share picture of a page: public/og/<name>.png, made by scripts/share-images.mjs. */
export const shareImage = (name: string) => `/og/${name}.png`;

interface PageMetaInput {
  title: string;
  description: string;
  /** The page's path, e.g. "/" or "/work/social". */
  path: string;
  /** public/og/<image>.png */
  image: string;
  imageAlt: string;
  base?: string;
}

export function pageMeta({ title, description, path, image, imageAlt, base = siteUrl() }: PageMetaInput): Meta[] {
  const url = absolute(path, base);
  const img = absolute(shareImage(image), base);
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: IDENTITY.name },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:url", content: url },
    { property: "og:image", content: img },
    { property: "og:image:width", content: String(SHARE_W) },
    { property: "og:image:height", content: String(SHARE_H) },
    { property: "og:image:alt", content: imageAlt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { name: "twitter:image", content: img },
    { name: "twitter:image:alt", content: imageAlt },
  ];
}

/** "AI Automation Intern at Eko." → ["AI Automation Intern", "Eko"]: the job title and employer, from the hero line. */
const ROLE_LINE = IDENTITY.hero.sub.split(". ").at(-1)!.replace(/\.$/, "");
const [JOB_TITLE, EMPLOYER] = ROLE_LINE.split(" at ") as [string, string];

/** Home: "Sourya | AI, software and systems" (the About statement) and the hero's second line. */
export const HOME_TITLE = `${IDENTITY.name} | ${IDENTITY.about.statement.join(" ").replace(/\.$/, "")}`;
export const HOME_DESCRIPTION = IDENTITY.hero.sub;

/** JSON-LD Person for the home page. No email or phone (Phase 9b brief). */
export function personJsonLd(base = siteUrl()) {
  const l = IDENTITY.links;
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: IDENTITY.name,
    jobTitle: JOB_TITLE,
    worksFor: { "@type": "Organization", name: EMPLOYER },
    ...(base ? { url: `${base}/` } : {}),
    sameAs: [l.github, l.linkedin, l.codechef, l.leetcode],
  };
}

export function homeMeta(base = siteUrl()): Meta[] {
  return [
    ...pageMeta({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/", image: "home", imageAlt: IDENTITY.hero.h1, base }),
    { "script:ld+json": personJsonLd(base) },
  ];
}

export const projectTitle = (p: Project) => `${p.title} | ${IDENTITY.name}`;

export function projectMeta(p: Project, base = siteUrl()): Meta[] {
  return pageMeta({ title: projectTitle(p), description: p.what, path: `/work/${p.slug}`, image: p.slug, imageAlt: p.title, base });
}

export const NOT_FOUND_TITLE = `Page not found | ${IDENTITY.name}`;
/** The not-found page's own heading (components/NotFound.tsx). Not indexed, so no canonical link or share tags. */
export const NOT_FOUND_DESCRIPTION = "This page does not exist.";

export const notFoundMeta = (): Meta[] => [
  { title: NOT_FOUND_TITLE },
  { name: "description", content: NOT_FOUND_DESCRIPTION },
  { name: "robots", content: "noindex" },
];
