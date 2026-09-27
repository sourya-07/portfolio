import type { ProjectArtKind } from "@portfolio/content";
import type { ReactNode } from "react";

export type ArtKind = ProjectArtKind;

// Port of art(kind) in design/demo/src/content.js: same viewBox, shapes, coordinates and CSS-variable fills.
function r(key: string, x: number, y: number, w: number, h: number, fill: string, rx = 12): ReactNode {
  return <rect key={key} x={x} y={y} width={w} height={h} rx={rx} fill={fill} />;
}
function c(key: string, cx: number, cy: number, rad: number, fill: string): ReactNode {
  return <circle key={key} cx={cx} cy={cy} r={rad} fill={fill} />;
}

function social(): ReactNode[] {
  return [
    r("a1", 70, 60, 300, 380, "var(--ground)", 22),
    c("a2", 112, 106, 22, "var(--accent)"),
    r("a3", 146, 92, 150, 12, "var(--ink)", 6),
    r("a4", 146, 112, 90, 10, "var(--field)", 5),
    r("a5", 92, 146, 256, 150, "var(--field-soft)", 14),
    r("a6", 92, 312, 200, 12, "var(--ink)", 6),
    r("a7", 92, 334, 240, 10, "var(--field)", 5),
    r("a8", 92, 354, 170, 10, "var(--field)", 5),
    c("a9", 104, 404, 12, "var(--ink)"),
    c("a10", 140, 404, 12, "var(--field)"),
    c("a11", 176, 404, 12, "var(--field)"),
    r("b1", 420, 110, 250, 64, "var(--ink)", 22),
    r("b2", 444, 132, 150, 10, "var(--ground)", 5),
    r("b3", 444, 150, 100, 8, "var(--field)", 4),
    r("b4", 480, 196, 250, 64, "var(--accent)", 22),
    r("b5", 504, 218, 170, 10, "var(--on-accent)", 5),
    r("b6", 504, 236, 110, 8, "var(--on-accent)", 4),
    r("b7", 420, 282, 210, 64, "var(--ink)", 22),
    r("b8", 444, 304, 130, 10, "var(--ground)", 5),
    r("b9", 444, 322, 90, 8, "var(--field)", 4),
    r("b10", 420, 384, 310, 54, "var(--ground)", 27),
    c("b11", 700, 411, 17, "var(--accent)"),
  ];
}

function food(): ReactNode[] {
  const out: ReactNode[] = [
    r("a1", 280, 34, 240, 432, "var(--ink)", 36),
    r("a2", 292, 46, 216, 408, "var(--ground)", 26),
    r("a3", 312, 70, 120, 14, "var(--ink)", 7),
    r("a4", 312, 94, 80, 10, "var(--field)", 5),
    r("a5", 312, 124, 176, 108, "var(--field-soft)", 14),
    <path
      key="a6"
      d="M 330 210 C 360 150, 400 200, 430 160 S 470 150, 474 140"
      fill="none"
      stroke="var(--accent)"
      strokeWidth="8"
      strokeLinecap="round"
    />,
    c("a7", 330, 210, 9, "var(--ink)"),
    c("a8", 474, 140, 9, "var(--accent)"),
  ];
  [252, 296, 340, 384].forEach((y, i) => {
    out.push(
      c(`s${i}a`, 326, y + 8, 10, i < 3 ? "var(--accent)" : "var(--field)"),
      r(`s${i}b`, 350, y, i === 1 ? 120 : 96, 10, "var(--ink)", 5),
      r(`s${i}c`, 350, y + 16, 70, 8, "var(--field)", 4),
    );
  });
  out.push(
    r("c1", 312, 420, 176, 22, "var(--ink)", 11),
    r("c2", 70, 150, 150, 200, "var(--ground)", 20),
    r("c3", 88, 170, 114, 76, "var(--field-soft)", 12),
    r("c4", 88, 262, 90, 12, "var(--ink)", 6),
    r("c5", 88, 284, 60, 10, "var(--field)", 5),
    r("c6", 88, 312, 114, 22, "var(--accent)", 11),
    r("d1", 580, 110, 150, 280, "var(--ground)", 20),
  );
  const hs = [70, 120, 96, 170];
  hs.forEach((h, i) => out.push(r(`bar${i}`, 600 + i * 29, 330 - h, 20, h, i === 3 ? "var(--accent)" : "var(--ink)", 6)));
  out.push(r("d2", 600, 344, 110, 10, "var(--field)", 5), r("d3", 600, 132, 80, 12, "var(--ink)", 6));
  return out;
}

function notebase(): ReactNode[] {
  const out: ReactNode[] = [
    r("a1", 120, 60, 560, 64, "var(--ground)", 32),
    c("a2", 160, 92, 13, "var(--accent)"),
    r("a3", 190, 86, 260, 12, "var(--ink)", 6),
    r("a4", 120, 150, 560, 220, "var(--ground)", 22),
  ];
  [0, 1, 2, 3].forEach((i) =>
    out.push(r(`l${i}`, 150, 182 + i * 30, [470, 500, 430, 300][i]!, 12, i === 0 ? "var(--ink)" : "var(--field)", 6)),
  );
  out.push(
    r("p1", 150, 316, 54, 30, "var(--accent)", 15),
    r("p2", 212, 316, 54, 30, "var(--ink)", 15),
    r("p3", 274, 316, 54, 30, "var(--field)", 15),
  );
  [0, 1, 2].forEach((i) =>
    out.push(
      r(`k${i}a`, 120 + i * 192, 394, 176, 62, "var(--ink)", 16),
      r(`k${i}b`, 140 + i * 192, 412, 100, 10, "var(--ground)", 5),
      r(`k${i}c`, 140 + i * 192, 430, 64, 8, "var(--field)", 4),
    ),
  );
  return out;
}

export function ProjectArt({ kind, title }: { kind: ArtKind; title: string }) {
  const shapes = kind === "social" ? social() : kind === "food" ? food() : notebase();
  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMid slice"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Placeholder picture of ${title}`}
    >
      <rect width="800" height="500" fill="var(--field)" />
      {shapes}
    </svg>
  );
}
