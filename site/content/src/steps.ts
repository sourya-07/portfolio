// The page is one job going through eight steps (phase 6g; the demo's step rail, menu numbers and "03 / 08"
// above every heading). `id` is the section's id; `label` is the menu's words (the rail's label too).
export const STEPS = [
  { id: "hello", label: "Hello" },
  { id: "about", label: "About" },
  { id: "areas", label: "What I do" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "run", label: "The run" },
  { id: "contact", label: "Let's talk" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

/** Two-digit step number, 1-based: stepNo(0) = "01". */
export const stepNo = (i: number): string => String(i + 1).padStart(2, "0");

/** The step number of a section ("03"), and the total ("08"). */
export const stepOf = (id: StepId): string => stepNo(STEPS.findIndex((s) => s.id === id));
export const STEP_TOTAL = stepNo(STEPS.length - 1);

/** The local time in the footer (phase 6g; the demo's idea 7): "India · 14:45 IST", from the browser's clock. */
export const CLOCK = { place: "India", zone: "IST", timeZone: "Asia/Kolkata" } as const;
