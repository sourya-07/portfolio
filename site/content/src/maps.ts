// Module maps (owner, 5 Dec; phase 6i): a small "how it's built" sketch on each project page, and the dark panel the
// scroll plays in the Projects chapters. Words from docs/module-maps.md, as in the approved demo (design/demo/src/content.js
// MAPS and MAP_NOTE). [title, tech line]; the first entry is the core. A sketch, never a screenshot.

export type MapNode = readonly [title: string, line: string];

/** hub: the core in the middle, every box joined to it. chain: NoteBase's four steps in a row along the top. */
export type MapShape = "hub" | "chain";

export interface ModuleMap {
  readonly shape: MapShape;
  readonly nodes: readonly MapNode[];
}

export const MAP_NOTE = "How it’s built — a sketch, not a screenshot.";

export const MAPS: Readonly<Record<string, ModuleMap>> = {
  social: {
    shape: "hub",
    nodes: [
      ["Platform core", "React · Node.js · MongoDB"],
      ["Real-time posts", "live feed · interactions"],
      ["Messaging", "real-time chat"],
      ["Media", "ImageKit uploads"],
      ["Notifications", "Nodemailer"],
      ["Background jobs", "Inngest"],
      ["App state", "Redux Toolkit · React Router"],
    ],
  },
  food: {
    shape: "hub",
    nodes: [
      ["Order API", "Node.js · Express · PostgreSQL"],
      ["Phone app", "React Native (Expo)"],
      ["Sign-in and roles", "JWT · role-based access"],
      ["Menu and cart", "15+ REST APIs"],
      ["Order tracking", "real-time status"],
      ["Dashboards", "analytics"],
    ],
  },
  notebase: {
    shape: "chain",
    nodes: [
      ["Answer API", "FastAPI · PostgreSQL"],
      ["Notes app", "React"],
      ["Semantic search", "ChromaDB"],
      ["Reranking", "cross-encoder"],
      ["Answers with citations", "Groq (Llama 3)"],
      ["Sign-in", "Supabase JWT"],
      ["Deploy", "Docker"],
    ],
  },
};

/** The huge outlined word behind each Projects chapter: a word of the project's own title. */
export const CHAPTER_WORDS: Readonly<Record<string, string>> = {
  social: "Social",
  food: "Delivery",
  notebase: "NoteBase",
};

/** Words of the project pages and the Projects chapters added in phase 6i (the designer's words, approved 6 Dec). */
export const PROJECT_WORDS = {
  viewProject: "View project",
  howBuilt: "How it’s built",
  /** The heading over a project's module list, e.g. "18 modules". */
  modules: (n: number) => `${n} modules`,
} as const;
