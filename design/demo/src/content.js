// ---------- content (facts from the resume and the two monthly reports) ----------
const STORIES = [
  {
    gate: 'Bank statements',
    title: 'Bank statements that collect themselves',
    text: 'Scheduled browser automation pulls statements from 6 banking and aggregator portals, for up to 17 corporate accounts on each. It saves the team 2–4 hours of manual downloading every day, and a tracker shows exactly where and why a run failed.',
    chips: ['6 portals', '2–4 hours saved a day', 'Python, Playwright'],
  },
  {
    gate: 'Credentials',
    title: 'From approval to live credentials, with no engineer in the loop',
    text: 'A nine-stage pipeline reads the onboarding approval, creates the API account, whitelists the IPs and mails the live credentials on the same thread. Every irreversible step sits behind its own off-by-default switch, and no partner is set up or mailed twice.',
    chips: ['9 stages', '1,286 unit tests', 'Runs unattended'],
  },
  {
    gate: 'Support replies',
    title: 'A reply engine that finds every fault, not only the first',
    text: 'It reads a partner’s ticket from a cURL command, raw HTTP, JSON or a screenshot, and answers with every problem in one reply and a corrected request. Rules decide what is right. A model only rewrites the wording, and a fact guard checks it again.',
    chips: ['3,236 tests', 'Runs every 15 minutes', 'Deterministic by design'],
  },
  {
    gate: 'Dashboards',
    title: 'One board where a person steps in',
    text: 'A React, TypeScript and Vite console sits over both pipelines: live monitoring, a request timeline, a “Needs a person” page for anything the automation is unsure about, and right-or-wrong marking on every sent reply.',
    chips: ['React 18, TypeScript', 'FastAPI services', 'Two pipelines, one board'],
  },
  {
    gate: 'ELOKA',
    title: 'ELOKA, a white-label portal for money transfer, bill payments and more',
    text: 'ELOKA lets a business offer financial services such as money transfer (DMT) and bill payments (BBPS) under its own brand. I build its partner platform: one Spring Boot service split into 18 strict modules, covering sign-up, identity checks, credit eligibility, a staff review console, field visits, e-signed agreements, payments and a double-entry ledger, with privacy built in from the first step.',
    chips: ['650+ tests', 'Java, Spring Boot', 'Next.js, TypeScript'],
  },
];

const PROJECTS = [
  {
    slug: 'social',
    title: 'Social Media Web Application',
    short: 'Social Media Web App',
    tags: 'React · Node.js · MongoDB · October 2025',
    what: 'A full-stack social platform with real-time posts, messaging and user interactions.',
    built: [
      'Built the platform end to end, with real-time posts, messaging and user interactions.',
      'Integrated MongoDB, ImageKit and Nodemailer for data storage, media uploads and notifications.',
      'Used Redux Toolkit, React Router and Inngest to keep it scalable and fast.',
    ],
    stack: 'React, Node.js, MongoDB, Redux Toolkit, React Router, Inngest, ImageKit, Nodemailer',
    links: [['GitHub', 'https://github.com/sourya-07/SocialMediawebApp'], ['Live site', 'https://unigram-beta.vercel.app/']],
    art: 'social',
  },
  {
    slug: 'food',
    title: 'Food Delivery App',
    short: 'Food Delivery App',
    tags: 'React Native (Expo) · Node.js · Express.js · PostgreSQL',
    what: 'A full-stack food delivery platform for phones, from browsing a menu to tracking the order.',
    built: [
      'Built the app with React Native, JWT authentication and role-based access.',
      'Developed 15+ REST APIs for restaurants, menu items, carts, orders and user management.',
      'Added real-time order tracking, analytics dashboards and the full order lifecycle.',
    ],
    stack: 'React Native (Expo), Node.js, Express.js, PostgreSQL, JWT',
    links: [['GitHub', 'https://github.com/sourya-07/food-delivery-app']],
    art: 'food',
  },
  {
    slug: 'notebase',
    title: 'NoteBase',
    short: 'NoteBase',
    tags: 'React · FastAPI · ChromaDB · PostgreSQL',
    what: 'A knowledge base that answers questions from your own notes and shows where each answer came from.',
    built: [
      'Built a RAG-powered knowledge base with React, FastAPI, ChromaDB, PostgreSQL and Groq (Llama 3).',
      'Implemented semantic search, cross-encoder reranking and answers with citations.',
      'Added Supabase JWT authentication and Docker for deployment.',
    ],
    stack: 'React, FastAPI, ChromaDB, PostgreSQL, Groq (Llama 3), Supabase, Docker',
    links: [['GitHub', 'https://github.com/sourya-07/NoteBase']],
    art: 'notebase',
    wide: true, // three cards (owner, 6 Dec: ELOKA is no longer a project, only an Experience story): NoteBase spans the row again
  },
];

