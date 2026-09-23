// The worker loop (PLAN.md section 5.2 steps 2, 7, 9 and 10), in one of two modes.
//
// listen: it wakes on LISTEN email_outbox (a direct pg.Client, not the pool: a pooled connection can be
// handed back and lose the subscription) and on a timer every 30 seconds, and then drains: claim, send,
// repeat until nothing is claimable.
//
// inline (WORKER_MODE=inline, for hosts that sleep and databases that scale to zero): no LISTEN connection
// and no timer, so nothing keeps the host or the database awake. The server calls kick() after a message is
// committed (the mail goes at once), and nudge() after other requests: at most once per `nudgeEveryMs` that
// runs the same housekeeping and drain a timer tick would, so a row waiting out its backoff (or held by a
// cap) goes on the first request after it is due. start() runs one tick, for rows a previous run left.
// Each timer tick (and start) first runs the housekeeping: the sweep of stuck rows and, once a day,
// retention. Only one drain runs at a time in the process; a wake-up during a drain makes it run once
// more afterwards. stop() stops claiming, lets the current send finish, and closes the LISTEN connection.
import pg from "pg";
import type { Caps, MailConfig } from "../config.ts";
import { isSendingPaused } from "../health-state.ts";
import { errorFields, type Logger } from "../logger.ts";
import type { Mailer } from "../mail/transport.ts";
import { claimNext } from "./claim.ts";
import { housekeeping } from "./maintenance.ts";
import { CONFIG_RETRY_SECONDS, sendClaimed } from "./send.ts";

export const OUTBOX_CHANNEL = "email_outbox";
export const TICK_MS = 30_000;

export type WorkerOptions = {
  /** For claims and finishes. */
  pool: pg.Pool;
  /** listen (default): LISTEN plus a timer. inline: no LISTEN, no timer; the server calls kick() and nudge(). */
  mode?: "listen" | "inline";
  /** For the direct LISTEN connection (listen mode only). */
  listenConnectionString?: string;
  mailer: Mailer;
  mail: Pick<MailConfig, "from" | "ownerEmail">;
  logger: Logger;
  /** VISITOR_ACK. While off, visitor_ack rows are never claimed and the sweep cancels them. */
  visitorAck: boolean;
  /** CAP_OWNER_24H and CAP_ACK_24H. */
  caps: Caps;
  /** RETENTION_MONTHS. */
  retentionMonths: number;
  tickMs?: number;
  /** inline mode: nudge() runs a tick at most this often (default: the listen mode's timer interval). */
  nudgeEveryMs?: number;
  /** While sending is paused, try again after this long. */
  pauseRetryMs?: number;
  /** LISTEN reconnect backoff: starts here and doubles up to `reconnectMaxMs`. */
  reconnectInitialMs?: number;
  reconnectMaxMs?: number;
  now?: () => number;
};

export type Worker = {
  /**
   * listen: connect LISTEN (retrying in the background if it fails), start the timer and tick once.
   * inline: one tick (resolves when it is over).
   */
  start(): Promise<void>;
  /** Stop claiming, wait for the current send, close the LISTEN connection. */
  stop(): Promise<void>;
  /** Drain now (or once more after the running drain). Resolves when the drain is over. */
  drain(): Promise<void>;
  /** What the timer does: housekeeping (sweep, retention when due), then drain. */
  tick(): Promise<void>;
  /** True while the LISTEN connection is up. */
  listening(): boolean;
  /** Drain now, after a message was committed. Never rejects (failures are logged). */
  kick(): Promise<void>;
  /** A tick, unless one started less than `nudgeEveryMs` ago. Never rejects (failures are logged). */
  nudge(): Promise<void>;
};

