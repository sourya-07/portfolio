import { STEPS, stepNo } from "@portfolio/content";
import { useCallback, useEffect, useRef, useState } from "react";
import { startHeaderHide } from "../lib/headerHide.client";
import { ThemeToggle } from "./ThemeToggle";

const CLOSE_MS = 420;

// Header and menu card. Behaviour is the demo's setMenu() (app.js): opening adds `open`;
// closing removes it, adds `closing`, and drops `closing` after 420 ms. Added for access:
// keyboard-opened focus goes to the first link, Escape returns focus to the button.
// The header slides up out of view on scroll down and back on a small scroll up (brief 6f;
// lib/headerHide.client.ts); it stays while the menu is open or closing (so the falling card does not ride
// up with it) and while focus is inside it.
// `base` is "" on the home page and "/" on other pages, so the menu links reach the home sections from there.
// Phase 6g idea 3: the rows are the page's eight steps, numbered (the first, "Hello", is new); on the home page
// lib/rail.client.ts marks the row of the section the visitor is in with aria-current="location".
export function Header({ base = "" }: { base?: string }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const card = useRef<HTMLElement>(null);
  const top = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const openRef = useRef(false);
  const closingRef = useRef(false); // the close animation is playing (kept with `closing`, for the header hide)
  const focusFirst = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setMenu = useCallback((next: boolean) => {
    if (next) {
      clearTimeout(timer.current);
      closingRef.current = false;
      setClosing(false);
      openRef.current = true;
      setOpen(true);
    } else if (openRef.current) {
      openRef.current = false;
      setOpen(false);
      closingRef.current = true;
      setClosing(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        closingRef.current = false;
        setClosing(false);
      }, CLOSE_MS);
    }
  }, []);

  useEffect(() => {
    if (open && focusFirst.current) {
      focusFirst.current = false;
      card.current?.querySelector("a")?.focus();
    }
  }, [open]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest("#menuCard, #menuBtn")) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openRef.current) {
        setMenu(false);
        button.current?.focus();
      } else if (e.key === "Tab" && openRef.current && top.current) {
        // trap: Tab cycles the button and the rows while the card is open (brief 9b item 5)
        const set: HTMLElement[] = [...(button.current ? [button.current] : []), ...(card.current?.querySelectorAll("a") ?? [])];
        const first = set[0];
        const last = set[set.length - 1];
        const at = document.activeElement;
        if (!at || !set.includes(at as HTMLElement)) {
          e.preventDefault();
          first?.focus();
        } else if (e.shiftKey && at === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && at === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      clearTimeout(timer.current);
    };
  }, [setMenu]);

  useEffect(() => (top.current ? startHeaderHide(top.current, () => openRef.current || closingRef.current) : undefined), []);

  const cardClass = `menu-card${open ? " open" : ""}${closing ? " closing" : ""}`;

  return (
    <header className="top" ref={top}>
      <a className="mark" href={`${base}#hello`}>
        Sourya
      </a>
      <div className="top-actions">
        {/* phase 6k: the sun/moon pill, left of "Let's talk"; it hides with the header like the other two */}
        <ThemeToggle />
        <a className="pill pill-ink" href={`${base}#contact`}>
          Let's talk <span className="dot"></span>
        </a>
        <button
          className="pill pill-soft"
          id="menuBtn"
          ref={button}
          aria-expanded={open}
          aria-controls="menuCard"
          onClick={(e) => {
            // detail 0 means the click came from the keyboard
            if (!openRef.current && e.detail === 0) focusFirst.current = true;
            setMenu(!openRef.current);
          }}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav
          className={cardClass}
          id="menuCard"
          ref={card}
          aria-label="Sections"
          onClick={(e) => {
            if ((e.target as Element).closest("a")) {
              setMenu(false);
              // the row is about to turn hidden, which would drop focus to the page; the Menu button holds it
              // (on the home page the scroll module then moves focus to the section, which runs after this)
              button.current?.focus({ preventScroll: true });
            }
          }}
        >
          {STEPS.map((st, i) => (
            <a key={st.id} href={`${base}#${st.id}`} className={st.id === "contact" ? "menu-talk" : undefined} data-step={i}>
              <span className="menu-no" aria-hidden="true">
                {stepNo(i)}
              </span>
              {st.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
