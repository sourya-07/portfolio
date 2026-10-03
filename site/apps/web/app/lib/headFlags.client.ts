// Safety net for the head script (lib/headScript.ts FLAGS_SCRIPT). Some browser extensions stop inline scripts; the
// head script then never runs, html has no "js" class, and everything gated on it stays hidden (the sun/moon pill,
// html:not(.js) rules) although the app itself runs. The app re-applies the flags the page needs, once, at start.
// Theme and theme-color are fixed by startTheme() (theme.client.ts); the glass flag is optional (the mount decides).

/** Adds the head script's page flags if it did not run. Returns true when it had to. */
export function ensureHeadFlags(d: HTMLElement = document.documentElement): boolean {
  if (d.classList.contains("js")) return false;
  d.classList.add("js", "scroll-js");
  const q = location.search;
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]motion=reduced(&|$)/.test(q);
  if (rm) d.classList.add("rm");
  d.classList.add(!rm && matchMedia("(min-width: 901px) and (pointer: fine)").matches ? "pinned" : "stacked");
  if (/[?&]noload=1(&|$)/.test(q)) d.classList.add("noload");
  try {
    history.scrollRestoration = "manual";
  } catch {
    /* not allowed here: the browser keeps its own */
  }
  return true;
}
