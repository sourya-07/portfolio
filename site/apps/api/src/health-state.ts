// Process-wide health flags. The email worker (phase 7b) sets `sendingPaused` while a login or
// configuration error has paused sending; /api/health reports "degraded" while it is set.
let sendingPaused = false;

export function setSendingPaused(paused: boolean): void {
  sendingPaused = paused;
}

export function isSendingPaused(): boolean {
  return sendingPaused;
}
