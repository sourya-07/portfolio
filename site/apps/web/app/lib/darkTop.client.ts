const LINE = 70;

// Header colour over dark areas, as a "dom" tick of the frame loop (registered in root.tsx), for pages
// without The run (the 404 page): dark while the footer is under the header line (70 px). On the home page
// lib/run.client.ts sets body.dark-top inside its own tick (the demo's rule), from the rects it already
// read that frame, so nothing is measured twice.
export function darkTopTick(): void {
  if (document.getElementById("run")) return;
  const r = document.querySelector("footer")?.getBoundingClientRect();
  // toggle() with the class already in the wanted state changes nothing in the DOM
  document.body.classList.toggle("dark-top", !!r && r.top <= LINE && r.bottom > LINE);
}
