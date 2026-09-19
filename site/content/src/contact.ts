// Copied word for word from design/demo/src/body.html and app.js (approved by the owner).
export const CONTACT = {
  heading: ["Let's build", "something."],
  sub: "Send a message and watch it go through the queue.",
  /** The email pill copies the address on a press (phase 6g; the demo's idea 6): its label for two seconds after. */
  copied: "Copied",
  linkLabels: { email: "Email", github: "GitHub", linkedin: "LinkedIn", codechef: "CodeChef", leetcode: "LeetCode" },
  labels: { name: "Your name", email: "Your email", message: "Your message" },
  errors: {
    name: "Please tell me your name.",
    email: "This email address does not look right.",
    message: "Please write at least 10 characters.",
  },
  privacy:
    "I keep your name, email, company and message for 12 months so I can reply, and a scrambled form of your IP address, used only to stop spam. Nothing else is stored.",
  send: "Send message",
  /** Shown only without JavaScript (phase 9c F1): the form cannot send, so it points to email. */
  noscript: { before: "This form needs JavaScript. Please ", link: "email me", after: " instead." },
  again: "Send another",
  tracker: {
    title: "Your message is on its way.",
    steps: ["Received", "Sending", "Sent"],
    received: "Received. It is saved and waiting for its turn.",
    sending: "Sending. The worker has picked it up.",
    sentTitle: "Sent.",
    sent: "Thank you, {name}. I will reply to {email}.",
    delayedTitle: "Your message is saved.",
    delayed: "Saved. It will be sent shortly.",
    savedTitle: "Your message is saved.",
    savedBefore: "Your message is saved, but my mailbox is not answering. Please ",
    savedLink: "email me directly",
    savedAfter: ".",
  },
  // Phase 8: words that appear only while a message is being sent or when sending fails (not in the
  // built HTML). The fallback line and link are from the phase 8 brief; the mail subject and body labels
  // fill the `mailto:` link so nothing the visitor wrote is lost.
  live: {
    sending: "Sending",
    fallback: "I couldn't send this right now.",
    fallbackLink: "Email it to me instead",
    /** Heard by a screen reader after the email pill copied the address (phase 6g). */
    copiedAnnounce: "Email address copied",
    subject: "Message from {name}",
    body: { name: "Name", email: "Email", company: "Company" },
  },
} as const;
