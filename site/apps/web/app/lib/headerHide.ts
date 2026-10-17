// The header hides on scroll down (brief 6f item 2; not in the demo). The pure rule, safe on the server
// and in tests; lib/headerHide.client.ts reads the page and writes the class.
//
// It always shows near the top (the first HIDE_AFTER px), while the menu is open and while keyboard focus
// is inside the header. Below that it hides once the visitor has scrolled down HIDE_DOWN px from where
// they last turned, and comes back once they scroll up SHOW_UP px. `turn` is that turning point: the
// lowest scroll while shown, the highest while hidden. Reduced motion uses the same rule; only the look
// changes (a fade instead of a slide, styles/header.css).

/** The header never hides in the first px of the page. */
export const HIDE_AFTER = 120;
/** px scrolled down from the last turn before it hides (a hair of jitter never hides it). */
export const HIDE_DOWN = 8;
/** px scrolled up from the last turn before it comes back ("a few pixels"). */
export const SHOW_UP = 6;

export interface HeaderHide {
  hidden: boolean;
  turn: number;
}

export interface HeaderInput {
  /** Page scroll (px). */
  y: number;
  menuOpen: boolean;
  /** Keyboard focus is inside the header. */
  focusInside: boolean;
}

export const headerStart = (y: number): HeaderHide => ({ hidden: false, turn: y });

export function nextHeaderHide(s: HeaderHide, { y, menuOpen, focusInside }: HeaderInput): HeaderHide {
  if (y <= HIDE_AFTER || menuOpen || focusInside) return { hidden: false, turn: y };
  if (s.hidden) {
    const turn = Math.max(s.turn, y);
    return turn - y >= SHOW_UP ? { hidden: false, turn: y } : { hidden: true, turn };
  }
  const turn = Math.min(s.turn, y);
  return y - turn >= HIDE_DOWN ? { hidden: true, turn: y } : { hidden: false, turn };
}
