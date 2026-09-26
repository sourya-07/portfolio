import { useSyncExternalStore } from "react";
import { toggleLabel, type Theme } from "../lib/theme";
import { getShownTheme, pressTheme, subscribeTheme } from "../lib/theme.client";

// Dark mode (phase 6k, K3): the sun/moon pill in the header, left of "Let's talk" (the demo's #themeBtn, body.html; renamed lookBtn/look-pill so ad-block and dark-mode extensions that hide "theme" toggles leave it alone).
// One press flips light and dark (lib/theme.client.ts pressTheme: saved, 600 ms cross-fade, instant under reduced
// motion). Both icons are always in the page; styles/toggle.css shows the one a press gives (moon in light, sun in
// dark) from html[data-theme], so the prerendered HTML is right before React wakes up and nothing mismatches.
// React reads the theme only for the accessible name, through useSyncExternalStore with the server snapshot "light"
// (the prerendered page carries no theme); after hydration it takes the real one. Hidden without JavaScript and for
// any look but Mint (styles/toggle.css).
// theme.client exports are reached only in the browser (wrapped below), as React Router stubs .client modules on the server.

const subscribe = (fn: () => void) => subscribeTheme(fn);
const clientTheme = (): Theme => getShownTheme();
const serverTheme = (): Theme => "light";

export function ThemeToggle() {
  const shown = useSyncExternalStore(subscribe, clientTheme, serverTheme);
  const name = toggleLabel(shown);
  return (
    <button className="pill pill-soft look-pill" id="lookBtn" type="button" aria-label={name} title={name} onClick={() => pressTheme()}>
      <svg className="ti ti-moon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.5 3.2a6.6 6.6 0 0 0 8.3 8.3A8.81 8.81 0 1 1 12.5 3.2Z" />
      </svg>
      <svg className="ti ti-sun" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="3.9" />
        <path d="M12 2.7V5M12 19v2.3M2.7 12H5M19 12h2.3M5.42 5.42l1.63 1.63M16.95 16.95l1.63 1.63M5.42 18.58l1.63-1.63M16.95 7.05l1.63-1.63" />
      </svg>
    </button>
  );
}
