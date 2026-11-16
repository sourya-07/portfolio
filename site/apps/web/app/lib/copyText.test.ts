import { expect, it, vi } from "vitest";
import { copyText } from "./copyText";

// The email pill's copy (phase 6g idea 6): Clipboard API on a secure page, else the older copy, else false
// (the caller then opens the mail link).

it("uses the Clipboard API on a secure page", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  const legacy = vi.fn(() => true);
  expect(await copyText("a@b.co", { clipboard: { writeText }, secure: true, legacy })).toBe(true);
  expect(writeText).toHaveBeenCalledWith("a@b.co");
  expect(legacy).not.toHaveBeenCalled();
});

it("falls back to the older copy when the API is missing, the page is not secure, or the browser refuses", async () => {
  const legacy = vi.fn(() => true);
  expect(await copyText("x", { secure: true, legacy })).toBe(true);
  expect(await copyText("x", { clipboard: { writeText: () => Promise.resolve() }, secure: false, legacy })).toBe(true);
  expect(await copyText("x", { clipboard: { writeText: () => Promise.reject(new Error("denied")) }, secure: true, legacy })).toBe(true);
  expect(legacy).toHaveBeenCalledTimes(3);
});

it("answers false when nothing can copy, so the mail link opens instead", async () => {
  const refused = { writeText: () => Promise.reject(new Error("denied")) };
  expect(await copyText("x", { clipboard: refused, secure: true })).toBe(false);
  expect(await copyText("x", { clipboard: refused, secure: true, legacy: () => false })).toBe(false);
  expect(
    await copyText("x", {
      secure: true,
      legacy: () => {
        throw new Error("no execCommand");
      },
    }),
  ).toBe(false);
});
