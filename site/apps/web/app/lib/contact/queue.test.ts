import { describe, expect, it } from "vitest";
import { MIN_STAGE_MS, shouldPoll, trackerQueue, trackerView, type Report } from "./queue";

const stages = (reports: Report[], now: number) => trackerQueue(reports, now).map((i) => [i.stage, i.show]);

describe("stage queue: order and the 700 ms minimum", () => {
  it("shows Received at once on the 202", () => {
    expect(trackerView([], 0)).toMatchObject({ stage: "received", step: 0, since: 0, final: false });
  });

  it("a fast send still plays Received, Sending, Sent, each for at least 700 ms", () => {
    // the worker claimed and sent before the first poll: the first answer is already `sent`
    const r: Report[] = [{ at: 1000, stage: "sent" }];
    expect(stages(r, 5000)).toEqual([
      ["received", 0],
      ["sending", 1000],
      ["sent", 1700],
    ]);
    expect(trackerView(r, 1000)).toMatchObject({ stage: "sending", step: 1, wake: 1700 });
    expect(trackerView(r, 1699).stage).toBe("sending");
    expect(trackerView(r, 1700)).toMatchObject({ stage: "sent", step: 2, final: true, wake: null });
  });

  it("an answer before 700 ms waits until Received has had its time", () => {
    const r: Report[] = [{ at: 300, stage: "sending" }, { at: 500, stage: "sent" }];
    expect(stages(r, 3000)).toEqual([
      ["received", 0],
      ["sending", 700],
      ["sent", 1400],
    ]);
  });

  it("each stage keeps at least 700 ms between show times", () => {
    const r: Report[] = [
      { at: 1000, stage: "sending" },
      { at: 1100, stage: "delayed" },
      { at: 1200, stage: "sending" },
      { at: 1300, stage: "sent" },
    ];
    const q = trackerQueue(r, 10_000);
    for (let i = 1; i < q.length; i++) expect(q[i]!.show - q[i - 1]!.show).toBeGreaterThanOrEqual(MIN_STAGE_MS);
    expect(q.map((i) => i.stage)).toEqual(["received", "sending", "delayed", "sending", "sent"]);
  });

  it("repeated answers do not add stages, and the tracker never steps back to Received", () => {
    const r: Report[] = [
      { at: 1000, stage: "received" },
      { at: 2000, stage: "sending" },
      { at: 3000, stage: "sending" },
      { at: 4000, stage: "received" },
    ];
    expect(stages(r, 4500)).toEqual([
      ["received", 0],
      ["sending", 2000],
    ]);
  });

  it("nothing after an ending is shown", () => {
    const r: Report[] = [{ at: 1000, stage: "saved" }, { at: 2000, stage: "sent" }];
    expect(stages(r, 3000)).toEqual([
      ["received", 0],
      ["sending", 1000],
      ["saved", 1700],
    ]);
  });
});

describe("stage queue: never a stage the server did not report", () => {
  it("delayed does not imply Sending (a capped row is never claimed)", () => {
    const r: Report[] = [{ at: 1000, stage: "delayed" }];
    expect(trackerQueue(r, 5000).map((i) => i.stage)).toEqual(["received", "delayed"]);
    expect(trackerView(r, 5000)).toMatchObject({ stage: "delayed", step: 0 });
  });

  it("saved implies Sending, like sent (a saved row was claimed, then its retries ran out)", () => {
    const r: Report[] = [{ at: 1000, stage: "saved" }];
    expect(trackerQueue(r, 5000).map((i) => i.stage)).toEqual(["received", "sending", "saved"]);
    expect(trackerView(r, 1200)).toMatchObject({ stage: "sending", step: 1 });
    expect(trackerView(r, 5000)).toMatchObject({ stage: "saved", step: 1, final: true });
  });

  it("saved after a reported Sending adds no second Sending", () => {
    const r: Report[] = [{ at: 1000, stage: "sending" }, { at: 3000, stage: "saved" }];
    expect(trackerQueue(r, 5000).map((i) => i.stage)).toEqual(["received", "sending", "saved"]);
  });

  it("sent implies Sending only once, even after a delayed retry", () => {
    const r: Report[] = [{ at: 1000, stage: "sending" }, { at: 2000, stage: "delayed" }, { at: 3000, stage: "sent" }];
    expect(trackerQueue(r, 9000).map((i) => i.stage)).toEqual(["received", "sending", "delayed", "sent"]);
  });

  it("delayed after Sending keeps the Sending step lit", () => {
    const r: Report[] = [{ at: 1000, stage: "sending" }, { at: 2000, stage: "delayed" }];
    expect(trackerView(r, 3000)).toMatchObject({ stage: "delayed", step: 1 });
  });

  it("a 404 on the first poll is `lost` and ends the queue", () => {
    const r: Report[] = [{ at: 1000, stage: "lost" }];
    expect(trackerView(r, 1000)).toMatchObject({ stage: "lost", step: 0, final: true });
  });

  it("no stage is shown before its answer arrived", () => {
    const r: Report[] = [{ at: 4000, stage: "sent" }];
    expect(trackerView(r, 3999).stage).toBe("received");
  });
});

