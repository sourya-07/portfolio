import type { ContactStage } from "@portfolio/shared/limits";

// The live tracker's stage queue (PLAN 5.2 "What the tracker shows" and its client rules; brief 8 item 4).
// A pure function of what the status polls reported and the time: no timers, no DOM.
//
// - Received is shown at once: the 202 itself proves the message row exists.
// - Stages are shown in order, each for at least MIN_STAGE_MS, and never one the server did not report.
//   Sending is shown when a poll returned it, or when a poll returned `sent` or `saved` (both rows were
//   claimed by the worker first, so Sending really happened; a saved row's retries then ran out). `delayed`
//   never implies Sending (a capped row is never claimed). A `received` after a later stage is ignored: the tracker never steps back.
// - The delayed text is shown for `delayed`, for `received` reported for more than 20 s, for `sending`
//   reported for more than 30 s, and at the 30 s poll cap when no `sent` came (honest: the message is stored).
// - `sent`, `saved` and `lost` (the first status poll answered 404) end the queue.
// Times are in ms since the 202 arrived.

export const MIN_STAGE_MS = 700;
export const POLL_EVERY_MS = 1000;
export const POLL_CAP_MS = 30_000;
export const RECEIVED_DELAYED_MS = 20_000;
export const SENDING_DELAYED_MS = 30_000;

/** What the tracker can show: an API stage, or `lost` (the id was unknown on the first poll). */
export type TrackerStage = ContactStage | "lost";
/** The demo's setStage(i): 0 Received, 1 Sending, 2 Sent. */
export type Step = 0 | 1 | 2;

/** One good status poll: when its answer arrived and what it said. */
export interface Report {
  at: number;
  stage: TrackerStage;
}

export interface QueueItem {
  stage: TrackerStage;
  /** When the stage became known (a poll answer, or the time a delayed rule fired). */
  at: number;
  /** When the tracker shows it: max(at, previous show + MIN_STAGE_MS). */
  show: number;
}

export interface TrackerView {
  stage: TrackerStage;
  /** The progress step lit for this stage (delayed, saved and lost keep the step reached so far). */
  step: Step;
  /** When the current stage began to show. */
  since: number;
  /** The next time the view may change by itself (a queued stage or a delayed rule), or null. */
  wake: number | null;
  /** The queue has ended (sent, saved or lost): nothing more will be shown. */
  final: boolean;
}

const TERMINAL: ReadonlySet<TrackerStage> = new Set<TrackerStage>(["sent", "saved", "lost"]);
const STEP: Partial<Record<TrackerStage, Step>> = { received: 0, sending: 1, sent: 2 };

export const isTerminal = (s: TrackerStage): boolean => TERMINAL.has(s);

/** Reports sorted by time (stable, so two answers at the same ms keep their order). */
function sorted(reports: readonly Report[]): Report[] {
  return reports.map((r, i) => ({ r, i })).sort((a, b) => a.r.at - b.r.at || a.i - b.i).map((x) => x.r);
}

/** The delayed rules as events: each one fires at a fixed time when its condition held until then. */
function ruleEvents(reports: readonly Report[]): Report[] {
  const out: Report[] = [];
  // received for more than 20 s: nothing beyond received was reported by then
  if (!reports.some((r) => r.stage !== "received" && r.at <= RECEIVED_DELAYED_MS)) out.push({ at: RECEIVED_DELAYED_MS, stage: "delayed" });
  // the poll cap with no ending (sent, saved or lost) by then
  if (!reports.some((r) => isTerminal(r.stage) && r.at <= POLL_CAP_MS)) out.push({ at: POLL_CAP_MS, stage: "delayed" });
  // sending for more than 30 s: from each move into sending, if nothing else was reported within 30 s
  let prev: TrackerStage = "received";
  reports.forEach((r, i) => {
    if (r.stage === "sending" && prev !== "sending") {
      const until = r.at + SENDING_DELAYED_MS;
      const moved = reports.slice(i + 1).some((n) => n.stage !== "sending" && n.at <= until);
      if (!moved) out.push({ at: until, stage: "delayed" });
    }
    prev = r.stage;
  });
  return out;
}

/** When the latest run of `sending` reports began, if the latest report is still `sending`; else null. */
function latestMoveIntoSending(reports: readonly Report[]): number | null {
  let since: number | null = null;
  let prev: TrackerStage = "received";
  for (const r of reports) {
    if (r.stage === "sending" && prev !== "sending") since = r.at;
    else if (r.stage !== "sending") since = null;
    prev = r.stage;
  }
  return since;
}

/** The ordered list of stages the tracker shows (up to `now`), each with its show time. */
export function trackerQueue(reports: readonly Report[], now: number): QueueItem[] {
  const known = sorted(reports.filter((r) => r.at <= now));
  // rule events go after a report at the same time, so a real answer wins a tie
  const events = sorted([...known, ...ruleEvents(known).filter((e) => e.at <= now)]);
  const items: { stage: TrackerStage; at: number }[] = [{ stage: "received", at: 0 }];
  for (const e of events) {
    const last = items[items.length - 1]!.stage;
    if (isTerminal(last)) break;
    if (e.stage === "received" || e.stage === last) continue;
    if ((e.stage === "sent" || e.stage === "saved") && !items.some((x) => x.stage === "sending")) items.push({ stage: "sending", at: e.at });
    items.push({ stage: e.stage, at: e.at });
  }
  let show = 0;
  return items.map((x, i) => {
    show = i === 0 ? 0 : Math.max(x.at, show + MIN_STAGE_MS);
    return { ...x, show };
  });
}

/** What the tracker shows at `now`. */
export function trackerView(reports: readonly Report[], now: number): TrackerView {
  const items = trackerQueue(reports, now);
  let cur = 0;
  while (cur + 1 < items.length && items[cur + 1]!.show <= now) cur++;
  const item = items[cur]!;
  let step: Step = 0;
  for (let i = 0; i <= cur; i++) step = Math.max(step, STEP[items[i]!.stage] ?? 0) as Step;
  const final = isTerminal(item.stage);
  const queued = items[cur + 1]?.show ?? null;
  // a delayed rule that has not fired yet may still change the view
  const rules = final ? [] : [RECEIVED_DELAYED_MS, POLL_CAP_MS].filter((t) => t > now);
  // the sending rule's own deadline: 30 s after the latest move into sending (not after the latest sending poll)
  const sendingSince = latestMoveIntoSending(sorted(reports.filter((r) => r.at <= now)));
  if (!final && sendingSince !== null && sendingSince + SENDING_DELAYED_MS > now) rules.push(sendingSince + SENDING_DELAYED_MS);
  const wakes = [...(queued !== null ? [queued] : []), ...rules];
  return { stage: item.stage, step, since: item.show, wake: wakes.length ? Math.min(...wakes) : null, final };
}

/** Polling goes on until an ending is reported or the 30 s cap. */
export function shouldPoll(reports: readonly Report[], now: number): boolean {
  return now < POLL_CAP_MS && !reports.some((r) => isTerminal(r.stage));
}
