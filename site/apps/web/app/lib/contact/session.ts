import { CONTACT_TRAP_FIELD } from "@portfolio/shared/limits";
import { fetchTicket, mapFieldErrors, pollStatus, postContact, type ApiOptions } from "./api";
import { POLL_EVERY_MS, shouldPoll, type Report } from "./queue";
import type { FieldName } from "../validate";

// The send flow (brief 8 items 2–4), without React: the form ticket, the send with its one silent resend,
// and the status poller. Clock, fetch and timers can be handed in for tests.
//
// Ticket: fetched on the form's first focusin and kept with the time it arrived. A new one is fetched
// before sending when it is older than 90 minutes or the earlier fetch failed. The send is held until the
// ticket is at least 3 s old (the API treats a younger one as a bot), so a fast real visitor is never
// turned away. A 400 on `ticket` (older than 2 hours on the server) → a new ticket and one silent resend.

export const TICKET_MAX_AGE_MS = 90 * 60 * 1000;
/** The API's minimum ticket age is 3 s; the margin covers timer and clock rounding. */
export const TICKET_MIN_AGE_MS = 3000;
const TICKET_MARGIN_MS = 150;

export interface Clock {
  now(): number;
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const realClock: Clock = {
  now: () => performance.now(),
  sleep: (ms, signal) =>
    new Promise((resolve) => {
      if (ms <= 0 || signal?.aborted) return resolve();
      const t = setTimeout(done, ms);
      function done() {
        clearTimeout(t);
        signal?.removeEventListener("abort", done);
        resolve();
      }
      signal?.addEventListener("abort", done, { once: true });
    }),
};

export interface SessionDeps {
  base: string;
  fetch?: typeof fetch;
  clock?: Clock;
}

export class TicketKeeper {
  private value: string | null = null;
  private at = 0;
  private loading: Promise<boolean> | null = null;
  constructor(private readonly deps: SessionDeps) {}

  private get clock(): Clock {
    return this.deps.clock ?? realClock;
  }

  /** Starts a fetch if there is no ticket yet (the form's first focusin). Never throws. */
  prefetch(): void {
    if (!this.value && !this.loading) void this.load();
  }

  /** Fetches a new ticket (shared by overlapping callers). Resolves true when one arrived. */
  load(signal?: AbortSignal): Promise<boolean> {
    this.loading ??= fetchTicket(this.deps.base, { fetch: this.deps.fetch, signal }).then((t) => {
      this.loading = null;
      if (t) {
        this.value = t;
        this.at = this.clock.now();
      }
      return t !== null;
    });
    return this.loading;
  }

  /** A usable ticket: the kept one, or a new one when it is missing, failed or older than 90 minutes. */
  async ready(signal?: AbortSignal): Promise<{ value: string; at: number } | null> {
    if (this.loading) await this.loading;
    if (!this.value || this.clock.now() - this.at > TICKET_MAX_AGE_MS) {
      this.value = null;
      await this.load(signal);
    }
    return this.value ? { value: this.value, at: this.at } : null;
  }

  /** Forgets the kept ticket and fetches a new one (after the API refused it as too old). */
  async renew(signal?: AbortSignal): Promise<{ value: string; at: number } | null> {
    this.value = null;
    return this.ready(signal);
  }

  /** Waits until the ticket fetched at `at` is old enough for the API. */
  hold(at: number, signal?: AbortSignal): Promise<void> {
    return this.clock.sleep(at + TICKET_MIN_AGE_MS + TICKET_MARGIN_MS - this.clock.now(), signal);
  }
}

export interface FormValues {
  name: string;
  email: string;
  message: string;
  /** The hidden trap field's value, sent as it is (a real visitor leaves it empty). */
  trap: string;
}

export type SendOutcome =
  | { kind: "accepted"; id: string; token: string }
  | { kind: "invalid"; fields: Partial<Record<FieldName, string>> }
  | { kind: "failed" }
  | { kind: "aborted" };

/** Sends the form: ticket, hold, POST; one silent resend with a new ticket after a 400 on `ticket`. */
export async function sendMessage(values: FormValues, tickets: TicketKeeper, deps: SessionDeps, signal?: AbortSignal): Promise<SendOutcome> {
  const api: ApiOptions = { fetch: deps.fetch, signal };
  let ticket = await tickets.ready(signal);
  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) return { kind: "aborted" };
    if (!ticket) return { kind: "failed" };
    await tickets.hold(ticket.at, signal);
    if (signal?.aborted) return { kind: "aborted" };
    const r = await postContact(
      deps.base,
      { name: values.name, email: values.email, message: values.message, ticket: ticket.value, [CONTACT_TRAP_FIELD]: values.trap },
      api,
    );
    if (signal?.aborted) return { kind: "aborted" };
    if (r.kind === "accepted") return r;
    if (r.kind === "failed") return r;
    const m = mapFieldErrors(r.errors);
    if (Object.keys(m.fields).length) return { kind: "invalid", fields: m.fields };
    if (m.other || !m.ticket || attempt === 1) return { kind: "failed" };
    ticket = await tickets.renew(signal);
  }
  return { kind: "failed" };
}

/**
 * Polls the status once a second (POLL_EVERY_MS after the 202, then each second after that) until an
 * ending is reported or the 30 s cap. Polls never overlap: a slow answer delays the next poll. Times in
 * the reports are ms since the 202 (`t0`, on the same clock). A 404 before any good answer means the id is
 * unknown: it is reported as `lost` and polling stops. Later errors are skipped (the last good stage stays).
 */
export class StatusPoller {
  private readonly reports: Report[] = [];
  private readonly ctl = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private n = 0;

  constructor(
    private readonly deps: SessionDeps,
    private readonly id: string,
    private readonly token: string,
    private readonly t0: number,
    private readonly onReport: (r: Report, all: readonly Report[]) => void,
  ) {}

  private get clock(): Clock {
    return this.deps.clock ?? realClock;
  }

  start(): void {
    this.schedule();
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.ctl.abort();
  }

  private schedule(): void {
    if (this.ctl.signal.aborted) return;
    const now = this.clock.now() - this.t0;
    // the next whole second after the 202 that is still ahead (a slow poll skips the seconds it took)
    this.n = Math.max(this.n + 1, Math.floor(now / POLL_EVERY_MS) + 1);
    const due = this.n * POLL_EVERY_MS;
    if (!shouldPoll(this.reports, due)) return;
    this.timer = setTimeout(() => void this.poll(), Math.max(0, due - now));
  }

  private async poll(): Promise<void> {
    const r = await pollStatus(this.deps.base, this.id, this.token, { fetch: this.deps.fetch, signal: this.ctl.signal });
    if (this.ctl.signal.aborted) return;
    const at = this.clock.now() - this.t0;
    if (r.kind === "stage") this.push({ at, stage: r.stage });
    else if (r.kind === "missing" && this.reports.length === 0) this.push({ at, stage: "lost" });
    this.schedule();
  }

  private push(r: Report): void {
    this.reports.push(r);
    this.onReport(r, this.reports);
  }
}
