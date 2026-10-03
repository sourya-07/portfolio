// A number that goes up whenever the page changes size (phase 6g; the demo's `layoutV`): one ResizeObserver on
// <body> for the whole visit, shared by the effects that keep page positions (step rail, footer fill, the
// Daylight background). Each re-reads its positions on its next frame when it sees a new number, so a burst of
// changes costs one re-measure, and no effect listens to scrolling. Client only.

let version = 1;
let observer: ResizeObserver | null = null;
let users = 0;

/** Starts watching (once per visit). Returns a function that stops it when the last user is gone. */
export function watchLayout(): () => void {
  users++;
  if (!observer && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => {
      version++;
    });
    observer.observe(document.body);
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--users === 0) {
      observer?.disconnect();
      observer = null;
    }
  };
}

/** The current layout version. */
export function layoutVersion(): number {
  return version;
}
