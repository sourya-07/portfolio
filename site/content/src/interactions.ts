// Words for the phase 6j pieces: the Skills web, the custom cursor and the hero counter. Copied word for word from the
// final-picks demo snapshot (src/extras.js), approved by the owner on 6 Dec ("Used in: …", "View").

export const SKILLS_WEB = {
  /** The name in the middle of the web (drawn in capitals by the CSS). */
  me: "Sourya",
  /** Before the places a skill was used. */
  usedIn: "Used in: ",
  /** Read to screen readers on each hub: the hubs are the tab stops, the arrow keys walk a hub's skills. */
  keys: "Use the arrow keys to move through the skills of this group.",
} as const;

export const CURSOR = {
  /** The amber disc over a project. */
  view: "View",
} as const;

export const COUNTER = {
  visitors: "visitors",
  /** The like button's name: "Like this site, 312 likes". */
  like: "Like this site",
  likes: "likes",
  /** The privacy note in the footer (exact words, apps/api/README.md). */
  privacy: "Visits and likes are counted with a scrambled IP address. No cookies.",
} as const;
