// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no WebGL and no matchMedia: stub both so the tier logic runs as on a device without WebGL2.
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  HTMLCanvasElement.prototype.getContext = () => null;
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  document.body.className = "";
  document.documentElement.className = "js";
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

async function renderHome(search: string) {
  window.history.replaceState(null, "", `/${search}`);
  const { default: Home } = await import("../routes/home");
  act(() =>
    root.render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    ),
  );
}

it("a forced error in stage creation (?tier=high&debug=throw) keeps the page text and adds body.no3d", async () => {
  expect(import.meta.env.DEV).toBe(true); // the test hook only exists in dev and test builds
  await renderHome("?tier=high&debug=throw");
  await vi.waitFor(() => expect(document.body.classList.contains("no3d")).toBe(true), { timeout: 5000 });
  expect(document.querySelector("canvas")).toBeNull();
  expect(document.documentElement.classList.contains("scene")).toBe(false);
  expect(host.textContent).toContain("Sourya builds AI, backend systems and automation.");
  expect(host.querySelector("#contact")).not.toBeNull();
  expect(console.warn).toHaveBeenCalledTimes(1);
  const { stageStore } = await import("../lib/store");
  expect(stageStore.getState().tier).toBe("still");
});

it("without WebGL2 the tier is Still: no canvas, no 3D classes", async () => {
  const { stageStore } = await import("../lib/store");
  stageStore.setState({ tier: "high", frozen: false }); // sentinel: mount() must replace it
  await renderHome("");
  await vi.waitFor(() => expect(stageStore.getState().tier).toBe("still"), { timeout: 5000 });
  expect(stageStore.getState().frozen).toBe(true);
  expect(document.querySelector("canvas")).toBeNull();
  expect(document.body.classList.contains("no3d")).toBe(false);
  expect(document.documentElement.classList.contains("scene")).toBe(false);
  expect(host.textContent).toContain("Sourya builds AI, backend systems and automation.");
});
