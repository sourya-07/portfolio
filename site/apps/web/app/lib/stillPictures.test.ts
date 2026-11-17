// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, expect, it } from "vitest";
import { showStillPictures, STILL_SIZES, stillMedia, stillSources, stillSrc, type StillPlace } from "./stillPictures";

// Phase 9b, item 11: the Still tier's pictures (a still of the avatar per section that has 3D), both themes.

const sizesOf = (place: StillPlace) => (["phone", "tall", "wide"] as const).filter((sz) => STILL_SIZES[place][sz]);
const PUBLIC = resolve(__dirname, "../../public");
const CSS = readFileSync(resolve(__dirname, "../styles/stills.css"), "utf8");

beforeEach(() => {
  document.documentElement.className = "js";
  document.documentElement.dataset.theme = "light";
  document.body.innerHTML = `<div id="heroWindow"></div><section id="run"><div id="stage"><div class="laptop"><div id="laptopScreen"></div></div><p class="run-lines">Lines</p></div></section><section id="contact"><h2>Words</h2></section>`;
});

it("puts one picture per theme into the hero window, the laptop's screen, the run's stage and contact", () => {
  showStillPictures();
  expect(document.documentElement.classList.contains("stills")).toBe(true);
  for (const [id, place] of [
    ["heroWindow", "hero"],
    ["laptopScreen", "run"],
    ["stage", "ring"],
    ["contact", "contact"],
  ] as const) {
    const pics = document.querySelectorAll(`#${id} > picture.still-pic.still-${place}`);
    expect(pics.length).toBe(2);
    expect(document.querySelector(`#${id} > .still-light`)).not.toBeNull();
    expect(document.querySelector(`#${id} > .still-dark`)).not.toBeNull();
    for (const p of pics) {
      expect(p.getAttribute("aria-hidden")).toBe("true");
      expect(p.querySelector("img")!.getAttribute("alt")).toBe("");
    }
  }
  // the section's own words stay where they were (the pictures go first, behind them)
  expect(document.querySelector("#contact > h2")).not.toBeNull();
  // fix 9e: the ring goes first in the stage, under the laptop (its ground hides it until the laptop has gone) and the lines
  expect(document.querySelector("#stage")!.firstElementChild!.className).toContain("still-ring");
  expect(document.querySelector("#stage > .run-lines")).not.toBeNull();
});

it("AVIF first, then WebP; a phone source, a tall one (by the window's shape) and a wide one, each with its size", () => {
  showStillPictures();
  const pic = document.querySelector("#heroWindow > .still-dark")!;
  const sources = Array.from(pic.querySelectorAll("source"));
  expect(sources.map((s) => s.type)).toEqual(["image/avif", "image/avif", "image/avif", "image/webp", "image/webp", "image/webp"]);
  expect(sources[0]!.media).toBe("(max-width: 700px)");
  expect(sources[0]!.getAttribute("srcset")).toBe("/stills/hero-phone-dark.avif");
  expect(sources[1]!.media).toBe("(min-width: 701px) and (max-aspect-ratio: 1/1)");
  expect(sources[1]!.getAttribute("srcset")).toBe("/stills/hero-tall-dark.avif");
  expect(sources[1]!.getAttribute("width")).toBe(String(STILL_SIZES.hero.tall![0]));
  expect(sources[2]!.media).toBe("");
  expect(sources[0]!.getAttribute("width")).toBe(String(STILL_SIZES.hero.phone[0]));
  const img = pic.querySelector("img")!;
  expect(img.getAttribute("src")).toBe("/stills/hero-wide-dark.webp");
  expect(img.getAttribute("width")).toBe(String(STILL_SIZES.hero.wide[0]));
  expect(img.getAttribute("height")).toBe(String(STILL_SIZES.hero.wide[1]));
});

it("only the hero picture of the theme shown now loads eagerly; the rest are lazy", () => {
  document.documentElement.dataset.theme = "dark";
  showStillPictures();
  const eager = Array.from(document.querySelectorAll("img")).filter((i) => i.getAttribute("loading") === "eager");
  expect(eager.length).toBe(1);
  expect(eager[0]!.closest("picture")!.className).toContain("still-hero still-dark");
  expect(document.querySelectorAll('img[loading="lazy"]').length).toBe(7);
});

