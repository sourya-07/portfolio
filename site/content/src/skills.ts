// Copied word for word from design/demo/src/content.js and app.js (approved by the owner).
export const SKILLS = [
  ["Languages", "Python, JavaScript, TypeScript, SQL, Java, HTML, CSS"],
  ["Frontend", "React.js, React Native, Next.js, Vite, Tailwind CSS, Redux Toolkit"],
  ["Backend", "Node.js, Express.js, FastAPI, Spring Boot, REST APIs, Socket.io, JWT"],
  ["Databases and caching", "PostgreSQL, MongoDB, MySQL, Redis, Prisma ORM"],
  ["Automation and testing", "Playwright, Pytest, GitHub Actions, Cron"],
  ["Tools", "Git, GitHub, Docker, Postman"],
  ["Core", "Data Structures and Algorithms, Problem Solving"],
] as const;

export const EDUCATION = {
  heading: "Education",
  text: "B.Tech in Artificial Intelligence and Machine Learning, Newton School of Technology (ADYPU, Pune), 2024 to 2028",
} as const;

export const CERTIFICATES = {
  heading: "Certificates",
  items: [
    {
      title: "JavaScript Algorithms and Data Structures",
      issuer: "freeCodeCamp",
      href: "https://www.freecodecamp.org/certification/sourya_07/javascript-algorithms-and-data-structures-v8",
    },
    {
      title: "AI For Everyone",
      issuer: "DeepLearning.AI",
      href: "https://www.coursera.org/account/accomplishments/verify/F3SEC1EJ06B4",
    },
  ],
} as const;

export const ALONG_THE_WAY = {
  heading: "Along the way",
  items: [
    "A 100-day coding streak on CodeChef",
    "450+ DSA problems across CodeChef and LeetCode",
    "1,500+ GitHub contributions",
  ],
} as const;
