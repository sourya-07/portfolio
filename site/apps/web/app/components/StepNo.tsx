// "03 / 08" above a section's heading (phase 6g; the demo's step numbers). Decoration: the heading and the
// menu say the same in real text, so screen readers skip it. `fade wait`: it rises with the heading's entrance;
// `up`: it sits above the heading without moving it (The run and Contact).
export function StepNo({ n, total, className }: { n: string; total: string; className?: string }) {
  return (
    <p className={`step-no${className ? ` ${className}` : ""}`} aria-hidden="true">
      <b>{n}</b> / {total}
    </p>
  );
}
