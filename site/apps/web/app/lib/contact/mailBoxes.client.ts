import type { Box } from "./mailPath";

// The page boxes the sent message's 3D token works from (brief 8 item 5), read in the 3D stage's draw tick
// while a message is being tracked: the form card, and the boxes the token must not cover. Text is measured
// by its line boxes (not the element's box), so open space beside a short line stays usable.

const box = (r: DOMRect | DOMRectReadOnly): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });

function lineBoxes(el: Element | null, out: Box[]) {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) out.push(box(r));
}

export function mailBoxes(): { card: Box | null; avoid: Box[] } {
  const card = document.getElementById("formCard");
  const avoid: Box[] = [];
  const contact = document.getElementById("contact");
  lineBoxes(contact?.querySelector("h2") ?? null, avoid);
  lineBoxes(contact?.querySelector(".contact-sub") ?? null, avoid);
  contact?.querySelectorAll(".contact-links a").forEach((a) => avoid.push(box(a.getBoundingClientRect())));
  // the header's controls stay on top of everything (fixed); the closed menu card is not one of them
  document.querySelectorAll("header.top .mark, header.top .top-actions > .pill").forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) avoid.push(box(r));
  });
  return { card: card ? box(card.getBoundingClientRect()) : null, avoid };
}
