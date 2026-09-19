export * from "./identity";
export * from "./stories";
export * from "./projects";
export * from "./areas";
export * from "./skills";
export * from "./run";
export * from "./contact";
export * from "./steps";
export * from "./maps";
export * from "./interactions";

import { PROJECTS } from "./projects";

export type Project = (typeof PROJECTS)[number];
export const PROJECT_SLUGS: readonly string[] = PROJECTS.map((p) => p.slug);
export const projectBySlug = (slug: string | undefined): Project | undefined => PROJECTS.find((p) => p.slug === slug);
export const isWide = (p: Project): boolean => p.wide === true;

/** Kept for the phase 4a test and any early import. */
export const site = { name: "Sourya" } as const;
