// Copied word for word from design/demo/src/content.js (approved by the owner).
// Three projects: ELOKA was removed as a project by the owner (6 Dec); it stays only as an Experience story. With three
// cards NoteBase is the wide one again. `note` and `modules` stay optional fields for a private project (none now).

export type ProjectArtKind = "social" | "food" | "notebase";

export interface ProjectEntry {
  readonly slug: string;
  readonly title: string;
  readonly short: string;
  readonly tags: string;
  readonly what: string;
  readonly built: readonly string[];
  readonly stack: string;
  /** [label, url] buttons; empty for private work (then `note` is shown instead). */
  readonly links: readonly (readonly [string, string])[];
  readonly art: ProjectArtKind;
  /** Spans the whole row of the card grid (NoteBase, the third of three). */
  readonly wide?: boolean;
  /** The line shown instead of links on a private project. */
  readonly note?: string;
  /** [name, line] for each module, listed on the project page. */
  readonly modules?: readonly (readonly [string, string])[];
}

export const PROJECTS: readonly ProjectEntry[] = [
  {
    "slug": "social",
    "title": "Social Media Web Application",
    "short": "Social Media Web App",
    "tags": "React · Node.js · MongoDB · October 2025",
    "what": "A full-stack social platform with real-time posts, messaging and user interactions.",
    "built": [
      "Built the platform end to end, with real-time posts, messaging and user interactions.",
      "Integrated MongoDB, ImageKit and Nodemailer for data storage, media uploads and notifications.",
      "Used Redux Toolkit, React Router and Inngest to keep it scalable and fast."
    ],
    "stack": "React, Node.js, MongoDB, Redux Toolkit, React Router, Inngest, ImageKit, Nodemailer",
    "links": [
      [
        "GitHub",
        "https://github.com/sourya-07/SocialMediawebApp"
      ],
      [
        "Live site",
        "https://unigram-beta.vercel.app/"
      ]
    ],
    "art": "social"
  },
  {
    "slug": "food",
    "title": "Food Delivery App",
    "short": "Food Delivery App",
    "tags": "React Native (Expo) · Node.js · Express.js · PostgreSQL",
    "what": "A full-stack food delivery platform for phones, from browsing a menu to tracking the order.",
    "built": [
      "Built the app with React Native, JWT authentication and role-based access.",
      "Developed 15+ REST APIs for restaurants, menu items, carts, orders and user management.",
      "Added real-time order tracking, analytics dashboards and the full order lifecycle."
    ],
    "stack": "React Native (Expo), Node.js, Express.js, PostgreSQL, JWT",
    "links": [
      [
        "GitHub",
        "https://github.com/sourya-07/food-delivery-app"
      ]
    ],
    "art": "food"
  },
  {
    "slug": "notebase",
    "title": "NoteBase",
    "short": "NoteBase",
    "tags": "React · FastAPI · ChromaDB · PostgreSQL",
    "what": "A knowledge base that answers questions from your own notes and shows where each answer came from.",
    "built": [
      "Built a RAG-powered knowledge base with React, FastAPI, ChromaDB, PostgreSQL and Groq (Llama 3).",
      "Implemented semantic search, cross-encoder reranking and answers with citations.",
      "Added Supabase JWT authentication and Docker for deployment."
    ],
    "stack": "React, FastAPI, ChromaDB, PostgreSQL, Groq (Llama 3), Supabase, Docker",
    "links": [
      [
        "GitHub",
        "https://github.com/sourya-07/NoteBase"
      ]
    ],
    "art": "notebase",
    "wide": true
  }
];
