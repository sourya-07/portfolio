// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let state = { server: { visitors: 10, likes: 5, liked: false }, busy: false, want: null as boolean | null };
const subs = new Set<() => void>();
const fake = {
  subscribe: (cb: () => void) => (subs.add(cb), () => subs.delete(cb)),
  get: () => state,
  load: async () => {},
  press: () => {
    const liked = !(state.want ?? state.server.liked);
    state = { ...state, want: liked };
    subs.forEach((f) => f());
  },
};
vi.mock("../lib/contact/api", () => ({ apiBase: () => "http://api.test", hasApi: () => true }));
vi.mock("../lib/counter.client", () => ({ getCounter: () => fake, startRoll: () => null, burst: () => {} }));

let host: HTMLElement;
let root: Root;

beforeEach(async () => {
  state = { server: { visitors: 10, likes: 5, liked: false }, busy: false, want: null };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const { HeroCount } = await import("./HeroCount");
  act(() => root.render(<HeroCount />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const live = () => host.querySelector<HTMLElement>('[role="status"]')!;

it("phase 9b item 12: the like count is silent on load and announced after a press, both ways", () => {
  expect(live().getAttribute("aria-live")).toBe("polite");
  expect(live().textContent).toBe("");
  const b = host.querySelector<HTMLButtonElement>("#hcLike")!;
  act(() => b.click());
  expect(live().textContent).toMatch(/^Liked\. 6 /);
  act(() => b.click());
  expect(live().textContent).toMatch(/^Like removed\. 5 /);
});
