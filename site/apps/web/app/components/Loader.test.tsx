// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stageStore } from "../lib/store";
import { Loader } from "./Loader";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
let now = 0;
let queued: FrameRequestCallback | null = null;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("marks the wipe start in the stage store, and stays in the page (hidden) when done so a touch on it cannot get stuck", () => {
  act(() => root.render(<Loader />));
  const L = host.querySelector<HTMLElement>("#loader")!;
  const bar = L.querySelector("i")!;
  now = 1200; // past the 1,100 ms fill
  act(() => queued?.(now));
  expect(L.classList.contains("out")).toBe(true);
  expect(stageStore.getState().loaderWipe).toBe(1200);
  act(() => {
    vi.advanceTimersByTime(650);
  });
  // same node, still connected: a touchend on its children still bubbles to window
  expect(host.querySelector("#loader")).toBe(L);
  expect(L.classList.contains("done")).toBe(true); // hidden by loader.css, not by a style attribute
  expect(L.classList.contains("out")).toBe(true);
  expect(L.hasAttribute("style")).toBe(false);
  expect(bar.isConnected).toBe(true);
  let reached = false;
  const onEnd = () => (reached = true);
  window.addEventListener("touchend", onEnd);
  bar.dispatchEvent(new Event("touchend", { bubbles: true }));
  window.removeEventListener("touchend", onEnd);
  expect(reached).toBe(true);
});
