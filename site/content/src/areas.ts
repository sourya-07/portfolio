// Copied word for word from design/demo/src/content.js (approved by the owner).
export const AREAS = [
  {
    "title": "Frontend",
    "text": "Web and mobile interfaces with React and React Native: clean state, responsive layouts, real-time updates and motion that helps.",
    "tech": [
      "React",
      "React Native (Expo)",
      "Next.js",
      "Vite",
      "Tailwind CSS",
      "Redux Toolkit",
      "Chakra UI",
      "Framer Motion"
    ]
  },
  {
    "title": "Backend",
    "text": "APIs and services end to end: auth, role-based access, real-time features, background jobs and the tests that keep them honest.",
    "tech": [
      "Node.js",
      "Express.js",
      "FastAPI",
      "Spring Boot",
      "REST APIs",
      "Socket.io",
      "JWT",
      "TypeScript",
      "Python",
      "Java"
    ]
  },
  {
    "title": "AI and machine learning",
    "text": "Retrieval-augmented generation, semantic search with reranking, answers that cite their sources, and LLM features that are checked before anyone sees them.",
    "tech": [
      "RAG",
      "ChromaDB",
      "Cross-encoder reranking",
      "Groq (Llama 3)",
      "BM25 search",
      "OCR and LLM APIs",
      "Python"
    ]
  },
  {
    "title": "System design",
    "text": "Layered services, queues and workers, caching, state machines, idempotent stores so nothing happens twice, and audit trails. Blueprints first: architecture, database, API spec, security.",
    "tech": [
      "Redis",
      "Queues and workers",
      "Inngest",
      "PostgreSQL",
      "MySQL",
      "MongoDB",
      "SQLite",
      "Docker",
      "State machines"
    ]
  },
  {
    "title": "Automation",
    "text": "Browser automation and scheduled pipelines that run unattended, with gates on every irreversible step and a clear trail when something fails.",
    "tech": [
      "Playwright",
      "Cron",
      "GitHub Actions",
      "Gmail API",
      "Pytest",
      "CodeQL and Trivy in CI"
    ]
  }
] as const;
