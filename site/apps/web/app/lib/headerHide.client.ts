import { headerStart, nextHeaderHide } from "./headerHide";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// The header hides on scroll down and comes back on a small scroll up (brief 6f item 2), on every page
// that has it, phones included. A "dom" tick of the frame loop reads the scroll the loop stored this
// frame and toggles `.hide` on the header only when the answer changes (styles/header.css slides it up,
// or fades it under reduced motion), and `header-away` on <html> with it (phase 6g, styles/steps.css). Rules in
// lib/headerHide.ts.
//
// Any focus inside the header holds it (keyboard, script, screen reader), except focus that a pointer
// press on the header itself just caused, so a mouse click on "Menu" does not pin the header open after
// the menu closes. Overscroll past the page's end (iOS bounce) is not a scroll up: the scroll is capped at
// the page's end, re-read only on resize or when the scroll goes past the end last read.

/** A focusin this soon (ms) after a pointer press on the header counts as that press's focus. */
const POINTER_FOCUS_MS = 600;

export function startHeaderHide(header: HTMLElement, menuOpen: () => boolean, store: StageStore = stageStore): () => void {
  let state = headerStart(window.scrollY),
    focusInside = false,
    pressedAt = -Infinity,
    end = -Infinity; // the page's last scroll position, read on the first frame
  const pageEnd = () => document.documentElement.scrollHeight - window.innerHeight;
  const onPointerDown = () => {
    pressedAt = performance.now();
  };
  // the exception covers only the press's own focus: the first focusin after it, never a later
  // keyboard focus (a key press ends it at once)
  const onKeyDown = () => {
    pressedAt = -Infinity;
  };
  const onFocusIn = () => {
    focusInside = performance.now() - pressedAt > POINTER_FOCUS_MS;
    pressedAt = -Infinity;
  };
  const onFocusOut = () => {
    focusInside = false; // the next focusin (if focus stays inside) sets it again
  };
  header.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKeyDown, true);
  header.addEventListener("focusin", onFocusIn);
  header.addEventListener("focusout", onFocusOut);

  const off = registerTick((f) => {
    let y = store.getState().scroll.y;
    if (f.resized || y > end) end = pageEnd();
    y = Math.min(y, end);
    const next = nextHeaderHide(state, { y, menuOpen: menuOpen(), focusInside });
    if (next.hidden !== state.hidden) {
      header.classList.toggle("hide", next.hidden);
      // phase 6g: on a short window the step numbers of the held sections step back while the header shows
      document.documentElement.classList.toggle("header-away", next.hidden);
    }
    state = next;
  });
  return () => {
    off();
    header.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKeyDown, true);
    header.removeEventListener("focusin", onFocusIn);
    header.removeEventListener("focusout", onFocusOut);
    header.classList.remove("hide");
    document.documentElement.classList.remove("header-away");
  };
}