// four areas of work, each with the technology used (resume + monthly reports)
const AREAS = [
  {
    title: 'Frontend',
    text: 'Web and mobile interfaces with React and React Native: clean state, responsive layouts, real-time updates and motion that helps.',
    tech: ['React', 'React Native (Expo)', 'Next.js', 'Vite', 'Tailwind CSS', 'Redux Toolkit', 'Chakra UI', 'Framer Motion'],
  },
  {
    title: 'Backend',
    text: 'APIs and services end to end: auth, role-based access, real-time features, background jobs and the tests that keep them honest.',
    tech: ['Node.js', 'Express.js', 'FastAPI', 'Spring Boot', 'REST APIs', 'Socket.io', 'JWT', 'TypeScript', 'Python', 'Java'],
  },
  {
    title: 'AI and machine learning',
    text: 'Retrieval-augmented generation, semantic search with reranking, answers that cite their sources, and LLM features that are checked before anyone sees them.',
    tech: ['RAG', 'ChromaDB', 'Cross-encoder reranking', 'Groq (Llama 3)', 'BM25 search', 'OCR and LLM APIs', 'Python'],
  },
  {
    title: 'System design',
    text: 'Layered services, queues and workers, caching, state machines, idempotent stores so nothing happens twice, and audit trails. Blueprints first: architecture, database, API spec, security.',
    tech: ['Redis', 'Queues and workers', 'Inngest', 'PostgreSQL', 'MySQL', 'MongoDB', 'SQLite', 'Docker', 'State machines'],
  },
  {
    title: 'Automation',
    text: 'Browser automation and scheduled pipelines that run unattended, with gates on every irreversible step and a clear trail when something fails.',
    tech: ['Playwright', 'Cron', 'GitHub Actions', 'Gmail API', 'Pytest', 'CodeQL and Trivy in CI'],
  },
];

const SKILLS = [
  ['Languages', 'Python, JavaScript, TypeScript, SQL, Java, HTML, CSS'],
  ['Frontend', 'React.js, React Native, Next.js, Vite, Tailwind CSS, Redux Toolkit'],
  ['Backend', 'Node.js, Express.js, FastAPI, Spring Boot, REST APIs, Socket.io, JWT'],
  ['Databases and caching', 'PostgreSQL, MongoDB, MySQL, Redis, Prisma ORM'],
  ['Automation and testing', 'Playwright, Pytest, GitHub Actions, Cron'],
  ['Tools', 'Git, GitHub, Docker, Postman'],
  ['Core', 'Data Structures and Algorithms, Problem Solving'],
];

// ---------- module maps (owner, 5 Dec): how each piece of work is built. Words from docs/module-maps.md ----------
// [title, tech line]; the first entry is the core. A sketch, never a screenshot; ELOKA and Eko work in general words only.
const MAP_NOTE = 'How it’s built — a sketch, not a screenshot.';
const MAPS = {
  social: [['Platform core', 'React · Node.js · MongoDB'], ['Real-time posts', 'live feed · interactions'], ['Messaging', 'real-time chat'], ['Media', 'ImageKit uploads'], ['Notifications', 'Nodemailer'], ['Background jobs', 'Inngest'], ['App state', 'Redux Toolkit · React Router']],
  food: [['Order API', 'Node.js · Express · PostgreSQL'], ['Phone app', 'React Native (Expo)'], ['Sign-in and roles', 'JWT · role-based access'], ['Menu and cart', '15+ REST APIs'], ['Order tracking', 'real-time status'], ['Dashboards', 'analytics']],
  notebase: [['Answer API', 'FastAPI · PostgreSQL'], ['Notes app', 'React'], ['Semantic search', 'ChromaDB'], ['Reranking', 'cross-encoder'], ['Answers with citations', 'Groq (Llama 3)'], ['Sign-in', 'Supabase JWT'], ['Deploy', 'Docker']],
};
// the compact maps for the Experience stories, in the order of STORIES
const STORY_MAPS = [
  [['Scheduler', 'runs on its own'], ['Browser automation', 'Python · Playwright'], ['6 portals', 'up to 17 accounts each'], ['Run tracker', 'where and why it failed']],
  [['9-stage pipeline', 'runs unattended'], ['Reads the approval', 'email'], ['Creates the account', 'API platform'], ['Whitelists IPs', 'off-by-default switch'], ['Mails credentials', 'same thread, never twice']],
  [['Rule engine', 'deterministic'], ['Reads the ticket', 'cURL · raw HTTP · JSON · screenshot'], ['Finds every fault', 'one reply'], ['Rewrites wording', 'a model'], ['Fact guard', 'checks it again']],
  [['One board', 'React · TypeScript'], ['Live monitoring', 'two pipelines'], ['Request timeline', ''], ['“Needs a person”', 'anything unsure'], ['Right-or-wrong marks', 'on every reply']],
  [['Spring Boot core', '18 strict modules'], ['Partner journey', ''], ['Field and agreement', ''], ['Money and ledger', ''], ['Platform and audit', '']],
];

