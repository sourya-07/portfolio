// Dark mode (phase 6k, K3): the rule that picks the theme, pure and safe on the server and in tests.
// Spec: docs/plans/DARK-MODE.md K.2 (owner, 6 Dec: the first visit follows the device; no clock, no hours, no "Auto").
// The demo's theme-head.js and dark.js (design/demo/src/) are the reference.
//
// Three places give the same answer and must stay in step:
//   1. decideTheme() below (the rule itself),
//   2. the head script (THEME_HEAD_SCRIPT below, the first part of FLAGS_SCRIPT in app/lib/headScript.ts), which runs
//      before the first paint as plain text; app/lib/theme.test.ts runs that script's real text against decideStart()
//      for every case,
//   3. the controller (app/lib/theme.client.ts), which re-checks while the page is open.
//
// On <html>: data-theme="light|dark" (what is shown) and data-theme-choice="light|dark|device" (where it came from:
// a press, ?theme=, or the device). Dark exists only for the Mint look (data-look="mint", the only look the site has).

export type Theme = "light" | "dark";
/** Where the shown theme came from: a choice (a press, saved; or ?theme= for this view), or the device. */
export type ThemeChoice = Theme | "device";

/** The one localStorage key. Written only after a press of the sun/moon pill. */
export const THEME_KEY = "theme";
/** The cross-fade on a flip, ms (the demo's FADE in dark.js, "6 FADE" in dark.css). */
export const THEME_FADE_MS = 600;
/** The browser bar's colour per theme: the page ground (--ground). Light is today's value; dark is the demo's #0c1512. */
export const THEME_COLOR: Record<Theme, string> = { light: "#f2f4ef", dark: "#0c1512" };
/** The one theme-color tag the head script adds and the controller updates (the two React tags carry media). */
export const THEME_COLOR_SELECTOR = 'meta[name="theme-color"]:not([media])';
/** The media query of the device rule. */
export const DEVICE_DARK_QUERY = "(prefers-color-scheme: dark)";

/** "light" or "dark", or null for anything else (null, junk, a value from an older version). */
export function asTheme(v: unknown): Theme | null {
  return v === "light" || v === "dark" ? v : null;
}

/**
 * K.2: a valid choice wins; otherwise (no choice, or junk, which is ignored and never rewritten) the device decides:
 * prefers-color-scheme dark gives dark, anything else gives light.
 */
export function decideTheme({ choice, deviceDark }: { choice: unknown; deviceDark: boolean }): Theme {
  return asTheme(choice) ?? (deviceDark ? "dark" : "light");
}

/** The look gate: dark exists only for Mint. Any other look shows light. */
export function themeForLook(look: string | null, theme: Theme): Theme {
  return look === "mint" ? theme : "light";
}

/** `?theme=light|dark` in a query string (this view only, never saved), else null. Same pattern as the head script. */
export function themeFromQuery(search: string): Theme | null {
  return asTheme((search.match(/[?&]theme=(light|dark)(&|$)/) ?? [])[1]);
}

/**
 * The whole start rule, as the head script runs it before the first paint: ?theme= (this view, never saved), then the
 * saved choice (junk ignored; null when storage is blocked), then the device; then the look gate. Returns what goes on
 * <html>: data-theme and data-theme-choice. The parity test (theme.test.ts) runs the real head script against this.
 */
export function decideStart({
  stored,
  search,
  deviceDark,
  look,
}: {
  stored: unknown;
  search: string;
  deviceDark: boolean;
  look: string | null;
}): { theme: Theme; choice: ThemeChoice } {
  const choice = themeFromQuery(search) ?? asTheme(stored);
  return { theme: themeForLook(look, decideTheme({ choice, deviceDark })), choice: choice ?? "device" };
}

/** The theme one press gives. */
export function otherTheme(t: Theme): Theme {
  return t === "dark" ? "light" : "dark";
}

/** The pill's accessible name (and title): the action a press does. The demo's words. */
export function toggleLabel(shown: Theme): string {
  return `Switch to ${otherTheme(shown)} mode`;
}

/**
 * The theme part of the head script (minified by hand; `d` is <html>, `q` is location.search, both declared by
 * FLAGS_SCRIPT in lib/headScript.ts just before this runs, as its first step). Order as the demo's theme-head.js:
 * ?theme= (this view), then the saved choice, then the device; then the look gate. It sets data-theme, data-theme-choice and the theme-color meta, all before the
 * first paint. Every storage access is inside try/catch (storage can throw when it is blocked).
 * The bar colour: React renders two fixed theme-color tags with media="(prefers-color-scheme: light|dark)" (right for
 * a visit without JavaScript, and never changed, so React's own <meta> handling never sees a changed tag). This script
 * adds one more, without media, first in <head>: the browser takes the first tag that matches, so it wins. The
 * controller (theme.client.ts) updates only that tag (THEME_COLOR_SELECTOR).
 */
export const THEME_HEAD_SCRIPT =
  `var c=null,y;try{c=localStorage.getItem("${THEME_KEY}")}catch(e){}if(c!=="light"&&c!=="dark")c=null;` +
  `y=(q.match(/[?&]theme=(light|dark)(&|$)/)||[])[1];if(y)c=y;` +
  `var k=c||(matchMedia("${DEVICE_DARK_QUERY}").matches?"dark":"light");if(d.getAttribute("data-look")!=="mint")k="light";` +
  `d.setAttribute("data-theme",k);d.setAttribute("data-theme-choice",c||"device");` +
  `var o=document.createElement("meta");o.setAttribute("name","theme-color");` +
  `o.setAttribute("content",k==="dark"?"${THEME_COLOR.dark}":"${THEME_COLOR.light}");document.head.insertBefore(o,document.head.firstChild);`;