describe("stage queue: the delayed rules and the 30 s cap", () => {
  it("received for more than 20 s shows the delayed text", () => {
    const r: Report[] = Array.from({ length: 19 }, (_, i) => ({ at: (i + 1) * 1000, stage: "received" as const }));
    expect(trackerView(r, 19_999).stage).toBe("received");
    expect(trackerView(r, 19_999).wake).toBe(20_000);
    expect(trackerView(r, 20_000)).toMatchObject({ stage: "delayed", step: 0 });
  });

  it("a later Sending and Sent after the 20 s delayed text are still shown", () => {
    const r: Report[] = [{ at: 22_000, stage: "sending" }, { at: 23_000, stage: "sent" }];
    expect(trackerQueue(r, 30_000).map((i) => i.stage)).toEqual(["received", "delayed", "sending", "sent"]);
  });

  it("Sending reported before 20 s does not turn into delayed at 20 s", () => {
    const r: Report[] = [{ at: 5000, stage: "sending" }];
    expect(trackerView(r, 25_000)).toMatchObject({ stage: "sending" });
  });

  it("at the 30 s cap with no Sent, the delayed text (the message is stored)", () => {
    const r: Report[] = [{ at: 5000, stage: "sending" }];
    expect(trackerView(r, 29_999).stage).toBe("sending");
    expect(trackerView(r, 30_000)).toMatchObject({ stage: "delayed", step: 1 });
  });

  it("sending for more than 30 s shows the delayed text", () => {
    // a long-lived sending answer, as if polled past the cap (the rule stands on its own)
    const r: Report[] = [{ at: 31_000, stage: "sending" }];
    expect(trackerQueue(r, 61_000).map((i) => [i.stage, i.at])).toEqual([
      ["received", 0],
      ["delayed", 20_000],
      ["sending", 31_000],
      ["delayed", 61_000],
    ]);
  });

  it("poll errors (no reports) keep Received, then delayed at 20 s, and stay delayed", () => {
    expect(trackerView([], 10_000).stage).toBe("received");
    expect(trackerView([], 20_000).stage).toBe("delayed");
    expect(trackerQueue([], 40_000).map((i) => i.stage)).toEqual(["received", "delayed"]);
  });

  it("polling stops at the cap or at an ending", () => {
    expect(shouldPoll([], 29_000)).toBe(true);
    expect(shouldPoll([], 30_000)).toBe(false);
    expect(shouldPoll([{ at: 1000, stage: "sending" }], 2000)).toBe(true);
    expect(shouldPoll([{ at: 1000, stage: "sent" }], 2000)).toBe(false);
    expect(shouldPoll([{ at: 1000, stage: "saved" }], 2000)).toBe(false);
    expect(shouldPoll([{ at: 1000, stage: "lost" }], 2000)).toBe(false);
    expect(shouldPoll([{ at: 1000, stage: "delayed" }], 2000)).toBe(true);
  });
});

describe("wake time", () => {
  it("wakes at the sending rule's deadline: 30 s after the move into sending, not after the latest sending poll", () => {
    const r: Report[] = [
      { at: 1000, stage: "sending" },
      { at: 2000, stage: "sending" },
      { at: 3000, stage: "sending" },
    ];
    // past the cap rule (30 s), only the sending rule (1 s + 30 s = 31 s) is left
    const v = trackerView(r, 30_500);
    expect(v.wake).toBe(31_000);
    expect(trackerView(r, 31_000).stage).toBe("delayed");
  });
});

