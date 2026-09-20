// Copied word for word from design/demo/src/body.html (approved by the owner).
export const RUN = {
  heading: ["Step inside", "the run."],
  intro: "This is what a system I build feels like from the inside. A job goes in, passes each gate, and comes out done.",
  lines: ["Design it.", "Build it.", "Let it run."],
  /** The job log's name for screen readers (phase 6g idea 1). */
  logLabel: "Gates",
} as const;

export const GATE_WORDS = ["Received", "Checked", "Queued", "Sent"] as const;
