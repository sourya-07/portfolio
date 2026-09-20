// Copied word for word from design/demo/src/content.js (approved by the owner).
export const STORIES = [
  {
    "gate": "Bank statements",
    "title": "Bank statements that collect themselves",
    "text": "Scheduled browser automation pulls statements from 6 banking and aggregator portals, for up to 17 corporate accounts on each. It saves the team 2–4 hours of manual downloading every day, and a tracker shows exactly where and why a run failed.",
    "chips": [
      "6 portals",
      "2–4 hours saved a day",
      "Python, Playwright"
    ]
  },
  {
    "gate": "Credentials",
    "title": "From approval to live credentials, with no engineer in the loop",
    "text": "A nine-stage pipeline reads the onboarding approval, creates the API account, whitelists the IPs and mails the live credentials on the same thread. Every irreversible step sits behind its own off-by-default switch, and no partner is set up or mailed twice.",
    "chips": [
      "9 stages",
      "1,286 unit tests",
      "Runs unattended"
    ]
  },
  {
    "gate": "Support replies",
    "title": "A reply engine that finds every fault, not only the first",
    "text": "It reads a partner’s ticket from a cURL command, raw HTTP, JSON or a screenshot, and answers with every problem in one reply and a corrected request. Rules decide what is right. A model only rewrites the wording, and a fact guard checks it again.",
    "chips": [
      "3,236 tests",
      "Runs every 15 minutes",
      "Deterministic by design"
    ]
  },
  {
    "gate": "Dashboards",
    "title": "One board where a person steps in",
    "text": "A React, TypeScript and Vite console sits over both pipelines: live monitoring, a request timeline, a “Needs a person” page for anything the automation is unsure about, and right-or-wrong marking on every sent reply.",
    "chips": [
      "React 18, TypeScript",
      "FastAPI services",
      "Two pipelines, one board"
    ]
  },
  {
    "gate": "ELOKA",
    "title": "ELOKA, a white-label portal for money transfer, bill payments and more",
    "text": "ELOKA lets a business offer financial services such as money transfer (DMT) and bill payments (BBPS) under its own brand. I build its partner platform: one Spring Boot service split into 18 strict modules, covering sign-up, identity checks, credit eligibility, a staff review console, field visits, e-signed agreements, payments and a double-entry ledger, with privacy built in from the first step.",
    "chips": [
      "650+ tests",
      "Java, Spring Boot",
      "Next.js, TypeScript"
    ]
  }
] as const;
