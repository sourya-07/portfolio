// Work that runs after the response (the inline mail send, the retry nudge) must keep a serverless function alive
// until it is done. On Vercel the runtime puts the request's context on globalThis under this symbol; its
// waitUntil(promise) keeps the function running until the promise settles (up to the function's max duration). That
// is exactly what @vercel/functions' waitUntil reads; it is read here directly, so the API needs no extra package.
// Off Vercel there is no context, and the work simply runs on in the long-lived process (fire-and-forget).

const REQUEST_CONTEXT = Symbol.for("@vercel/request-context");

type WaitUntil = (promise: Promise<unknown>) => void;
type RequestContext = { waitUntil?: WaitUntil };
type ContextHolder = { get?: () => RequestContext | undefined };

/** The current request's waitUntil on Vercel, or undefined elsewhere. Read it while the request is being handled. */
export function requestWaitUntil(): WaitUntil | undefined {
  const holder = (globalThis as Record<symbol, ContextHolder | undefined>)[REQUEST_CONTEXT];
  const ctx = holder?.get?.();
  const fn = ctx?.waitUntil;
  return typeof fn === "function" ? (promise) => fn.call(ctx, promise) : undefined;
}

/** For tests: install (or with undefined, remove) a fake Vercel request context. */
export function setRequestContextForTests(ctx: RequestContext | undefined): void {
  const g = globalThis as Record<symbol, ContextHolder | undefined>;
  if (ctx) g[REQUEST_CONTEXT] = { get: () => ctx };
  else delete g[REQUEST_CONTEXT];
}

/**
 * Collects the after-response work of one request. On Vercel one promise is handed to waitUntil at once, while
 * the request is still in flight (a waitUntil call made only after the response has ended could come too late),
 * and it settles when the response is closed and every piece of work added so far has settled. Work added after
 * that goes to waitUntil on its own. Off Vercel, `add` just lets the work run.
 */
export function afterResponse(waitUntil: WaitUntil | undefined): { add(work: Promise<unknown>): void; closed(): void } {
  if (!waitUntil) {
    return {
      add(work) {
        void work.catch(() => undefined);
      },
      closed() {},
    };
  }
  const pending: Promise<unknown>[] = [];
  let open = true;
  let release!: () => void;
  waitUntil(new Promise<void>((resolve) => (release = resolve)));
  return {
    add(work) {
      const safe = work.catch(() => undefined);
      if (open) pending.push(safe);
      else waitUntil(safe);
    },
    closed() {
      if (!open) return;
      void (async () => {
        // a piece added while waiting is waited for too
        for (let seen = 0; seen < pending.length; ) {
          seen = pending.length;
          await Promise.all(pending.slice());
        }
        open = false;
        release();
      })();
    },
  };
}