export function createWorker(options: WorkerOptions): Worker {
  const { pool, logger } = options;
  const mode = options.mode ?? "listen";
  const tickMs = options.tickMs ?? TICK_MS;
  const nudgeEveryMs = options.nudgeEveryMs ?? TICK_MS;
  if (mode === "listen" && !options.listenConnectionString) throw new Error("listen mode needs listenConnectionString");
  const pauseRetryMs = options.pauseRetryMs ?? CONFIG_RETRY_SECONDS * 1000;
  const reconnectInitialMs = options.reconnectInitialMs ?? 1_000;
  const reconnectMaxMs = options.reconnectMaxMs ?? 30_000;
  const now = options.now ?? Date.now;
  const sendDeps = { pool, mailer: options.mailer, mail: options.mail, logger };
  const housekeepingOptions = { visitorAck: options.visitorAck, retentionMonths: options.retentionMonths };
  // A switched-off acknowledgement has no allowance: such rows are held until the sweep cancels them.
  const caps: Caps = { ownerNotify: options.caps.ownerNotify, visitorAck: options.visitorAck ? options.caps.visitorAck : 0 };

  let stopping = false;
  let started = false;
  /** When the last tick started (inline mode throttles nudge() by it). */
  let lastTickAt = -Infinity;
  let timer: NodeJS.Timeout | undefined;
  let running: Promise<void> | undefined;
  let rerun = false;
  let ticking: Promise<void> | undefined;
  /** While paused, no claim before this time. */
  let pausedUntil = 0;

  let listener: pg.Client | undefined;
  let connecting: Promise<void> | undefined;
  let reconnectTimer: NodeJS.Timeout | undefined;
  let reconnectDelay = reconnectInitialMs;

  async function drainOnce(): Promise<void> {
    while (!stopping) {
      if (isSendingPaused() && now() < pausedUntil) return;
      // While paused, this pass is the single probe: whatever its outcome, the next one waits the full interval
      // (a probe that fails for another reason, e.g. a refused connection, must not open the gate for the rest).
      const probing = isSendingPaused();
      if (probing) pausedUntil = now() + pauseRetryMs;
      let row;
      try {
        row = await claimNext(pool, caps);
      } catch (err) {
        logger.error(errorFields(err), "claim failed; the timer will try again");
        return;
      }
      if (!row) return;
      try {
        const outcome = await sendClaimed(sendDeps, row);
        if (outcome.result === "paused") {
          pausedUntil = now() + pauseRetryMs;
          return;
        }
        if (probing && isSendingPaused()) return; // the probe did not clear the pause: wait for the next interval
      } catch (err) {
        // A database error while finishing. The row stays 'sending' until the sweep takes it back.
        logger.error({ outboxId: row.id, ...errorFields(err) }, "finishing a send failed; the sweep will take the row back");
        return;
      }
    }
  }

  function drain(): Promise<void> {
    if (stopping) return running ?? Promise.resolve();
    if (running) {
      rerun = true;
      return running;
    }
    running = (async () => {
      do {
        rerun = false;
        await drainOnce();
      } while (rerun && !stopping);
    })().finally(() => {
      running = undefined;
    });
    return running;
  }

  function wake(): void {
    drain().catch((err: unknown) => logger.error(errorFields(err), "drain failed"));
  }

  /**
   * Housekeeping, then drain. Only the housekeeping is shared between overlapping ticks, so a tick
   * during a long drain still sweeps (the drain itself then runs once more after the current one).
   */
  function tick(): Promise<void> {
    if (stopping) return Promise.resolve();
    lastTickAt = now();
    ticking ??= housekeeping(pool, housekeepingOptions, logger).finally(() => {
      ticking = undefined;
    });
    return ticking.then(() => (stopping ? undefined : drain()));
  }

  function safeTick(): Promise<void> {
    return tick().catch((err: unknown) => logger.error(errorFields(err), "tick failed"));
  }

  function onTimer(): void {
    void safeTick();
  }

  function scheduleReconnect(): void {
    if (stopping || reconnectTimer) return;
    const wait = reconnectDelay;
    reconnectDelay = Math.min(reconnectDelay * 2, reconnectMaxMs);
    logger.warn({ retryInMs: wait }, "listen connection down; reconnecting (the timer keeps running)");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      connectListener();
    }, wait);
  }

  function connectListener(): void {
    connecting = (async () => {
      const client = new pg.Client({ connectionString: options.listenConnectionString!, keepAlive: true, keepAliveInitialDelayMillis: 30_000, connectionTimeoutMillis: 5_000 });
      let dead = false;
      const lost = (err?: unknown) => {
        if (dead) return;
        dead = true;
        if (listener === client) listener = undefined;
        if (err) logger.warn(errorFields(err), "listen connection error");
        client.end().catch(() => undefined);
        scheduleReconnect();
      };
      client.on("error", lost);
      client.on("end", () => lost());
      client.on("notification", (msg) => {
        if (msg.channel === OUTBOX_CHANNEL) wake();
      });
      try {
        await client.connect();
        await client.query(`listen ${OUTBOX_CHANNEL}`);
      } catch (err) {
        lost(err);
        return;
      }
      if (stopping) {
        dead = true;
        await client.end().catch(() => undefined);
        return;
      }
      listener = client;
      reconnectDelay = reconnectInitialMs;
      logger.info("listening for new mail");
      // Anything that arrived while the connection was down.
      wake();
    })().finally(() => {
      connecting = undefined;
    });
  }

  return {
    async start() {
      if (started || stopping) return;
      started = true;
      if (mode === "inline") {
        // Rows left by a previous run (pending, due, or stuck in sending) go now, not on the next visitor.
        await safeTick();
        return;
      }
      timer = setInterval(onTimer, tickMs);
      connectListener();
      await connecting;
      // The first tick at once: rows left stuck by a previous run are taken back without waiting 30 s.
      onTimer();
    },

    async stop() {
      if (stopping) {
        await running;
        return;
      }
      stopping = true;
      clearInterval(timer);
      clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
      await connecting;
      await ticking?.catch(() => undefined);
      await running?.catch(() => undefined);
      const client = listener;
      listener = undefined;
      if (client) {
        client.removeAllListeners("end");
        client.removeAllListeners("error");
        client.on("error", () => undefined);
        await client.end().catch(() => undefined);
      }
      logger.info("worker stopped");
    },

    drain,
    tick,

    listening() {
      return listener !== undefined;
    },

    kick() {
      return drain().catch((err: unknown) => logger.error(errorFields(err), "drain failed"));
    },

    nudge() {
      if (stopping || now() - lastTickAt < nudgeEveryMs) return Promise.resolve();
      return safeTick();
    },
  };
}
