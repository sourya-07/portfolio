// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Header } from "./Header";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<Header />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const btn = () => host.querySelector<HTMLButtonElement>("#menuBtn")!;
const card = () => host.querySelector<HTMLElement>("#menuCard")!;

it("has eight numbered links (the page's steps, 6g) and starts closed", () => {
  const links = card().querySelectorAll("a");
  expect(links).toHaveLength(8);
  expect(links[0]!.getAttribute("href")).toBe("#hello");
  expect(links[0]!.textContent).toBe("01Hello");
  expect(links[0]!.querySelector(".menu-no")!.getAttribute("aria-hidden")).toBe("true");
  expect(links[7]!.textContent).toBe("08Let's talk");
  expect(card().querySelector("a:last-child")?.classList.contains("menu-talk")).toBe(true);
  expect(btn().getAttribute("aria-expanded")).toBe("false");
  expect(btn().textContent).toBe("Menu");
  expect(card().classList.contains("open")).toBe(false);
});

it("opens and closes with the button, toggling the label and aria-expanded", () => {
  act(() => btn().click());
  expect(card().classList.contains("open")).toBe(true);
  expect(btn().getAttribute("aria-expanded")).toBe("true");
  expect(btn().textContent).toBe("Close");

  act(() => btn().click());
  expect(card().classList.contains("open")).toBe(false);
  expect(card().classList.contains("closing")).toBe(true);
  expect(btn().textContent).toBe("Menu");
  act(() => {
    vi.advanceTimersByTime(419);
  });
  expect(card().classList.contains("closing")).toBe(true);
  act(() => {
    vi.advanceTimersByTime(2);
  });
  expect(card().classList.contains("closing")).toBe(false);
});

it("closes on Escape and returns focus to the button", () => {
  act(() => btn().click());
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(card().classList.contains("open")).toBe(false);
  expect(btn().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(btn());
});

it("closes on a link click and on an outside click", () => {
  act(() => btn().click());
  act(() => card().querySelector<HTMLAnchorElement>("a")!.click());
  expect(card().classList.contains("open")).toBe(false);

  act(() => btn().click());
  expect(card().classList.contains("open")).toBe(true);
  act(() => document.body.click());
  expect(card().classList.contains("open")).toBe(false);
});

it("moves focus to the first link when opened from the keyboard (click with detail 0)", () => {
  act(() => btn().click()); // jsdom click() has detail 0, like a keyboard activation
  expect(document.activeElement).toBe(card().querySelector("a"));
});

const tab = (shiftKey = false) => {
  const ev = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
  act(() => {
    document.dispatchEvent(ev);
  });
  return ev;
};

it("traps Tab inside the button and the rows while the menu is open (brief 9b item 5)", () => {
  act(() => btn().click());
  const links = card().querySelectorAll("a");
  links[links.length - 1]!.focus();
  expect(tab().defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(btn());
  expect(tab(true).defaultPrevented).toBe(true);
  expect(document.activeElement).toBe(links[links.length - 1]);
  btn().focus();
  expect(tab().defaultPrevented).toBe(false); // mid-cycle: the browser moves on its own
  (document.activeElement as HTMLElement).blur();
  expect(tab().defaultPrevented).toBe(true); // focus escaped: pulled back in
  expect(document.activeElement).toBe(btn());
});

it("does not touch Tab while the menu is closed", () => {
  expect(tab().defaultPrevented).toBe(false);
});

it("gives focus to the Menu button after a row is chosen (the row is about to be hidden)", () => {
  act(() => btn().click());
  act(() => card().querySelector<HTMLAnchorElement>("a")!.click());
  expect(document.activeElement).toBe(btn());
});
