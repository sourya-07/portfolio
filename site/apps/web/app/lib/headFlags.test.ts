// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { ensureHeadFlags } from "./headFlags.client";

afterEach(() => {
  document.documentElement.className = "";
  vi.unstubAllGlobals();
});

const mm = (matches: Record<string, boolean>) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: matches[q] ?? false }) as MediaQueryList);

it("does nothing when the head script ran (html has .js)", () => {
  document.documentElement.className = "js scroll-js pinned";
  mm({});
  expect(ensureHeadFlags()).toBe(false);
  expect(document.documentElement.className).toBe("js scroll-js pinned");
});

it("adds the page flags when the head script was blocked: desktop gets pinned", () => {
  mm({ "(min-width: 901px) and (pointer: fine)": true });
  expect(ensureHeadFlags()).toBe(true);
  const c = document.documentElement.classList;
  expect([...c].sort()).toEqual(["js", "pinned", "scroll-js"]);
});

it("reduced motion: rm + stacked, never pinned", () => {
  mm({ "(prefers-reduced-motion: reduce)": true, "(min-width: 901px) and (pointer: fine)": true });
  ensureHeadFlags();
  const c = document.documentElement.classList;
  expect(c.contains("rm") && c.contains("stacked") && !c.contains("pinned")).toBe(true);
});
