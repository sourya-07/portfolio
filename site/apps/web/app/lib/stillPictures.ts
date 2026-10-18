// The Still tier's pictures (phase 9b; PLAN 2.7: "a still of the avatar per section"). In the Still tier there is no
// canvas, so each place the 3D draws into gets a picture of what it draws there at High, captured from the site with a
// fixed seed (design/shots/tools/stills-9b.mjs; fix 9e added the "ring" and "tall" ones the same way): the hero window,
// the laptop's screen at the start of the run, the run's stage once the laptop has gone (the ring and the avatar behind
// the three lines) and the contact section's first screen. Each comes in both themes (styles/stills.css shows the one
// for html[data-theme], so a theme flip swaps it at once) and for a phone, an upright window ("tall") and a wide window,
// as AVIF with a WebP fallback. Called once whenever the page ends up in the Still tier: chosen at load, stepped down by
// the frame monitor, or after a 3D error. Inserted after hydration, so a 3D visitor never downloads them. The one
// picture in the built HTML is the run's for visitors without JavaScript (components/sections/Run.tsx, from
// stillSources(..., "scheme")); it is display:none once html.js is set, so it is never fetched with JavaScript.

export type StillPlace = "hero" | "run" | "ring" | "contact";
export type StillTheme = "light" | "dark";
export type StillSize = "phone" | "tall" | "wide";

/** The phone pictures are used up to this width (CSS px). */
export const PHONE_MAX = 700;

/**
 * Fix 9e: wider than a phone, the picture is picked by the window's SHAPE, not only its width. A window no wider than it
 * is tall (a tablet held upright, 768x1024) gets the "tall" picture (captured at 768x1024); the wide one (1440x900),
 * cover-fitted into a near-square box, lost most of its objects at the sides.
 */
export const TALL_MAX_ASPECT = "1/1";

/** Pixel sizes of the pictures, as the capture wrote them (stills-9b.mjs; the tall and ring ones by fix 9e). */
export const STILL_SIZES: Record<StillPlace, { phone: [number, number]; wide: [number, number]; tall?: [number, number] }> = {
  hero: { phone: [684, 1070], tall: [1036, 1136], wide: [1944, 890] },
  run: { phone: [606, 360], wide: [1152, 706] },
  // fix 9e: the run after the laptop has gone, as the demo's still shows it: the ring and the avatar behind the three
  // lines (the site's own 3D under reduced motion at High, the stage at the window's top)
  ring: { phone: [780, 1688], tall: [1152, 1536], wide: [2160, 1350] },
  contact: { phone: [780, 1688], tall: [1152, 1536], wide: [2160, 1350] },
};

/** Where each picture goes: the element's id. */
const HOSTS: Record<StillPlace, string> = { hero: "heroWindow", run: "laptopScreen", ring: "stage", contact: "contact" };

export const stillSrc = (place: StillPlace, size: StillSize, theme: StillTheme, ext: "avif" | "webp"): string => `/stills/${place}-${size}-${theme}.${ext}`;

/** The media query of a size ("" = the rest: the wide picture). */
export function stillMedia(size: StillSize): string {
  if (size === "phone") return `(max-width: ${PHONE_MAX}px)`;
  if (size === "tall") return `(min-width: ${PHONE_MAX + 1}px) and (max-aspect-ratio: ${TALL_MAX_ASPECT})`;
  return "";
}

export interface StillSource {
  type: string;
  media: string;
  srcset: string;
  width: number;
  height: number;
}

/**
 * The <source>s of a place, AVIF first then WebP, each format phone, tall (where there is one), wide. With one theme
 * they are that theme's pictures (the Still tier: CSS shows the picture of html[data-theme]). With "scheme" (no
 * JavaScript, so no data-theme) both themes, the dark ones first under (prefers-color-scheme: dark).
 */
export function stillSources(place: StillPlace, theme: StillTheme | "scheme"): StillSource[] {
  const dims = STILL_SIZES[place];
  const sizes = (["phone", "tall", "wide"] as const).filter((sz) => dims[sz]);
  const themes: [StillTheme, string][] = theme === "scheme" ? [["dark", "(prefers-color-scheme: dark)"], ["light", ""]] : [[theme, ""]];
  const out: StillSource[] = [];
  for (const ext of ["avif", "webp"] as const)
    for (const [th, scheme] of themes)
      for (const sz of sizes) {
        const [width, height] = dims[sz]!;
        const media = [scheme, stillMedia(sz)].filter(Boolean).join(" and ");
        out.push({ type: `image/${ext}`, media, srcset: stillSrc(place, sz, th, ext), width, height });
      }
  return out;
}

/**
 * One <picture> for a place and theme. Lazy, except the hero's picture in the theme shown now (it is on the first
 * screen); the other theme's picture is display:none until a flip, and a lazy picture that is not displayed is not
 * fetched, so a visit downloads one theme's pictures.
 */
export function stillPicture(place: StillPlace, theme: StillTheme, eager: boolean): HTMLPictureElement {
  const pic = document.createElement("picture");
  pic.className = `still-pic still-${place} still-${theme}`;
  pic.setAttribute("aria-hidden", "true");
  for (const src of stillSources(place, theme)) {
    const s = document.createElement("source");
    s.type = src.type;
    if (src.media) s.media = src.media;
    s.srcset = src.srcset;
    s.setAttribute("width", String(src.width));
    s.setAttribute("height", String(src.height));
    pic.appendChild(s);
  }
  const { wide } = STILL_SIZES[place];
  const img = document.createElement("img");
  img.src = stillSrc(place, "wide", theme, "webp");
  img.width = wide[0];
  img.height = wide[1];
  img.alt = "";
  img.setAttribute("decoding", "async");
  img.setAttribute("loading", eager ? "eager" : "lazy");
  pic.appendChild(img);
  return pic;
}

export function showStillPictures(): void {
  const html = document.documentElement;
  html.classList.add("stills");
  const now: StillTheme = html.dataset.theme === "dark" ? "dark" : "light";
  for (const place of Object.keys(HOSTS) as StillPlace[]) {
    const host = document.getElementById(HOSTS[place]);
    // once per page: a route change back to "/" renders new sections, which get their own
    if (!host || host.querySelector(":scope > .still-pic")) continue;
    for (const theme of ["light", "dark"] as const) host.prepend(stillPicture(place, theme, place === "hero" && theme === now));
  }
}
