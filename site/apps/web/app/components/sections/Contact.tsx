import { CONTACT, IDENTITY, STEP_TOTAL, stepOf } from "@portfolio/content";
import { CONTACT_LIMITS as LIM, CONTACT_TRAP_FIELD, CONTACT_UNSUPPORTED_MESSAGE } from "@portfolio/shared/limits";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { cheer } from "../../lib/cheer";
import { apiBase } from "../../lib/contact/api";
import { buildMailto } from "../../lib/contact/mailto";
import { EmailPill } from "../EmailPill";
import { StepNo } from "../StepNo";
import { trackerView, type Report, type Step, type TrackerStage } from "../../lib/contact/queue";
import { realClock, sendMessage, StatusPoller, TicketKeeper, type SessionDeps } from "../../lib/contact/session";
import { getEnv } from "../../lib/env.client";
import { getLenis } from "../../lib/scroll.client";
import { stageStore } from "../../lib/store";
import { badField, FIELDS, unsupportedField, validate, type FieldName } from "../../lib/validate";

// The contact form, wired to the API, and the live tracker (brief 8; PLAN 2.2 and 5.2). The form, its
// words and the tracker's visuals are the demo's (design/demo/src/app.js, the submit handler and setStage).
// - Validation on submit as the demo (red border, error line, focus the first bad field), cleared as the
//   visitor fixes a field. The limits are the API's (packages/shared).
// - Send: ticket, hold, POST with the API wake-time timeout (90 s by default: a sleeping free host takes about a
//   minute to answer; the button shows "Sending" meanwhile) (lib/contact/session.ts). A failure keeps the form filled
//   and offers a filled-in mailto link. Field errors from the API show on their fields.
// - Tracker: polls the status once a second for at most 30 s; what is shown comes from the stage queue
//   (lib/contact/queue.ts). Only stage changes are announced (aria-live polite). Sent → the stage's cheer().
// - The shown stage also goes to the store (`mail`), where the 3D stage turns the message into a token.
//   Nothing here waits for the 3D stage.
// - The card switches between the form and the tracker as the demo (display), and its height animates from
//   the old to the new over 500 ms (--ease-a), so nothing below it jumps; instant under reduced motion.
// - Security (phase 9c F1): the form is method="post" with action="#" and its Send button is disabled until
//   the component has mounted, so a press before the script is ready (or with JavaScript off) sends nothing
//   and never puts the fields in a URL; the static host's CSP adds form-action 'none'. Without JavaScript a
//   <noscript> line points to email. The tracker's fill and token move by data-step / data-stage (styles/contact.css),
//   never by a style attribute, so the CSP needs no 'unsafe-inline' for styles.

type Errors = Record<FieldName, string | null>;
const NO_ERRORS: Errors = { name: null, email: null, message: null };
const CARD_MS = 500;
const CARD_EASE = "cubic-bezier(0.4, 0, 0.1, 1)";

/** Reduced motion: the env flags once the client has started, else the media query (or nothing on the server). */
function reducedMotion(): boolean {
  const env = getEnv();
  if (env) return env.reducedMotion;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface Shown {
  stage: TrackerStage;
  step: Step;
}
interface Sent {
  name: string;
  email: string;
  mailto: string;
}

const noSubscribe = () => () => {};

/** Counts sends during the visit, so the 3D token knows a new message from the last one. */
let mailSeq = 0;

function text(d: FormData, k: string): string {
  const v = d.get(k);
  return typeof v === "string" ? v : "";
}

/** "Thank you, {name}. I will reply to {email}." as text nodes (never HTML). */
function fill(template: string, values: Record<string, string>): ReactNode[] {
  return template.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? (values[part] ?? "") : part));
}

