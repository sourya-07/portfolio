// The custom cursor's pure parts (phase 6j; the demo's `cursor`, final-picks snapshot src/extras.js).

/** What is under the pointer: "" plain, "link" something to press, "view" a project (the amber "View" disc), "off" a text field (the system's I-beam shows). */
export type CursorKind = "" | "link" | "view" | "off";

/** Text fields: there the system's I-beam shows instead of the dot (styles/cursor.css names the same fields). */
export const TEXT_FIELD =
  'textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]):not([type="hidden"])';

/** The kind for the element under the pointer. Projects mark themselves with `data-cursor="view"`. */
export function cursorKind(t: EventTarget | null): CursorKind {
  const el = t as Element | null;
  if (!el || typeof el.closest !== "function") return "";
  if (el.closest(TEXT_FIELD)) return "off";
  if (el.closest('[data-cursor="view"]')) return "view";
  if (el.closest('a, button, [role="button"], label, summary, select, input')) return "link";
  return "";
}

/** The ring's share of the way to the pointer this frame: it trails with a 1/15 s time constant; reduced motion: no lag. */
export const followShare = (dt: number, reduced: boolean): number => (reduced ? 1 : 1 - Math.exp(-dt * 15));

/** One step of the ring towards the pointer; it snaps the last tenth of a pixel so it comes to rest. */
export function followStep(rx: number, ry: number, x: number, y: number, share: number): [number, number] {
  const nx = rx + (x - rx) * share,
    ny = ry + (y - ry) * share;
  return Math.abs(x - nx) + Math.abs(y - ny) < 0.1 ? [x, y] : [nx, ny];
}

/** The custom cursor is only for a mouse (a pointer that hovers and is fine). */
export const CURSOR_MEDIA = "(hover: hover) and (pointer: fine)";
