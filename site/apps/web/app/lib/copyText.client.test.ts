// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { browserCopyDeps } from "./copyText";

// The older copy cleans up after itself even when the copy command throws (CodeRabbit, 6g).
it("removes the hidden field and gives focus back, also when the copy command throws", () => {
  const refocus = vi.fn();
  const exec = vi.fn((): boolean => {
    throw new Error("not allowed");
  });
  Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
  const deps = browserCopyDeps(refocus);
  expect(() => deps.legacy?.("a@b.co")).toThrow("not allowed");
  expect(document.querySelector(".copy-field")).toBeNull();
  expect(refocus).toHaveBeenCalledTimes(1);
  exec.mockImplementation(() => true);
  expect(deps.legacy?.("a@b.co")).toBe(true);
  expect(document.querySelector(".copy-field")).toBeNull();
  expect(refocus).toHaveBeenCalledTimes(2);
});