export function Contact() {
  const [errors, setErrors] = useState<Errors>(NO_ERRORS);
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  /** False in the server HTML and during hydration, true once the client renders: Send stays disabled until the submit handler is attached. */
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  /** The card's height just before it switches (form ↔ tracker), for the height animation. */
  const cardFrom = useRef<number | null>(null);
  const live = useRef({
    deps: null as SessionDeps | null,
    tickets: null as TicketKeeper | null,
    send: null as AbortController | null,
    poller: null as StatusPoller | null,
    wake: undefined as ReturnType<typeof setTimeout> | undefined,
    t0: 0,
    reports: [] as readonly Report[],
    seq: 0,
    focusName: false,
    wasShown: false,
  });

  const session = () => {
    const L = live.current;
    L.deps ??= { base: apiBase() };
    L.tickets ??= new TicketKeeper(L.deps);
    return { deps: L.deps, tickets: L.tickets };
  };

  function stopTracking() {
    const L = live.current;
    L.poller?.stop();
    L.poller = null;
    clearTimeout(L.wake);
    L.wake = undefined;
  }

  /** Re-reads the stage queue now and wakes again when it may change by itself. */
  function evaluate() {
    const L = live.current;
    const now = realClock.now() - L.t0;
    const v = trackerView(L.reports, now);
    clearTimeout(L.wake);
    L.wake = v.wake === null ? undefined : setTimeout(evaluate, Math.max(0, v.wake - now) + 5);
    setShown((prev) => (prev && prev.stage === v.stage && prev.step === v.step ? prev : { stage: v.stage, step: v.step }));
  }

  // leaving the page stops every request and timer, and takes the 3D token away
  useEffect(
    () => () => {
      live.current.send?.abort();
      stopTracking();
      stageStore.setState({ mail: null });
    },
    [],
  );

  // each shown stage goes to the 3D stage once; Sent also cheers
  useEffect(() => {
    if (!shown) {
      if (stageStore.getState().mail) stageStore.setState({ mail: null });
      return;
    }
    stageStore.setState({ mail: { seq: live.current.seq, stage: shown.stage, step: shown.step } });
    if (shown.stage === "sent") cheer();
  }, [shown]);

  const trackerOn = shown !== null;

  // the card's height: from the height it had before the switch to its new one
  useLayoutEffect(() => {
    const card = cardRef.current;
    const from = cardFrom.current;
    cardFrom.current = null;
    if (!card || from === null || reducedMotion() || typeof card.animate !== "function") return;
    const to = card.offsetHeight;
    if (Math.abs(to - from) < 1) return;
    card.style.overflow = "hidden";
    const anim = card.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: CARD_MS, easing: CARD_EASE });
    const done = () => {
      card.style.overflow = "";
    };
    anim.onfinish = done;
    anim.oncancel = done;
    return () => anim.cancel();
  }, [trackerOn]);

  // focus: the tracker title when the tracker appears; the name field after "Send another"
  useEffect(() => {
    const L = live.current;
    if (trackerOn && !L.wasShown) {
      const t = titleRef.current;
      if (t) {
        t.focus({ preventScroll: true });
        const r = t.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) {
          // the title out of view: bring it in, through Lenis on the pinned layout (a native scroll would be undone by its glide)
          const lenis = getLenis();
          const margin = 24;
          const by = r.top < 0 ? r.top - margin : r.bottom - window.innerHeight + margin;
          if (lenis) lenis.scrollTo(window.scrollY + by, { immediate: true });
          else t.scrollIntoView({ block: "nearest" });
        }
      }
    }
    if (!trackerOn && L.focusName) {
      L.focusName = false;
      nameRef.current?.focus();
    }
    L.wasShown = trackerOn;
  }, [trackerOn]);

  function startTracker(values: { name: string; email: string; message: string }, id: string, token: string) {
    const L = live.current;
    stopTracking();
    cardFrom.current = cardRef.current?.offsetHeight ?? null;
    L.seq = ++mailSeq;
    L.t0 = realClock.now();
    L.reports = [];
    setSent({ name: values.name.trim(), email: values.email.trim(), mailto: buildMailto(IDENTITY.email, values) });
    // the token stays inside the poller (memory only)
    L.poller = new StatusPoller(session().deps, id, token, L.t0, (_r, all) => {
      L.reports = [...all];
      evaluate();
    });
    L.poller.start();
    evaluate();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const d = new FormData(form);
    const values = { name: text(d, "name"), email: text(d, "email"), message: text(d, "message") };
    const bad = validate(values);
    const errOf = (k: FieldName) => (bad[k] ? (unsupportedField(k, values[k]) ? CONTACT_UNSUPPORTED_MESSAGE : "") : null);
    setErrors({ name: errOf("name"), email: errOf("email"), message: errOf("message") });
    const first = FIELDS.find((k) => bad[k]);
    if (first) {
      (form.elements.namedItem(first) as HTMLElement | null)?.focus();
      return;
    }
    setFallback(null);
    setBusy(true);
    const L = live.current;
    const ctl = new AbortController();
    L.send = ctl;
    const { deps, tickets } = session();
    const out = await sendMessage({ ...values, trap: text(d, CONTACT_TRAP_FIELD) }, tickets, deps, ctl.signal);
    if (ctl.signal.aborted || out.kind === "aborted") return;
    L.send = null;
    setBusy(false);
    if (out.kind === "accepted") {
      startTracker(values, out.id, out.token);
    } else if (out.kind === "invalid") {
      const next: Errors = { name: null, email: null, message: null };
      for (const k of FIELDS) if (out.fields[k] !== undefined) next[k] = out.fields[k] ?? "";
      setErrors(next);
      const f = FIELDS.find((k) => next[k] !== null);
      if (f) (form.elements.namedItem(f) as HTMLElement | null)?.focus();
    } else {
      setFallback(buildMailto(IDENTITY.email, values));
    }
  }

  /** Clears a field's error as soon as its value is good. */
  function onInput(e: FormEvent<HTMLFormElement>) {
    const t = e.target as HTMLInputElement | HTMLTextAreaElement;
    const k = t.name as FieldName;
    if (FIELDS.includes(k) && errors[k] !== null && !badField(k, t.value)) setErrors((p) => ({ ...p, [k]: null }));
  }

  function again() {
    stopTracking();
    cardFrom.current = cardRef.current?.offsetHeight ?? null;
    const L = live.current;
    L.reports = [];
    L.focusName = true;
    formRef.current?.reset();
    setErrors(NO_ERRORS);
    setFallback(null);
    setSent(null);
    setShown(null);
  }

  const L = CONTACT.labels;
  const E = CONTACT.errors;
  const T = CONTACT.tracker;
  const V = CONTACT.live;
  const field = (k: FieldName) => ({
    "aria-invalid": errors[k] !== null,
    "aria-describedby": errors[k] !== null ? `err-${k}` : undefined,
  });
  const cls = (k: FieldName) => (errors[k] !== null ? "field bad" : "field");
  const errText = (k: FieldName) => errors[k] || E[k];

  const stage = shown?.stage ?? "received";
  const step: Step = shown?.step ?? 0;
  const title =
    stage === "sent" ? T.sentTitle : stage === "delayed" ? T.delayedTitle : stage === "saved" ? T.savedTitle : stage === "lost" ? V.fallback : T.title;
  let msg: ReactNode = null;
  if (shown && sent) {
    if (stage === "received") msg = T.received;
    else if (stage === "sending") msg = T.sending;
    else if (stage === "sent") msg = fill(T.sent, { name: sent.name, email: sent.email });
    else if (stage === "delayed") msg = T.delayed;
    else if (stage === "saved")
      msg = (
        <>
          {T.savedBefore}
          <a href={sent.mailto}>{T.savedLink}</a>
          {T.savedAfter}
        </>
      );
    else
      msg = (
        <>
          <a href={sent.mailto}>{V.fallbackLink}</a>.
        </>
      );
  }

  return (
    <section className="contact" id="contact">
      <div className="step-host">
        <StepNo n={stepOf("contact")} total={STEP_TOTAL} className="up" />
        <h2 className="h-xl">
          {CONTACT.heading[0]}
          <br />
          {CONTACT.heading[1]}
        </h2>
        <p className="contact-sub">{CONTACT.sub}</p>
        <div className="contact-links">
          <EmailPill />
          {(["github", "linkedin", "codechef", "leetcode"] as const).map((k) => (
            <a className="pill" href={IDENTITY.links[k]} target="_blank" rel="noopener noreferrer" key={k}>
              {CONTACT.linkLabels[k]}
            </a>
          ))}
        </div>
      </div>
      <div className={trackerOn ? "form-card sent" : "form-card"} id="formCard" ref={cardRef}>
        <form id="contactForm" ref={formRef} method="post" action="#" noValidate onSubmit={(e) => void submit(e)} onInput={onInput} onFocus={() => session().tickets.prefetch()} inert={trackerOn}>
          <label className={cls("name")} id="f-name">
            <span>{L.name}</span>
            <input name="name" ref={nameRef} autoComplete="name" maxLength={LIM.name.max} {...field("name")} />
            <span className="err" id="err-name" role="alert">
              {errText("name")}
            </span>
          </label>
          <label className={cls("email")} id="f-email">
            <span>{L.email}</span>
            <input name="email" type="email" autoComplete="email" maxLength={LIM.email.max} {...field("email")} />
            <span className="err" id="err-email" role="alert">
              {errText("email")}
            </span>
          </label>
          <label className={cls("message")} id="f-message">
            <span>{L.message}</span>
            <textarea name="message" maxLength={LIM.message.max} {...field("message")}></textarea>
            <span className="err" id="err-message" role="alert">
              {errText("message")}
            </span>
          </label>
          {/* the trap: bots fill every field; people never see or reach this one */}
          <div className="trap" aria-hidden="true">
            <input name={CONTACT_TRAP_FIELD} type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" defaultValue="" />
          </div>
          <div className="form-foot">
            <p className="privacy">{CONTACT.privacy}</p>
            <button className={busy ? "pill pill-accent sending" : "pill pill-accent"} type="submit" disabled={!ready} aria-disabled={busy || undefined}>
              {busy ? V.sending : CONTACT.send} <span className="dot"></span>
            </button>
          </div>
          <noscript>
            <p className="form-noscript">
              {CONTACT.noscript.before}
              <a href={`mailto:${IDENTITY.email}`}>{CONTACT.noscript.link}</a>
              {CONTACT.noscript.after}
            </p>
          </noscript>
          <p className="form-fail" aria-live="polite">
            {fallback && (
              <>
                {V.fallback} <a href={fallback}>{V.fallbackLink}</a>.
              </>
            )}
          </p>
        </form>
        <div className="tracker" id="tracker" aria-live="polite" data-stage={shown?.stage ?? ""} data-step={step} inert={!trackerOn}>
          <h3 id="trackerTitle" ref={titleRef} tabIndex={-1}>
            {title}
          </h3>
          <div className="tracker-line">
            <div className="tracker-fill" id="trackerFill"></div>
            <div className="tracker-token" id="trackerToken"></div>
          </div>
          <ol className="tracker-steps" id="trackerSteps">
            {T.steps.map((s, k) => (
              <li key={s} className={shown && stage !== "lost" && k <= step ? "on" : undefined}>
                {s}
              </li>
            ))}
          </ol>
          <p className="tracker-msg" id="trackerMsg">
            {msg}
          </p>
          <button className="pill pill-accent" id="againBtn" type="button" onClick={again}>
            {CONTACT.again}
          </button>
        </div>
      </div>
    </section>
  );
}
