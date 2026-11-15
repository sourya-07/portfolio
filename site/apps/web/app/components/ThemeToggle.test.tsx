// @vitest-environment jsdom
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resetThemeForTests, startTheme } from "../lib/theme.client";
import { ThemeToggle } from "./ThemeToggle";

// Dark mode (phase 6k, K3): the sun/moon pill. Its look comes from CSS (styles/toggle.css), so these tests check the
// markup, the accessible name, the press, and that hydrating over a dark page raises no mismatch.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root | undefined;
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  document.documentElement.setAttribute("data-look", "mint");
  host = document.createElement("div");
  document.body.append(host);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  stop?.();
  stop = undefined;
  resetThemeForTests();
  host.remove();
  localStorage.clear();
  for (const a of ["data-theme", "data-theme-choice", "data-look", "class"]) document.documentElement.removeAttribute(a);
  vi.unstubAllGlobals();
});

const btn = () => host.querySelector<HTMLButtonElement>("#lookBtn")!;

it("is a plain button with both icons, named by what a press does", () => {
  document.documentElement.setAttribute("data-theme", "light");
  root = createRoot(host);
  act(() => root!.render(<ThemeToggle />));
  expect(btn().tagName).toBe("BUTTON");
  expect(btn().type).toBe("button");
  expect(btn().className).toBe("pill pill-soft look-pill");
  expect(btn().getAttribute("aria-label")).toBe("Switch to dark mode");
  expect(btn().title).toBe("Switch to dark mode");
  expect(btn().querySelectorAll("svg.ti-moon[aria-hidden='true'], svg.ti-sun[aria-hidden='true']")).toHaveLength(2);
  expect(btn().hasAttribute("aria-pressed")).toBe(false);
});

it("flips the theme on a press and renames itself", () => {
  document.documentElement.setAttribute("data-theme", "light");
  stop = startTheme("");
  root = createRoot(host);
  act(() => root!.render(<ThemeToggle />));
  act(() => btn().click());
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(localStorage.getItem("theme")).toBe("dark");
  expect(btn().getAttribute("aria-label")).toBe("Switch to light mode");
  act(() => btn().click());
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(btn().getAttribute("aria-label")).toBe("Switch to dark mode");
});

it("prerenders as light and hydrates over a dark page without a mismatch", () => {
  const html = renderToString(<ThemeToggle />);
  expect(html).toContain('aria-label="Switch to dark mode"');
  expect(html).not.toContain("data-theme");
  document.documentElement.setAttribute("data-theme", "dark"); // what the head script would have set
  host.innerHTML = html;
  const errors = vi.fn();
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  act(() => {
    root = hydrateRoot(host, <ThemeToggle />, { onRecoverableError: errors });
  });
  expect(errors).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
  expect(btn().getAttribute("aria-label")).toBe("Switch to light mode");
  consoleError.mockRestore();
});