// ---------- placeholder pictures (drawn here until real screenshots arrive) ----------
function art(kind) {
  const open = '<svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Placeholder picture">';
  const bg = '<rect width="800" height="500" fill="var(--field)"/>';
  const r = (x, y, w, h, f, rx = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
  const c = (x, y, rad, f) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${f}"/>`;
  let s = open + bg;
  if (kind === 'social') {
    s += r(70, 60, 300, 380, 'var(--ground)', 22);
    s += c(112, 106, 22, 'var(--accent)') + r(146, 92, 150, 12, 'var(--ink)', 6) + r(146, 112, 90, 10, 'var(--field)', 5);
    s += r(92, 146, 256, 150, 'var(--field-soft)', 14) + r(92, 312, 200, 12, 'var(--ink)', 6) + r(92, 334, 240, 10, 'var(--field)', 5) + r(92, 354, 170, 10, 'var(--field)', 5);
    s += c(104, 404, 12, 'var(--ink)') + c(140, 404, 12, 'var(--field)') + c(176, 404, 12, 'var(--field)');
    s += r(420, 110, 250, 64, 'var(--ink)', 22) + r(444, 132, 150, 10, 'var(--ground)', 5) + r(444, 150, 100, 8, 'var(--field)', 4);
    s += r(480, 196, 250, 64, 'var(--accent)', 22) + r(504, 218, 170, 10, 'var(--on-accent)', 5) + r(504, 236, 110, 8, 'var(--on-accent)', 4);
    s += r(420, 282, 210, 64, 'var(--ink)', 22) + r(444, 304, 130, 10, 'var(--ground)', 5) + r(444, 322, 90, 8, 'var(--field)', 4);
    s += r(420, 384, 310, 54, 'var(--ground)', 27) + c(700, 411, 17, 'var(--accent)');
  } else if (kind === 'food') {
    s += r(280, 34, 240, 432, 'var(--ink)', 36) + r(292, 46, 216, 408, 'var(--ground)', 26);
    s += r(312, 70, 120, 14, 'var(--ink)', 7) + r(312, 94, 80, 10, 'var(--field)', 5);
    s += r(312, 124, 176, 108, 'var(--field-soft)', 14);
    s += '<path d="M 330 210 C 360 150, 400 200, 430 160 S 470 150, 474 140" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round"/>' + c(330, 210, 9, 'var(--ink)') + c(474, 140, 9, 'var(--accent)');
    const steps = [252, 296, 340, 384];
    steps.forEach((y, i) => { s += c(326, y + 8, 10, i < 3 ? 'var(--accent)' : 'var(--field)') + r(350, y, i === 1 ? 120 : 96, 10, 'var(--ink)', 5) + r(350, y + 16, 70, 8, 'var(--field)', 4); });
    s += r(312, 420, 176, 22, 'var(--ink)', 11);
    s += r(70, 150, 150, 200, 'var(--ground)', 20) + r(88, 170, 114, 76, 'var(--field-soft)', 12) + r(88, 262, 90, 12, 'var(--ink)', 6) + r(88, 284, 60, 10, 'var(--field)', 5) + r(88, 312, 114, 22, 'var(--accent)', 11);
    s += r(580, 110, 150, 280, 'var(--ground)', 20) + [0, 1, 2, 3].map(i => r(600 + i * 29, 330 - [70, 120, 96, 170][i], 20, [70, 120, 96, 170][i], i === 3 ? 'var(--accent)' : 'var(--ink)', 6)).join('') + r(600, 344, 110, 10, 'var(--field)', 5) + r(600, 132, 80, 12, 'var(--ink)', 6);
  } else {
    s += r(120, 60, 560, 64, 'var(--ground)', 32) + c(160, 92, 13, 'var(--accent)') + r(190, 86, 260, 12, 'var(--ink)', 6);
    s += r(120, 150, 560, 220, 'var(--ground)', 22);
    [0, 1, 2, 3].forEach(i => { s += r(150, 182 + i * 30, [470, 500, 430, 300][i], 12, i === 0 ? 'var(--ink)' : 'var(--field)', 6); });
    s += r(150, 316, 54, 30, 'var(--accent)', 15) + r(212, 316, 54, 30, 'var(--ink)', 15) + r(274, 316, 54, 30, 'var(--field)', 15);
    [0, 1, 2].forEach(i => { s += r(120 + i * 192, 394, 176, 62, 'var(--ink)', 16) + r(140 + i * 192, 412, 100, 10, 'var(--ground)', 5) + r(140 + i * 192, 430, 64, 8, 'var(--field)', 4); });
  }
  return s + '</svg>';
}
