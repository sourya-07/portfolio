import { CONTACT, IDENTITY } from "@portfolio/content";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from "react";
import { browserCopyDeps, copyText } from "../lib/copyText";

/** How long the pill says "Copied" (ms). */
export const COPIED_MS = 2000;

const WIDE = "(min-width: 901px)";
const noSubscribe = () => () => {};
const wideQuery = (): MediaQueryList | null => (typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : null);
const subscribeWide = (cb: () => void) => {
  const mq = wideQuery();
  mq?.addEventListener("change", cb);
  return () => mq?.removeEventListener("change", cb);
};

// The email pill (phase 6g idea 6, the demo's emailPill). Without JavaScript it is the plain "Email" mail link.
// With JavaScript one press (click, Enter or Space) copies the address: the label rolls to "Copied" with a tick for
// two seconds and a screen reader hears "Email address copied" (a polite live region). Wide screens keep the word
// with a copy sign (the address is the tooltip), so the five links stay on one row; phones show the address. If the
// browser will not copy, the press opens the mail app as before. Everything that differs from the plain link is
// switched on after mount, so the first render matches the built HTML.
export function EmailPill() {
  const href = `mailto:${IDENTITY.email}`;
  const pill = useRef<HTMLAnchorElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // false in the built HTML and at hydration, true right after: the first render matches the built HTML
  const on = useSyncExternalStore(noSubscribe, () => true, () => false);
  const wide = useSyncExternalStore(subscribeWide, () => wideQuery()?.matches ?? false, () => false);
  const [copied, setCopied] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const press = async () => {
    const ok = await copyText(IDENTITY.email, browserCopyDeps(() => pill.current?.focus({ preventScroll: true })));
    if (!ok) {
      window.location.href = href;
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!on || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void press();
  };
  // it acts as a button, so Space works too (Enter already clicks a link)
  const onKeyDown = (e: KeyboardEvent<HTMLAnchorElement>) => {
    if (!on || e.key !== " ") return;
    e.preventDefault();
    void press();
  };

  return (
    <>
      <a
        className={`pill pill-copy${copied ? " copied" : ""}`}
        id="emailPill"
        href={href}
        ref={pill}
        role={on ? "button" : undefined}
        title={on && wide ? IDENTITY.email : undefined}
        onClick={onClick}
        onKeyDown={onKeyDown}
      >
        <span className="cp-plain">{CONTACT.linkLabels.email}</span>
        <span className="cp-a">
          <span className="cp-word">{CONTACT.linkLabels.email}</span>
          <span className="cp-addr">{IDENTITY.email}</span>
          <svg className="cp-ic" viewBox="0 0 16 16" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8" rx="2" />
            <path d="M10.5 3.2v-.2a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.2" />
          </svg>
        </span>
        <span className="cp-b" aria-hidden="true">
          {CONTACT.copied}
          <svg className="cp-ic" viewBox="0 0 16 16">
            <path d="M2.8 8.6 6.3 12 13.2 4.6" />
          </svg>
        </span>
      </a>
      <span className="vh" id="copyLive" role="status" aria-live="polite">
        {copied ? CONTACT.live.copiedAnnounce : ""}
      </span>
    </>
  );
}