it("is safe to call again: each place gets its pictures once", () => {
  showStillPictures();
  showStillPictures();
  expect(document.querySelectorAll(".still-pic").length).toBe(8);
});

it("does nothing where a place is missing (a project page)", () => {
  document.body.innerHTML = "<main></main>";
  expect(() => showStillPictures()).not.toThrow();
  expect(document.querySelectorAll(".still-pic").length).toBe(0);
});

it("the styles show only the picture for the theme on <html>, so a flip swaps it", () => {
  expect(CSS).toContain('html[data-theme="dark"] .still-light, html:not([data-theme="dark"]) .still-dark { display: none; }');
});

it("every picture is in public/stills, small", () => {
  for (const place of Object.keys(STILL_SIZES) as StillPlace[])
    for (const size of sizesOf(place))
      for (const theme of ["light", "dark"] as const)
        for (const ext of ["avif", "webp"] as const) {
          const f = resolve(PUBLIC, stillSrc(place, size, theme, ext).slice(1));
          expect(existsSync(f), f).toBe(true);
          expect(readFileSync(f).length).toBeLessThan(60 * 1024);
        }
});

it("the WebP files have the sizes the page states", () => {
  // VP8 / VP8L / VP8X headers: width and height are in the first 30 bytes
  const size = (b: Buffer): [number, number] => {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === "VP8L") {
      const n = b.readUInt32LE(21);
      return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)];
    }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  };
  for (const place of Object.keys(STILL_SIZES) as StillPlace[])
    for (const sz of sizesOf(place))
      for (const theme of ["light", "dark"] as const)
        expect(size(readFileSync(resolve(PUBLIC, stillSrc(place, sz, theme, "webp").slice(1))))).toEqual(STILL_SIZES[place][sz]);
});

it("fix 9e: wider than a phone, the window's shape picks the picture: tall up to square, wide beyond", () => {
  // jsdom has no media queries, so the query text is checked (a 768x1024 window matches "tall", 1440x900 and a 1024x768
  // tablet on its side fall through to wide; the real windows are checked by the capture, design/shots/compare/final-fix)
  expect(stillMedia("phone")).toBe("(max-width: 700px)");
  expect(stillMedia("tall")).toBe("(min-width: 701px) and (max-aspect-ratio: 1/1)");
  expect(stillMedia("wide")).toBe("");
  // the laptop's screen is always 16:10, so it has no tall picture
  expect(stillSources("run", "light").map((s) => s.srcset)).toEqual([
    "/stills/run-phone-light.avif",
    "/stills/run-wide-light.avif",
    "/stills/run-phone-light.webp",
    "/stills/run-wide-light.webp",
  ]);
});

it("fix 9e: the no-JavaScript sources pick the theme by prefers-color-scheme, dark first, light as the rest", () => {
  const s = stillSources("ring", "scheme");
  expect(s.length).toBe(12);
  expect(s.slice(0, 6).map((x) => [x.media, x.srcset])).toEqual([
    ["(prefers-color-scheme: dark) and (max-width: 700px)", "/stills/ring-phone-dark.avif"],
    ["(prefers-color-scheme: dark) and (min-width: 701px) and (max-aspect-ratio: 1/1)", "/stills/ring-tall-dark.avif"],
    ["(prefers-color-scheme: dark)", "/stills/ring-wide-dark.avif"],
    ["(max-width: 700px)", "/stills/ring-phone-light.avif"],
    ["(min-width: 701px) and (max-aspect-ratio: 1/1)", "/stills/ring-tall-light.avif"],
    ["", "/stills/ring-wide-light.avif"],
  ]);
  expect(s.slice(6).every((x) => x.type === "image/webp" && x.srcset.endsWith(".webp"))).toBe(true);
});

it("fix 9e: without JavaScript the run collapses to the intro and one screen with the still and the lines", () => {
  const RUN = readFileSync(resolve(__dirname, "../styles/run.css"), "utf8");
  expect(RUN).toContain(".nojs-pic { display: none; }");
  expect(RUN).toContain("html:not(.js) .run { height: auto; }");
  expect(RUN).toMatch(/html:not\(\.js\) \.laptop-wrap \{ display: none; \}/);
  expect(RUN).toMatch(/html:not\(\.js\) \.run-lines \{[^}]*opacity: 1;/);
  expect(RUN).toMatch(/html:not\(\.js\) \.nojs-pic \{[^}]*display: block;/);
});
