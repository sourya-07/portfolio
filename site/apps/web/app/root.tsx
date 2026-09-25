import { useEffect } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from "react-router";
import type { Route } from "./+types/root";
import { Cursor } from "./components/Cursor";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Loader } from "./components/Loader";
import { darkTopTick } from "./lib/darkTop.client";
import { initEnv } from "./lib/env.client";
import { FLAGS_SCRIPT } from "./lib/headScript";
import { registerTick, startLoop } from "./lib/loop.client";
import { afterRestore, initScroll, resetScroll, setHashNavigator } from "./lib/scroll.client";
import { THEME_COLOR } from "./lib/theme";
import { startTheme } from "./lib/theme.client";
import { ensureHeadFlags } from "./lib/headFlags.client";
import { useClientLayoutEffect } from "./lib/useClientLayoutEffect";
import "./app.css";

const FONT_URL = "/fonts/figtree-latin-wght-normal.woff2";

export const links: Route.LinksFunction = () => [
  { rel: "preload", href: FONT_URL, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
  // phase 9b: the job-token mark in the Mint look (made by scripts/share-images.mjs into public/)
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "icon", href: "/favicon-32.png", type: "image/png", sizes: "32x32" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "manifest", href: "/site.webmanifest" },
];

export const meta: Route.MetaFunction = () => [
  { title: "Sourya" },
  { name: "description", content: "Sourya builds AI, backend systems and automation." },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-look="mint" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {/* phase 9b: the ground (--ground), the colour of the browser bar. Phase 6k: one fixed tag per device setting
            (right without JavaScript; React never sees them change). The head script adds a third tag without media,
            first in <head>, for the theme actually shown, and the theme controller keeps only that one in step. */}
        <meta name="theme-color" media="(prefers-color-scheme: light)" content={THEME_COLOR.light} />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content={THEME_COLOR.dark} />
        {/* the one inline script (lib/headScript.ts): theme, flags, layout mode; hashed into the CSP at build */}
        <script dangerouslySetInnerHTML={{ __html: FLAGS_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        {/* Default key (location.key): Back/Forward restore each entry's own spot; a fresh visit to
            "/#projects" (the project page's Back link) has no saved spot, so it lands on #projects. */}
        <ScrollRestoration />
        <ScrollSync />
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Rendered after <ScrollRestoration>, so its layout effect runs right after React Router has
 * scrolled for a new location: Lenis re-measures the new page and takes the restored position,
 * and the scroll speed starts at 0 (no lean spike on arrival).
 */
function ScrollSync() {
  const { key } = useLocation();
  useClientLayoutEffect(() => {
    afterRestore();
  }, [key]);
  return null;
}

export default function App() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const base = pathname === "/" ? "" : "/";
  // One scroll module and one frame loop for the whole visit (app/lib/scroll.client.ts, loop.client.ts).
  useEffect(() => {
    // the head script may have been stopped by an extension: put back the flags the page needs (headFlags.client.ts)
    ensureHeadFlags();
    initEnv();
    const stopScroll = initScroll();
    const stopLoop = startLoop();
    const offDarkTop = registerTick(darkTopTick);
    // phase 6k: the theme controller (the head script has already set the theme; this follows the device, other
    // tabs and the back/forward cache, and does the sun/moon pill's flips)
    const stopTheme = startTheme();
    return () => {
      stopTheme();
      offDarkTop();
      stopLoop();
      stopScroll();
    };
  }, []);
  // In-page links push their hash through the router, so the entry has a key and a saved spot
  // (Back returns to where the visitor was). The scroll module glides; React Router's own jump is undone there.
  useEffect(
    () =>
      setHashNavigator((hash) =>
        navigate({ pathname: location.pathname, search: location.search, hash }, { preventScrollReset: true, flushSync: true }),
      ),
    [navigate],
  );
  // Route changes: <ScrollRestoration> (in Layout, after this component) owns the scroll. Its layout
  // effect runs after this one in the same commit, so Lenis drops any glide first and then simply
  // follows the position React Router sets (top of a project page, #projects, or the saved spot on Back).
  useClientLayoutEffect(() => {
    resetScroll();
  }, [key]);
  return (
    <>
      <a className="skip pill pill-ink" href="#main">
        Skip to content
      </a>
      {pathname === "/" && <Loader />}
      {!pathname.startsWith("/work/") && <Header base={base} />}
      <Outlet />
      <Footer base={base} />
      <Cursor />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let heading = "Something went wrong";
  let detail = "An unexpected error occurred.";
  if (isRouteErrorResponse(error)) {
    heading = error.status === 404 ? "Page not found" : `Error ${error.status}`;
    detail = error.status === 404 ? "There is nothing at this address." : error.statusText;
  }
  return (
    <main id="main" tabIndex={-1} className="work-page">
      <div className="overlay-in">
        <h1 className="h-xl">{heading}</h1>
        <p>{detail}</p>
      </div>
    </main>
  );
}
