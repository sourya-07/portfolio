import type { LikeState, SiteStats } from "@portfolio/shared/limits";

// The hero counter's state (phase 6j; the web side of phase 7d): the visitor count and the like button.
// No DOM here and nothing that touches `window` at import, so the prerender can import it.
//
// - Nothing is shown until the first `GET /api/stats` answer: the site never shows a made-up number.
// - A press is shown at once (optimistic): the heart fills or empties and the count moves by one. The request follows;
//   only one is on its way at a time. A press while one is on its way is remembered, and when the answer comes the
//   next request (if the visitor changed their mind) goes out. The server's answer is the truth (no storage here).
// - Any failure (network, timeout, 409 visit_first, 429, 403) is silent: the counter goes back to the last good numbers.

export interface CounterState {
  /** The last good numbers from the server, or null before the first answer (the counter stays hidden). */
  server: SiteStats | null;
  /** What the visitor last asked for, while it is not yet the server's `liked`; null when nothing is pending. */
  want: boolean | null;
  /** A like request is on its way. */
  busy: boolean;
}

export type CounterEvent =
  | { type: "stats"; stats: SiteStats }
  | { type: "press" }
  | { type: "sent" }
  | { type: "liked"; state: LikeState; asked?: boolean }
  | { type: "failed" };

export const initialCounter: CounterState = { server: null, want: null, busy: false };

export interface CounterView {
  visitors: number;
  likes: number;
  liked: boolean;
}

/** What the counter shows, or null while it has no numbers yet. */
export function counterView(s: CounterState): CounterView | null {
  if (!s.server) return null;
  const { visitors, likes, liked } = s.server;
  if (s.want === null || s.want === liked) return { visitors, likes, liked };
  return { visitors, likes: Math.max(0, likes + (s.want ? 1 : -1)), liked: s.want };
}

export function reduceCounter(s: CounterState, e: CounterEvent): CounterState {
  switch (e.type) {
    case "stats": {
      const want = s.want !== null && s.want === e.stats.liked && !s.busy ? null : s.want;
      return { ...s, server: e.stats, want };
    }
    case "press": {
      const v = counterView(s);
      return v ? { ...s, want: !v.liked } : s;
    }
    case "sent":
      return { ...s, busy: true };
    case "liked": {
      if (!s.server) return { ...s, busy: false };
      const server = { ...s.server, likes: e.state.likes, liked: e.state.liked };
      // the server answered but did not do what was asked (it ignored the press): accept its answer, never ask again
      // for the same thing, or the counter would repeat the request until the rate limit stops it
      if (e.asked !== undefined && e.state.liked !== e.asked && s.want === e.asked) return { server, busy: false, want: null };
      return { server, busy: false, want: s.want === e.state.liked ? null : s.want };
    }
    case "failed":
      return { ...s, busy: false, want: null };
  }
}

/** The like request to send now (true: like, false: take it back), or null: none is needed or one is on its way. */
export function nextRequest(s: CounterState): boolean | null {
  if (s.busy || !s.server || s.want === null || s.want === s.server.liked) return null;
  return s.want;
}

/** 1284 → "1,284". */
export const fmtCount = (v: number): string => v.toLocaleString("en-US");

/** The count-up: the value shown at `now` for a roll that starts at `t0` and lasts `dur` ms (ease-out cubic, as the demo). */
export function rollValue(target: number, now: number, t0: number, dur = ROLL_MS): number {
  const k = Math.min(1, Math.max(0, (now - t0) / dur));
  return Math.round(target * (1 - Math.pow(1 - k, 3)));
}
export const ROLL_MS = 1200;
/** The roll starts this long after the loader's wipe began (the demo's 1.5 s from the start), or this long after the page started when there is no loader. */
export const ROLL_AFTER_WIPE_MS = 400;
export const ROLL_NO_LOADER_MS = 300;

/** The API as the counter uses it (lib/counterApi.ts in the browser; fakes in the tests). */
export interface CounterApi {
  /** POST /api/visit, once per page load. Resolves when it has finished (or failed). */
  visit: () => Promise<void>;
  stats: () => Promise<SiteStats | null>;
  like: (liked: boolean) => Promise<LikeState | null>;
}

export interface Counter {
  get: () => CounterState;
  subscribe: (fn: () => void) => () => void;
  /** Counts the visit (once per page load) and then reads the numbers. Safe to call again: only the read repeats. */
  load: () => Promise<void>;
  press: () => void;
}

/** The counter: the state above, and the requests it needs, one at a time. */
export function createCounter(api: CounterApi): Counter {
  let state = initialCounter;
  let visit: Promise<void> | null = null;
  /** Like answers taken in so far: a stats read that began before the latest one must not undo it. */
  let likeSeq = 0;
  const subs = new Set<() => void>();
  const set = (e: CounterEvent) => {
    state = reduceCounter(state, e);
    pump();
    subs.forEach((fn) => fn());
  };
  function pump() {
    const want = nextRequest(state);
    if (want === null) return;
    state = reduceCounter(state, { type: "sent" });
    void api.like(want).then(
      (r) => {
        if (r) likeSeq++;
        set(r ? { type: "liked", state: r, asked: want } : { type: "failed" });
      },
      () => set({ type: "failed" }),
    );
  }
  return {
    get: () => state,
    subscribe: (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    load: async () => {
      visit ??= api.visit().catch(() => undefined);
      await visit;
      const seq = likeSeq;
      const stats = await api.stats().catch(() => null);
      if (!stats) return;
      // a like answered while this read was on its way is newer than the read: keep its likes and liked
      const fresh = seq === likeSeq || !state.server ? stats : { ...stats, likes: state.server.likes, liked: state.server.liked };
      set({ type: "stats", stats: fresh });
    },
    press: () => set({ type: "press" }),
  };
}
