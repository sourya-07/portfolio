// Copied word for word from design/demo/src/body.html (approved by the owner).
export const IDENTITY = {
  name: "Sourya",
  email: "souryagupta2005@gmail.com",
  links: {
    github: "https://github.com/sourya-07",
    linkedin: "https://www.linkedin.com/in/sourya-043146328/",
    codechef: "https://www.codechef.com/users/sourya_07",
    leetcode: "https://leetcode.com/u/Sourya_2007/",
  },
  hero: {
    h1: "Sourya builds AI, backend systems and automation.",
    sub: "Full-stack engineering: React and React Native, backend and system design, machine learning and RAG. AI Automation Intern at Eko.",
    scrollHint: "Scroll to start the run",
    seeWork: "See my work",
  },
  about: {
    statement: ["AI, software", "and systems."],
    lede: "I study Artificial Intelligence and Machine Learning at Newton School of Technology, Pune, and I work as an AI Automation Intern at Eko. I build full-stack products, retrieval and LLM-backed tools, and the backend systems under them, designed so they keep running with nobody watching.",
    cta: "What I do",
    /** Phrases of the lede that get the mint marker stroke (phase 6g; the demo's three <mark>s), in reading order. */
    marks: ["full-stack products", "retrieval and LLM-backed tools", "keep running with nobody watching"],
  },
  stats: [
    { value: "5,200+", label: "tests across the repositories I work in" },
    { value: "2–4 hrs", label: "of manual work saved every day" },
    { value: "450+", label: "DSA problems solved" },
    { value: "1,500+", label: "GitHub contributions" },
  ],
  areasHeading: "What I do",
  experience: {
    heading: "Experience",
    role: "AI Automation Intern at Eko. July 2026 to January 2027.",
    /** Accessible name of the row of gate buttons (each one scrolls to its story). */
    gatesLabel: "Go to a story",
  },
  work: {
    heading: "Projects",
    intro: "Three things I built end to end: a social platform, a food delivery app and an AI knowledge base.",
    placeholderNote: "Placeholder picture",
  },
  skillsHeading: ["Skills", "and study"],
  footer: "© 2026 Sourya. Built with Node.js, TypeScript, three.js and Postgres.",
} as const;
