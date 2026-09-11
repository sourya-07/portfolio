# Portfolio website plan — Sourya

Written 5 Dec 2026. Second version, after a full check. Status: **the plan is complete and waiting for your yes.** A first clickable design demo exists. No website code has been written.

This file has two parts:

1. **In easy words** (for you). Read this part.
2. **Work sheet** (for the AI helpers). You don't need to read it.

## What changed after the check

A separate Fable helper at the highest thinking effort checked the first version against your resume, both reports, your photo and the Lusion pictures. It rated that version **6.5 out of 10**. Your facts and numbers were all correct. The problems were in other places, and all of them are fixed in this version.

| What was wrong in the first version | What this version does |
| --- | --- |
| It would have put some sensitive Eko numbers on a public site without asking you | It asked you. You have since said the reports hold nothing confidential, so they may be used |
| A visitor's message could get stuck with nobody knowing | Messages are always saved, retried for about two days, and there is a way to see and resend stuck ones |
| The "your message is moving" tracker could show something untrue | It now only says what really happened, and offers your email if sending fails |
| The avatar steps did not match what the tool can really do | Rewritten against the tool's real settings; glasses are built separately so they stay sharp |
| My notes about your internship would have sat inside the code folder, which may go on GitHub one day | Notes and code now live in separate folders |
| Your resume PDF has visible mistakes, and the site was going to offer it for download | New question 7 |
| One 3D library was far too heavy for a few floating objects | Removed; replaced with a few lines of our own code |
| Colours: your blazer is pale mint, not sage; your glasses may be silver, not gold | Corrected; I ask you about the glasses |

**Your answers so far (5 Dec):**

- The name on the site is **Sourya**, as on your resume.
- The monthly reports hold nothing confidential, so the site may use them. For **ELOKA** you asked for more care: it is described only as a white-label portal where a business can offer services like money transfer (DMT) and bill payments (BBPS), plus the kind of work you do on it. I read only the short notes file in the requirements folder to understand the product. Nothing from that folder is copied anywhere.
- The site must show you as more than an automation person: **frontend (React, React Native), backend, AI and machine learning, system design (including Redis and queues) and automation**. There is now a "What I do" section for this.
- GitHub contributions: **1,500+** (your resume still says 500+, so the resume needs the same update).
- Yes to downloading three.js for the demo.
- **Yes to uploading your passport photo to Higgsfield** for the real avatar. I state the cost before spending credits.
- Your glasses are **silver**.
- **Postgres only** for the backend. No Redis in this project (it stays in your skills list).
- The look is **Mint**.
- Phones: design for **both Android and iPhone**.
- Overnight 5 Dec: finish the avatar and put it in the demo; I choose the drawing; no website code. **Done:** the avatar made from your photo is in the demo and on its own test page, `design/avatar-viewer/Avatar-viewer.html`. It cost 79 of the 150 credits. **You looked at it and chose the earlier hand-built avatar instead** ("new avator is not looking good, previous one was better"). The demo uses the hand-built one again. The generated files are kept in `assets-src/avatar/` but not used, and no more credits are spent on it.
- **The result must be the same:** nothing may be worse than the demo when compared side by side, and everything in the plan gets built.
- **Sonnet builds the easy steps** (setup, page shell, text content, 3D objects, phone and accessibility pass, going live). Opus builds the rest.
- **Effort rule (your latest):** only medium and high, for Fable, Opus and Sonnet. Easy work at medium, everything else at high. The plan was reworked for this: hard steps are cut into small pieces and Opus moves the demo's working code instead of inventing it.
- **Avatar budget: up to 150 Higgsfield credits** (you had 553). I stop and ask if it would go over.
- The site shows **souryagupta2005@gmail.com**. No phone number.
- Project screenshots: you will send them **after the whole build is complete**. Until then the drawn placeholders stay.
- **No resume download** for now.

**The clickable demo exists:** `design/demo/Portfolio-demo.html`. Double-click it. It has every section, the Mint look (the other two looks can still be switched on inside it), and the hand-built avatar you chose.

**My rating of this plan: 9 out of 10.** What keeps it from a 10: the hosting choice is still open, and the site's speed on a real Android phone and iPhone can only be measured once it is built.

---

# Part 1 — In easy words

## What you asked for

A portfolio website for you that feels like lusion.co: a 3D world that moves as you scroll, with **your own avatar** standing where their astronaut stands. Your experience comes from your two monthly reports, the rest from your resume. It should have a real backend: Node.js, TypeScript, Postgres, and an email worker that uses Nodemailer for the contact form.

The plan came first. At your request a first clickable design demo was then built. The real website code starts only after you approve the design.

## The idea

First, the site says plainly what you are: an engineer who works across frontend, backend, AI and machine learning, system design and automation. The headline and the "What I do" section carry that.

Then the way the page **moves** borrows one idea from the systems you build: **a job goes in, moves through steps by itself, and comes out done, with nobody pushing it.**

So the website works that way too. **Scrolling the page follows one job from start to finish.** Each part of the page is one step. Your avatar is the guide. The last step is real: when a visitor sends you a message, they watch it go step by step (received, being sent, sent). That one moment shows your backend skill better than any list of skills.

No other student's portfolio can use this idea, because it comes from your own work.

## What we take from Lusion, and what we don't

We take their **way of building**, not their artwork.

| We take (the technique) | We do not copy (their art) |
| --- | --- |
| One 3D scene behind the whole page | Their astronaut |
| Scrolling moves the camera and the scenes | Their stickers, crystals and cross shapes |
| A big rounded 3D window at the top, with objects that react to the mouse | Their lavender and blue colours |
| A line that draws itself as you scroll | Their font (it is a paid font) |
| Project cards that lean a little as you scroll | Their words, project pictures and video |
| Zooming into a screen to go from a light page to a dark world | Their logo style |
| A character flying through a tunnel | |
| A big friendly "let's talk" ending | |

I studied their animations frame by frame: the loading screen, how the objects follow the mouse, the menu, the card hover, the jump into a project page, every scroll scene and the phone view. About 400 pictures are saved in the `reference` folder, and the work sheet has a table of 18 animations with what each does, how long it takes, and what our own version will be.

A straight copy would look like a copy and could get you into trouble. A site with their craft and your own identity is better for a portfolio anyway.

One difference on purpose: their page does not really scroll (the site fakes it). Ours scrolls normally, so the keyboard and the scrollbar work as people expect.

## The page, top to bottom

1. **Hello.** Your name, one line about what you do, and a big rounded 3D window. Your avatar stands inside it and looks toward the mouse. Small 3D objects from your work (a model graph, a database, a key, a bank statement, an envelope, a ticket, a tick mark) float and bump around him.
2. **About.** A short statement about you, and four real numbers.
3. **What I do.** Five wide rows: Frontend, Backend, AI and machine learning, System design, Automation. Each has one sentence and the technology you use for it.
4. **Experience.** AI Automation Intern at Eko. A small marker moves along a line and stops at four or five points. Each point opens one story from your internship.
5. **Projects.** Your three resume projects as large cards (Social Media app, Food Delivery app, NoteBase). Each opens its own page.
6. **Skills, education, certificates.** A clean list. No fake percentage bars.
7. **The run.** A laptop on the page shows your avatar. Scrolling zooms into the screen, the page turns dark, and the avatar flies through a tunnel of gates that light up one by one.
8. **Contact.** "Let's build something." The avatar waves. The visitor sends a message and watches it go.
9. **Footer.** Links and back to top.

On a phone it is the same story with lighter 3D. If a device cannot run 3D at all, the visitor still gets every word and a still picture of the avatar.

## Your avatar

**Decided on 5 Dec: the hand-built avatar.** It is a character made of simple shapes in code, with swept-up dark hair, silver glasses, the pale mint blazer, the white turtleneck and the small lapel pin. It stands, floats, falls through the tunnel, waves and cheers, and its head follows the mouse.

What was tried first: a 3D model generated from your passport photo (79 Higgsfield credits). You compared the two and preferred the hand-built one. The generated files are kept, unused. No more credits are spent on this.

What is left for the avatar: any polish you ask for when you review the demo.

## Who does what, and how hard each one thinks

Think of it as a small office. **Fable** plans, designs and checks. **Opus** builds the hard and middle pieces. **Sonnet** builds the easy pieces (you chose this on 5 Dec; it uses less of your limit). Fable never builds the real website code, and the builders never decide the design.

If a piece from Sonnet comes back worse than the demo, it is redone by Opus, not patched.

**Effort (your latest rule, 5 Dec): only medium and high, for all three models.**

| Kind of task | Effort | Examples |
| --- | --- | --- |
| Easy | medium | Setup, text sections, small fixes, notes, simple tests |
| Medium and hard | high | 3D scenes, the tunnel, scroll movement, API, database, the email worker, the contact form, speed work, checks |

Hard work at high instead of xhigh carries a little more risk of a piece needing a second try. The plan was reworked so that this risk stays small:

1. **Move, don't invent.** The demo already has working code for the hero scene, the tunnel, the avatar, the scrolling and the message tracker. Opus moves that proven code into the real site instead of writing it from nothing.
2. **Smaller pieces.** Each hard step is cut into two to four small pieces. A small piece at high is safer than one big piece at xhigh, and a mistake costs less to redo.
3. **A check after every piece.** Fable compares each piece with the demo, with pictures at three screen sizes, before the next one starts.
4. **A clear stop.** If a piece fails twice at high, I stop and ask you. Only you can allow xhigh for that one piece.

One builder works at a time, because your Mac has 8 GB of memory.

### The result must not be any worse (your rule, 5 Dec)

Lower effort is only a way to save your limit. It must not show in the result. So:

- **Nothing may look or work worse than the demo.** Every finished piece is put side by side with the demo, at desktop, tablet and phone size. If it is worse in looks, movement, words or behaviour, it is not accepted and is redone.
- **Everything in this plan gets built.** That includes the two ideas the demo does not have yet: the hero object unfolding into the Experience track, and the sent message flying as a 3D object.
- **Quality wins over saving.** If a piece cannot reach the demo's level at high after two tries, I stop and ask you for xhigh on that one piece. I never quietly accept a weaker result.
- **You see the comparison.** At each of your look-ins and at the end, you get a page of before-and-after pictures, section by section, plus a tick list of every item in the plan.

### Model selection, step by step

| Step | Who builds | Effort | Who checks | Effort |
| --- | --- | --- | --- | --- |
| Your changes to the demo | Fable | high | You | |
| Polishing the hand-built avatar | Fable | high | You | |
| 4a. Project setup | Sonnet | medium | Fable | medium |
| 4b. Page shell, colours, fonts, menu | Sonnet | medium | Fable | medium |
| 4c. The 3D stage (loads after the text, falls back to a still picture) | Opus | high | Fable | high |
| 4d. Scrolling and drawing 3D into page areas | Opus | high | Fable | high |
| 5. The content: all sections and project pages | Sonnet | medium | Fable | medium |
| 6p. The 3D objects (envelope, key, laptop, gates) | Sonnet | medium | Fable | medium |
| 6a-1. Hero window and avatar | Opus | high | Fable | high |
| 6a-2. Floating objects that react to the mouse | Opus | high | Fable, then you | high |
| 6b. Ribbon and project cards | Opus | high | Fable | medium |
| 6c. Experience track | Opus | high | Fable | medium |
| 6d-1. Laptop zoom, light page to dark world | Opus | high | Fable | high |
| 6d-2. Avatar floating and the three lines | Opus | high | Fable | high |
| 6d-3. The tunnel | Opus | high | Fable, then you | high |
| 6e. Contact scene | Opus | high | Fable | medium |
| 7a. Database and API | Opus | high | Fable | high |
| 7b. Email worker: take a job, send, retry | Opus | high | Fable | high |
| 7c. Email worker: stuck jobs, daily limits, repair tools | Opus | high | Fable | high |
| 8. Contact form and live tracker | Opus | high | Fable | high |
| 9a. Speed: measure, then fix the three biggest problems | Opus | high | Fable | high |
| 9b. Phones, accessibility, search basics | Sonnet | medium | Fable | medium |
| 9c. Security check | Fable | high | | |
| 10. Going live | Sonnet | medium | Fable, then you | high |

## The steps, and where you decide

| Step | What happens | Stop for you |
| --- | --- | --- |
| 0. Setup | You answer the questions below. I make the folders and a notes file. | |
| 1. Look and words | The look is chosen: **Mint**. The words are the ones in the demo; you correct any of them when you review it. | Part of the demo review |
| 2. Avatar | Chosen: **the hand-built avatar**. Any polish you ask for goes into the demo. | Part of the demo review |
| 3. Full design demo | **Built** (`design/demo/Portfolio-demo.html`). Next: your changes, and the two ideas it still lacks (the hero object unfolding into the Experience track, the sent message as a 3D object). | **Stop 3:** approve the demo. This one review now covers the look, the words and the avatar |
| 4. Base of the site | The project is set up: pages, fonts, colours, smooth scroll, the empty 3D stage. | |
| 5. The content | All sections with your real text. The site is already readable here. | |
| 6. The 3D | Scene by scene. You get a look after the first scene and after the tunnel scene, on your Mac and your phone. | Two quick looks |
| 7. Backend | Database, contact API, the email worker. | |
| 8. Contact form | The form and the live message tracker. | |
| 9. Polish | Speed, phones, accessibility, security check, search-engine basics. | |
| 10. Going live | Hosting, domain, the real mailbox. | **Stop 4:** you say "go live" |

**Code for the website only starts after Stop 3.** Steps 1 to 3 are design only.

## What I need from you

Short answers are fine. Where I give a default, I will use it if you say nothing.

1. **Your name on the site.** Answered: **Sourya**, as on your resume.
2. **Contact details shown publicly.** Answered: **souryagupta2005@gmail.com**, no phone number. CGPA stays off unless you ask for it.
3. **Your Eko work.** Answered: the reports may be used. ELOKA is the exception: only a general description (a white-label portal for services like DMT and BBPS, and the kind of work you do on it). The names of checks, roles, fees and rules stay out. Your URN and internal folder names stay out everywhere. You will see every word in the demo before it goes live.
4. **Your photo and an outside tool.** Answered and finished: you said yes, the avatar from the photo was made (79 credits), and you chose the hand-built avatar instead. Nothing more is uploaded.
5. **About the photo.** Answered: your glasses are **silver**. More photos are not needed, because the avatar is hand-built.
6. **Project pictures.** Answered: you send them after the whole build is complete; placeholders until then. When you do, please send a few screenshots of each of your three projects, with no other people's names or photos showing. If that is hard, I can run the projects on your Mac from GitHub, one at a time, and take them myself.
7. **Your resume PDF has mistakes that visitors would see.** Answered: **no download for now.** The top line prints "SOURYA[0pt]", the email shows as raw link code and its link is broken, the "&" is missing in three places (for example "Artificial Intelligence Machine Learning"), and the internship is not in it. Default: the site offers no resume download until you give me a corrected file. If you send me the source file, fixing it is a small separate job.
8. **Your phone.** Answered: design for both Android and iPhone. I test at phone size on your Mac, and you try it on your own phone at the two look-ins.

Not needed yet (I will ask at step 7 and step 10): which mailbox sends and receives contact mail, where to host, and whether you want a domain name. The website itself can be hosted for free. The backend (API, worker and database) will probably cost a few dollars a month, or be free with limits. I will show you the options with prices.

## What each yes allows

| When you say yes to | It allows |
| --- | --- |
| This plan | Making folders and a notes file; downloading one free, open-licence font family for the Mint look |
| Question 4 (done) | It allowed the one photo upload and up to 150 credits; 79 were used. Nothing more is spent |
| Stop 3 | Creating the website's code folder, installing its libraries, and keeping a save history on your Mac |
| Step 7 | Adding two new databases and one new user to the Postgres already on your Mac. Nothing else in it is touched |
| Step 9 | Downloading a test browser, if the right one is not already on your Mac |
| Stop 4 | Hosting, domain, the real mailbox, putting code on GitHub |

## What will never happen without your yes

- Uploading your photo, or any document, to an outside service
- Using your PAN card image for anything (it is on your Desktop; this project never touches it)
- Spending Higgsfield credits
- Downloading fonts, tools or new software, or updating Node
- Sending a real email
- Putting code on GitHub, creating a branch, or putting the site online
- Touching your other projects, their databases or their running servers
- Changing your resume or your old portfolio

## Honest limits

- The avatar is a stylised character, not a portrait. It carries your look (hair, glasses, blazer, turtleneck, pin) rather than your exact face. That was your choice after seeing both versions.
- A site like Lusion's is built by a specialist studio over months. This plan gets the same kind of experience in a smaller, focused form: one long page, six scenes, one character.
- Several tools this plan uses have had big new versions recently. Builders must read the current instructions for each tool instead of trusting memory. This is a written rule in the work sheet.

---
---

# Part 2 — Work sheet (for the AI helpers)

Everything below is for whoever plans, builds or checks. Read all of it before starting any phase.

## 0. Ground rules

1. **Design before code.** The folder `site/` is not created before Stop 3 is approved. Phases 0 to 3 write only under `design/`, `assets-src/`, `docs/`, `reference/` and the root files `PLAN.md` and `NOTES.md`. One stated exception: the avatar test viewer in `design/avatar-viewer/` (Phase 2) is a design tool and is never shipped.
2. **Model split and effort.** Fable (`model: "fable"`) plans, designs, briefs, reviews and commits. Opus (`model: "opus"`) builds the hard and middle pieces. Sonnet (`model: "sonnet"`) builds the easy pieces: 4a, 4b, 5, 6p, 9b and 10 (owner, 5 Dec 2026, picked "Easy steps only" when asked which steps Sonnet should build). A Sonnet piece that the comparison marks "worse" is redone by Opus at `high`, not patched by Sonnet. Building never runs on Fable. This permission to use Fable covers this portfolio project only. **Effort: only `medium` and `high`, for all three models** (owner, 5 Dec 2026, latest word: "can we go with effort high and medium for both models ? if you wnat you can replan at xhigh for this input"). Easy = `medium`; medium and hard = `high`. Never `xhigh` or `max` during the build. This replaces the two earlier rules of the same day. Because hard work now runs at `high`, three things are required: (a) every brief for a piece that exists in the demo names the demo file and function to port (`design/demo/src/scene.js`, `avatar.js`, `app.js`) and says "keep the behaviour and the numbers"; (b) hard phases are split as in section 9, one small piece per builder run; (c) Fable checks each piece against the demo before the next starts. Two failed fix rounds at `high` on the same piece: stop and ask the owner, who alone may allow `xhigh` for that piece. Log any such exception in `NOTES.md`.
3. **One builder at a time.** The Mac has 8 GB. Never two heavy jobs together (build, test run, dev server plus browser capture, large downloads). Check `ps` and `lsof` for other sessions' work first. Ports seen in use on 5 Dec: 3003, 3308, 3309, 5432, 6379, 8080, 8091, 9090, 27017 (and 5000, 7000 held by macOS). Use web `5180`, API `5181`.
4. **Database safety.** Postgres is the local Homebrew server (18.6, port 5432), shared with other projects. Phase 7 creates one role `portfolio_app` that owns exactly two databases, `portfolio_dev` and `portfolio_test`, and connects only as that role. Test setup aborts unless `current_database() = 'portfolio_test'`. Never read, change or drop any other database or role.
5. **Two folders, on purpose.** Planning material (this file, `NOTES.md`, `docs/briefs/`, `design/`, `assets-src/`, `reference/`) stays in the `Portfolio/` root and is **never** in a git repository: it carries internship facts and machine details. The website lives in `Portfolio/site/`, which becomes its own git repository in Phase 4 (`main` only; no other branch without asking). Commit locally after each phase passes its checks. A builder never commits. No Claude attribution line in commit messages. **No push without the owner's word**, and before any push: a secrets scan of `site/`.
6. **Read the docs, not memory.** Before using any library in section 6, the builder reads its current documentation for the installed version. Several are new majors (React Router 8, Vite 8, Zod 4, Nodemailer 10, Vitest 5, Express 5). Pin exact versions. Never install a version whose tag is `rc`, `beta`, `next` or `dev`.
7. **Privacy.** No secret in the repo: `.env` is ignored, `.env.example` is committed. No personal detail goes to an outside service without the owner's yes. The site makes **no request to any third party at runtime**: fonts, models, decoders and lighting are all self-hosted (check drei helpers that default to a CDN, such as environment presets and decoder paths, and give them local files or do not use them).
8. **Sources of truth for content.** `~/Desktop/ResumeNewset.pdf`, `~/Desktop/sourya_gupta_montlyReport.pdf` (the file name is spelled that way), `~/Desktop/sourya_gupta_monthlyReport2.pdf`, and for project pages the README of the owner's own public repository for that project. Never invent a number, an employer, a quote or a result. Every number on the site must be traceable to one of these (section 3). The URN in the report headers is never used. The owner's own statements also count (5 Dec: 1,500+ GitHub contributions; Redis and queue systems; frontend with React and React Native); note each one in `NOTES.md` because the resume does not show them yet. **ELOKA requirement documents** (`~/Desktop/ELOKA/ELOKAA/docs/requirements/`) are confidential: the owner allowed reading them for understanding only. Never copy, quote or paraphrase them into any file of this project, and never put a rule, amount, role name or check name from them on the site.
9. **Original work.** Nothing from lusion.co is reused: no asset, image, font, text, model or colour value. `reference/lusion/` is for studying technique only.
10. **Progress log.** `NOTES.md` in the `Portfolio/` root: the owner's answers, approvals (who, date), one entry per phase (what was built, checks run with results, commit hash, open points), each change of effort level, any code review that is owed.
12. **No downgrade (owner, 5 Dec 2026: "I want the result same, there should be no downner anywhere when we compare, according plan comple").** The demo (`design/demo/Portfolio-demo.html`, Mint look) is the reference. A piece is accepted only when, side by side with the demo at 1440, 768 and 390 wide, it is equal or better in layout, type, colour, motion, content and behaviour. "Close enough" is not a pass. Every item of this plan must be built, including what the demo lacks (the hero token unfolding into the Experience track, section 1.1 row M8; the sent message as a 3D token, section 2.2). Effort never excuses a weaker result: after two failed fix rounds at `high`, stop and ask the owner for `xhigh` on that piece. The comparison pictures and the completeness list (section 8) go to the owner at each look-in and at the end.
11. **"Checks green" means:** type check, lint (ESLint with typescript-eslint), unit tests and the production build all finish with zero errors. For code phases, a CodeRabbit review of the staged change runs before the commit (the owner's standing rule is that code review means CodeRabbit); if it is skipped for the hourly limit, log it as owed and run it later.

## 1. What the reference site does (measured 4–5 Dec 2026)

Opened lusion.co in a real browser (Apple M3, Metal), scrolled the whole homepage and read about 75 frames. `reference/lusion/` keeps 63 of them: `dsheet1–3.jpg` (hero to tunnel start), `sheet1–2.jpg` (project grid end to footer), `b3-load.jpg` (hero), `a1-top.jpg` (the closing "work together" scene), `a3-top-mouse-right.jpg` (the About page hero).

- One full-screen `<canvas id="canvas">` at device size, plus a small canvas and a transition overlay canvas. `html` and `body` are `overflow: hidden`; document height equals the window. Scroll is fully virtual.
- Built with Astro (`/_astro/hoisted.*.js`). Loaded fonts reported by the browser: Aeonik, IBM Plex Mono, a custom mono. Video from Vimeo.
- Sequence: (1) light hero, tagline, rounded dark panel with physics-driven glossy objects; (2) large headline, a ribbon line drawn by scroll, a small video tile that grows and warps into a full-width reel panel; (3) two-column grid of 12 project cards drawn in WebGL, leaning with scroll speed, titles rolling in by line; (4) headline plus a tablet showing an astronaut; the tablet zooms until its screen is the viewport and the page turns black; (5) a three-line sentence whose words spread and fly past, the astronaut falls into a wireframe tunnel with glowing blocks that changes colour, then a blue room, then shattering glass; (6) "Let's work together!" with the astronaut, stickers and crystals; (7) white footer; (8) a black strip that loads the next page if you keep scrolling.
- Sound was not captured (version 1 of our site has no sound).

### 1.1 Animation reference (captured 5 Dec 2026)

A second pass recorded the motion itself: 330 more frames with timestamps in `reference/lusion/motion/`, tiled in `reference/lusion/motion/sheets/` (`load`, `ptr`, `header`, `card`, `scroll-1…9`, `phone-1…4`). Scroll frames are 100 px of wheel apart at 1440 × 900. Times are read from frame timestamps, so they are good to about 0.15 s. This table is the motion brief: the middle columns are what Lusion does, the last column is what we build. We copy the behaviour, never the artwork.

| # | Animation | Trigger | What happens (measured) | Sheet | Our version |
| --- | --- | --- | --- | --- | --- |
| M1 | Loading screen | Page load | Black screen; a small bar fills in the centre; a three-digit counter in the corner rolls 000 → 100 (about 3 s on this connection); the bar folds into the logo mark; a diagonal light wipe reveals the page in about 0.4 s | `load` | Counter and bar in our look; the bar turns into the first "job token"; text is already readable underneath (ours never blocks reading) |
| M2 | Header and tagline entrance | After the wipe | Wordmark, buttons and the tagline's three lines slide up one after another from behind a mask, about 1 s in total | `load` | Same masked line-by-line rise for below-the-fold headings; the hero text itself is never hidden (2.5) |
| M3 | Hero objects | Idle and pointer | About 20 glossy pieces drift and collide inside a rounded panel (radius about 20 px); the cluster is pulled toward the pointer and regroups in under 1 s | `ptr` | 8–14 job tokens with the small solver; the avatar's head follows the pointer |
| M4 | Button hover | Pointer | Pill buttons change fill colour over 0.4 s; link pills over 0.2 s | `header` | Same timings, our colours |
| M5 | Menu | Click | Not a full-screen menu: a small card drops under the button with four links, a newsletter box and a dark strip; a hovered row gets a tinted bar and an arrow; on close the card tilts and falls away with a fade, about 0.4 s | `header` | Small drop card with section links and "Let's talk"; same tilt-and-fall close |
| M6 | Headline rise | Scroll into view | Large headings rise line by line from behind a mask; body text fades in by line | `scroll-1` | Same |
| M7 | Ribbon | Scroll | A thick rounded line draws itself along a curved path as you scroll, passing behind and in front of content; a second one in another colour appears later | `scroll-1`, `scroll-2` | One ribbon in the accent colour that links About to Experience |
| M8 | Tile that becomes a full-width panel | Scroll, about 600 px | A small tinted picture tile grows to the full content width; it bends like a sheet while it travels; its tint changes to full colour; two words slide together and a play button appears between them | `scroll-1` | The hero window's token travels down and unfolds into the Experience track |
| M9 | Project cards | Scroll, about 2,000 px for 12 cards | Two columns; each card leans (a parallelogram skew) in proportion to scroll speed and settles flat when scrolling stops; titles roll up by letter | `scroll-1`, `scroll-2` | Same lean on High with a mouse; plain images elsewhere |
| M10 | Card hover | Pointer | An arrow slides in before the title and the title shifts right; the picture does not change | `card` | Same, plus a slight picture zoom |
| M11 | Card to project page | Click | Other content fades; the clicked picture grows to fill the screen with a small tilt and motion blur (about 0.9 s); fade through dark (about 0.7 s); the project page fades in (about 0.6 s); a "Back" pill appears top left | `card` | Picture grows to fill, then the project page; under reduced motion a plain cross-fade |
| M12 | Device zoom | Scroll, about 400 px | A tablet lying at an angle straightens and grows until its black screen is the whole window; the page is now dark | `scroll-3` | A laptop showing the avatar at work; same zoom, light to dark |
| M13 | Character push-in | Scroll, about 1,200 px | The figure floats in black, arms out, slowly nearer; a faint rainbow ring glows behind | `scroll-3` | The avatar floats; ring in the look's accent |
| M14 | Sentence, then fly-past | Scroll, about 2,300 px | A three-line sentence fades in over the figure and holds; the figure turns and drops away; then the words spread apart and grow until they pass the camera | `scroll-3`, `scroll-4` | Three short lines of our own, same spread-and-pass |
| M15 | Tunnel | Scroll, about 8,000 px | The figure tumbles down a tunnel of wire frames and glowing blocks; four colour phases (white, teal with red, green, pink rings), each about 2,000 px; then a blue room and breaking glass | `scroll-5…9` | A tunnel of pipeline gates that light in order; three colour phases from the look; about 3 screens long, not 9 |
| M16 | Closing scene | Scroll | Large two-line call to action; the figure waves; cut-out stickers and crystals drift | `sheet2` (first pass) | "Let's build something"; the avatar waves; job tokens drift |
| M17 | Next-page strip | Scroll past the footer | A dark strip names the next page; scrolling on loads it | `sheet2` | Not used (one long page) |
| M18 | Phone | 390 wide | One column; header is the wordmark and one round menu button; the headline wraps to four lines; the reel becomes a strip of repeating words; cards are single column; the 3D scenes all still run | `phone-1…4` | Same story in the stacked layout at Medium tier; our headlines stay at two lines |

Measured layout and timing values (for scale only): hero tagline 36 px on a 39.6 px line; body 16 px; button labels 14 px, weight 500; pills fully round; panel radius 20 px; side margins `max(5vw, 40px)`; a 12-column grid with a 2vw gap. Most transitions run 0.3–0.6 s on two curves, `cubic-bezier(0.4, 0, 0.1, 1)` and `cubic-bezier(0.35, 0, 0, 1)`. Easing curves are not artwork; use the same two.

Scroll budget: Lusion's homepage is more than 17,500 px long at this size and the dark scenes take over half of it. Ours is shorter: about 9 to 10 screens in all, with the tunnel at about 3.

## 2. Design brief

### 2.1 The idea

> On this page, **the way Sourya's automations carry a job through steps with nobody pushing it** becomes **the scroll itself**: each section is a step, the avatar is the guide, and the last step is the visitor's own message really being saved, queued and sent.

Competitor test: another student's portfolio cannot use this sentence, because it rests on the internship work.

### 2.2 The one live thing

The contact form. After submit, the message appears as a 3D token and moves through real stages read from the API: **Received → Sending → Sent** (section 5.2 defines exactly what each means and what is shown when something fails). It works with a thumb on a phone and has a plain fallback: a text status line, and a `mailto:` link with the text filled in if the API cannot be reached.

### 2.3 Sections and their content

| # | Section | Content (source) | 3D |
| --- | --- | --- | --- |
| 1 | Hello | Name in the `h1`; one-line statement; one supporting sentence; buttons "See my work" and "Let's talk" | Rounded window: avatar idle, head follows the pointer; 8–14 job tokens pushed by the pointer |
| 2 | About | Statement (25 words or fewer); short paragraph; four numbers | Ribbon line drawn along scroll |
| 2b | What I do | Five areas, each with one sentence and its technology: Frontend, Backend, AI and machine learning, System design, Automation (section 3.4) | None; rows change tone on hover |
| 3 | Experience | AI Automation Intern, Eko, Jul 2026 – Jan 2027; four or five stories (section 3.2) | Track: a token passes one gate per story. Stacked layout: a vertical list |
| 4 | Projects | Three resume projects; optional fourth: the public Eko repository | High tier with a mouse: image planes in WebGL that lean with scroll speed. Touch and Medium tier: plain images |
| 5 | Skills, education, certificates | Resume lists; B.Tech row; two certificates with verify links; achievements | None (a rest for the eye) |
| 6 | The run | Three short lines of text | Laptop zoom, light to dark; avatar flies through a tunnel of gates that light in order |
| 7 | Contact | Heading; form; live tracker; direct links; one privacy line | Avatar waves; tokens drift; the sent message becomes a token |
| 8 | Footer | Links, credit line | None |

Also: a full-screen menu (section links), a short loading indicator that never hides the text, `/work/<slug>` project pages, a 404 page.

Each `/work/<slug>` page: what the problem was, what was built, the stack, links, 3–6 screenshots. These pages do not load the 3D code.

### 2.4 The look: Mint (chosen 5 Dec); two alternatives kept in the demo

The owner picked **A. Mint**. B and C stay switchable in the demo only; the site is built in Mint. All three are original. None uses Lusion's lavender and blue. Colour values are sampled and tuned in Phase 1; the photo's blazer measures as a pale, cool mint (about RGB 182, 203, 202).

| Look | Ground / ink | Accent | Dark scenes | Feel |
| --- | --- | --- | --- | --- |
| A. Mint (my pick) | Off-white paper / deep green-black | The blazer's pale mint as the field colour, one warm amber for actions | Forest black | Calm, personal; the colours come from the owner's own photo |
| B. Night shift | Near-black / white | Mint glow | Dark throughout; light sections are inverted panels | Systems running at night |
| C. Signal | White / black | One vivid signal colour (orange or lime) on tokens and actions | Black | Sharp, graphic, monochrome 3D |

Type: one open-licence grotesque family for everything, self-hosted, with tabular figures for numbers. Two faces at most. The font family for Mint is chosen with the owner at the demo review and downloaded in Phase 4b (covered by the owner's yes to this plan). The demo uses Avenir Next, which is already on the Mac but is not free to ship on a website.

Buttons: one shape decided once (fully round or square). Headlines two lines or fewer at every width. Running text 16 px or larger in full ink.

### 2.5 Motion

- Native scroll with smoothing (Lenis) on desktop. No smoothing on touch devices or under reduced motion.
- GSAP ScrollTrigger timelines own every scroll-linked move. Scroll progress lives in a plain store read inside the render loop; React does not re-render per frame.
- **Text is never hidden by CSS.** The built HTML shows every word. Entrance start states (16–32 px lower, transparent) are applied by JavaScript after the page is interactive, and only to elements below the first screen. The hero text is never animated from hidden. Order: heading, then text, then picture, 60–90 ms apart, once.
- Every control has hover, press and focus feedback.

### 2.6 The avatar: hand-built (owner's choice, 5 Dec)

The avatar is built in code from simple shapes (`buildAvatar` in `design/demo/src/scene.js`): swept-up dark hair, thin-rim glasses with silver frames, pale mint blazer with lapels and a pin, white turtleneck, dark trousers and shoes. Proportions are stylised (a larger head, simple hands). No model file and no texture: it loads with the 3D code.

Poses, blended by weight: idle (breathing), desk, float, wave, cheer; falling in the tunnel uses the float pose with a tumble. The head turns toward the pointer within a small range. Three finishes exist in the demo (soft clay, blocky, cartoon); the site ships one, chosen at the demo review (default: soft clay).

A model generated from the owner's photo was made and rejected by him (section 4). Do not bring it back unless he asks.

### 2.7 Tiers, layout mode and reduced motion (three separate things)

**Tier** decides how much 3D is drawn. It may change while the page is open, and a change never alters the page's height or layout.

| Tier | When | What changes |
| --- | --- | --- |
| High | Desktop GPU | Everything; pixel ratio capped at 2 |
| Medium | Phones, weak laptops, or High after repeated slow frames | Fewer tokens, no post-processing, pixel ratio capped at 1.5, shorter tunnel, plain images for project cards |
| Still | No WebGL2, save-data, or Medium after repeated slow frames | No canvas. A still of the avatar per section; all text and the contact form work |

**Layout mode** is decided once at load from the viewport width and pointer type, and never changes during a visit: *pinned* (wide screen with a mouse: the Experience track and The run hold the screen while they play) or *stacked* (everything else: no pinning, sections flow).

**Reduced motion** (`prefers-reduced-motion`) is a setting on top of any tier: stacked layout, no smoothing, no camera travel, the avatar holds poses, The run is one cross-fade, entrances are off.

The built HTML always starts in the Still state (text plus still images). The canvas is added after the page is interactive, so the first client render matches the HTML.

The render loop stops when the tab is hidden and when the visible section has no 3D.

For captures and tests: a `?tier=high|medium|still` override and a fixed random seed for the token motion.

## 3. Content (facts only)

### 3.1 Identity

- Name on the site: **Sourya** (owner, 5 Dec 2026: "My name should be Sourya on the webiste as the resume says"). Role line: AI Automation Intern at Eko; B.Tech in Artificial Intelligence and Machine Learning, Newton School of Technology (ADYPU, Pune), 2024–2028.
- Email shown on the site: `souryagupta2005@gmail.com` (owner, 5 Dec 2026; the resume has the college address `sourya.k@adypu.edu.in`, which is not used). Phone is on the resume; not shown on the site.
- Links found inside the resume PDF:
  - GitHub `https://github.com/sourya-07`
  - LinkedIn `https://www.linkedin.com/in/sourya-043146328/`
  - CodeChef `https://www.codechef.com/users/sourya_07`
  - LeetCode `https://leetcode.com/u/Sourya_2007/`
  - Old portfolio repository `https://github.com/sourya-07/myPortfolio` (this project does not touch it)
- Education shown: the B.Tech row. CGPA (7.3 / 10.0) and school marks (Class XII 63, Class X 83) are left off unless the owner asks for them.
- Certificates: JavaScript Algorithms and Data Structures (freeCodeCamp, `https://www.freecodecamp.org/certification/sourya_07/javascript-algorithms-and-data-structures-v8`); AI For Everyone (DeepLearning.AI, `https://www.coursera.org/account/accomplishments/verify/F3SEC1EJ06B4`).
- Achievements: 100-day coding streak on CodeChef; 450+ DSA problems across CodeChef and LeetCode; **1,500+ GitHub contributions** (owner, 5 Dec 2026; the resume says 500+ and needs updating).
- Resume PDF defects (question 7): the header prints `SOURYA[0pt]`; the email prints as raw link markup and its link target is broken; "&" is missing in "Artificial Intelligence Machine Learning", "Data Structures Algorithms" and "Achievements Activities"; no internship. No download is offered until a corrected file exists.

### 3.2 Experience (from the two monthly reports)

Header: **AI Automation Intern, Eko. 13 July 2026 – 12 January 2027.**

Owner, 5 Dec 2026: "actually the report has no confidential thing". So the facts and numbers in the two reports may be used. **ELOKA is the exception** (owner, later the same day: "do not include the confidential part there"): its row below is all that may be said about it. The owner approves every word at the demo review.

Still left out, as a matter of style: the URN, and raw repository or folder names (a visitor gains nothing from them; describe the system instead). Numbers that describe a fault being found are told as what they are, a check that worked, never as a boast about someone else's mistake.

| Story | Facts available (report) |
| --- | --- |
| Bank statement automation | Statements collected automatically from 6 banking and aggregator portals on a schedule, up to 17 corporate accounts per portal; saves 2–4 hours of manual work a day; a tracker shows what was delivered and the exact place and reason of a failure (R1) |
| Credentials with no engineer in the loop | An onboarding approval becomes live API credentials in the partner's inbox, unattended, through nine stages; account creation, activation and outgoing mail each sit behind their own off-by-default switch; no partner is set up or mailed twice (R1). A production 401 now repairs the partner's developer key automatically and asks them to retry; a cross-check of 290 accounts found swapped and wrong-row keys, all corrected; 1,286 unit tests, up from 783 (R2) |
| Support reply engine | Reads a partner's ticket from a cURL command, raw HTTP, JSON, plain prose or a screenshot; finds every fault, not only the first; no model decides whether a request is correct or whether mail may go, a model only rewrites wording and a fact guard re-checks it (R1). Every sent reply was audited against its thread; a replay of the same 29 replies then held 28 and sent only the correct one; 3,236 unit and golden tests, up from 1,380; runs every 15 minutes (R2) |
| Operations dashboards | A React 18, TypeScript and Vite console over the automation services: pipeline monitoring, a request timeline, a needs-attention queue, manual revive (R1); one board for both pipelines with a "Needs a person" page and right or wrong marking on every sent reply (R2) |
| ELOKA | **General description only** (owner, 5 Dec: "do not include the confidential part"): a white-label portal where a business offers financial services such as money transfer (DMT) and bill payments (BBPS) under its own brand. His work: onboarding (guided sign-up, identity verification, a staff review console, a field-visit flow), privacy built in. Safe numbers: 650+ server, client and end-to-end tests; Java and Spring Boot; Next.js and TypeScript (R2). Left out: names of checks and providers, role names, eligibility rules, fees, approval rules |

Numbers for the About section (the demo shows four; the owner may swap them at the demo review): 5,200+ tests across the repositories (R2); 2–4 hours saved daily (R1); 6 portals automated (R1); 450+ DSA problems (resume); 1,500+ GitHub contributions (owner).

Public proof: R2 says a scrubbed export was published to Eko's GitHub as `eps-ops-integration-automation`. Link it once the owner gives the URL.

Stories shown: the five in the demo, unless the owner removes one at the demo review. Tech named in the reports that the resume does not already list (for the Skills section): FastAPI, Playwright, Pydantic, Pytest, TypeScript, Next.js, Java, Spring Boot, GitHub Actions, Cron.

### 3.3 Projects (from the resume)

| Project | Stack | Facts | Links |
| --- | --- | --- | --- |
| Social Media Web Application (Oct 2025) | React, Node.js, MongoDB | Real-time posts, messaging and interactions; MongoDB, ImageKit and Nodemailer; Redux Toolkit, React Router, Inngest | `https://github.com/sourya-07/SocialMediawebApp`; the only live link in the resume is `https://unigram-beta.vercel.app/` (confirm it belongs to this project) |
| Food Delivery App | React Native (Expo), Node.js, Express.js, PostgreSQL | JWT auth and role-based access; 15+ REST APIs; real-time order tracking, analytics dashboards, full order lifecycle | `https://github.com/sourya-07/food-delivery-app` |
| NoteBase | React, FastAPI, ChromaDB, PostgreSQL | RAG knowledge base with Groq (Llama 3); semantic search, cross-encoder reranking, cited answers; Supabase JWT auth; Docker | `https://github.com/sourya-07/NoteBase` |

Screenshots (Phase 1): supplied by the owner (question 6), 3–6 per project, with no other person's name or photo visible. Only the social app has a live link and it needs a sign-in; never create an account on it or capture other users' content. If the owner prefers, run a project locally from its repository, one at a time, with made-up data.

### 3.4 What I do, and skills

The owner asked (5 Dec) that the site not present him as only an automation engineer. Five areas, shown in the "What I do" section:

| Area | Technology |
| --- | --- |
| Frontend | React, React Native (Expo), Next.js, Vite, Tailwind CSS, Redux Toolkit, Chakra UI, Framer Motion |
| Backend | Node.js, Express.js, FastAPI, Spring Boot, REST APIs, Socket.io, JWT, TypeScript, Python, Java |
| AI and machine learning | RAG, ChromaDB, cross-encoder reranking, Groq (Llama 3), BM25 search, OCR and LLM APIs |
| System design | Redis, queues and workers, Inngest, PostgreSQL, MySQL, MongoDB, SQLite, Docker, state machines, idempotent stores, audit trails |
| Automation | Playwright, Cron, GitHub Actions, Gmail API, Pytest, CodeQL and Trivy in CI |

Redis and "queues and workers" come from the owner's statement, not from the resume or reports. Everything else is in one of the three source files.

Resume skill lists, kept as a compact reference at the end of the page:

Languages: Python, JavaScript, SQL, HTML, CSS. Frontend: React.js, React Native, Vite, Tailwind CSS, Redux Toolkit. Backend: Node.js, Express.js, REST APIs, Socket.io, JWT, bcrypt. Databases: MongoDB, MySQL, PostgreSQL, Prisma ORM. Tools: Git, GitHub, Docker, Postman. Core: Data Structures and Algorithms, Problem Solving. The resume's "Soft Skills" row is left off the site on purpose (the owner may add it back).

## 4. Avatar generated from the photo (tried on 5 Dec, **not used**; kept as a record)

The owner preferred the hand-built avatar (section 2.6). Nothing in this section is part of the build. It stays so that nobody repeats the work or its mistakes.

Input: `~/Desktop/passport.JPG`: 394 × 396, chest-up, front-facing, opaque white background. The file holds PNG data despite its name; convert or rename before upload. Copy it to `assets-src/avatar/source/` only after the owner's yes to question 4.

**Tool facts read from the connected Higgsfield catalog on 5 Dec 2026** (read-only calls, nothing uploaded). Re-read with `models_explore` (`type: "3d"`) before the first paid call, because ids and fields change.

- `meshy_v7_image_to_3d` takes **one** image. `model_type` offers only `"standard"`. Polygon budget field: `target_polycount` (100–300,000, default 30,000). `pose_mode: "a-pose"` and `enable_rigging: true` exist. A field the model does not know is dropped without an error, which removes the polygon limit, so check the returned triangle count.
- A multi-image model takes 1–4 images and can rig; its `should_texture` defaults to false, so set it. Use it only if the owner supplies real extra photos. The tool's guide says not to invent extra views.
- One `animation_action_id` per job: **each clip is a separate paid job that returns its own GLB** with a full copy of the mesh. Clip ids seen: Idle 0, Big_Wave_Hello 28, Casual_Walk 30, Chair_Sit_Idle 32 and 33, plus the categories LookingAround and FallingFreely (look up exact ids with `animation_actions`).
- No remesh model was found in the catalog. Do not plan on one.
- Rigging works on humanoids. Rigging passes the model by a public file URL. Higgsfield sends inputs to the provider's model (the owner has been told this in question 4).
- Ready Player Me closed on 31 Jan 2026. Mixamo was not checked; treat it as a possible backup only after confirming it still works.

What the generator cannot do, and how the plan handles it:

- It returns one fused mesh with one baked texture. Thin glasses come out painted on or as solid lumps. So the character is generated **without glasses**, and the glasses are built in three.js (thin rims, clear lenses) and attached to the head bone.
- "Soft clay", "blocky" and "cartoon with dark edges" are render finishes, not generator output. They are three runtime materials on the same model, shown in the viewer.

Steps:

1. **Character picture.** From the photo, generate two or three candidate pictures of the stylised character: full body, A-pose, front view, plain background, no glasses, the identity markers of 2.6. Fable picks the closest; the owner sees it as direction only.
2. **Cost first.** Ask the tool for the cost (`get_cost: true`) of one model job plus one job per clip, check the balance, and tell the owner the total before any paid call.
3. **Model.** `meshy_v7_image_to_3d` with the chosen picture, `target_polycount` 25,000, texture on, `pose_mode: "a-pose"`, `enable_rigging: true`. Reject and regenerate if the triangle count is more than three times the budget.
4. **Clips.** One job per clip in 2.6. Check that every clip file uses the same bone names and bind pose as the base model.
5. **Assemble.** Keep one base GLB (mesh, skeleton, texture). From each clip file keep only the animation (a small script removes meshes and textures). At runtime the clips play on the base model by bone name. Do not use the `gltf-transform merge` command for this: it puts each model in its own scene and does not re-point clips. Remove forward travel from the walk clip. Check bone influences, skeleton scale and loop seams.
6. **Optimise.** `@gltf-transform/cli`: `prune`, `dedup`, `weld`, resize textures to 1024, convert textures to WebP, compress geometry with meshopt. Targets: one skinned mesh, three materials or fewer, base file 2.5 MB or smaller, each clip file 150 KB or smaller.
7. **Test viewer.** One local page in `design/avatar-viewer/` that loads the model, adds the glasses, plays each clip, switches the three finishes under the chosen look's lighting, and reports triangle count, file sizes and frame time. This page is the Stop 2 review.

Pass or fail at Stop 2: the owner recognises himself; the model stands, waves and floats without visible tearing at shoulders, elbows and knees; the glasses read as glasses from the hero camera distance; budgets met.

Backup options, in order: (a) a head-and-shoulders 3D bust with idle and look-at only, the body cropped by each scene; (b) an illustrated flat avatar with a depth map so it shifts with the pointer; (c) a flat illustrated avatar. If hand clean-up of the mesh turns out to be needed, say so and ask before installing Blender.

Stills for the Still tier are rendered in Phase 9, after the scenes have fixed their framing.

**Owner's decision, 5 Dec 2026: the generated avatar is not used.** The site's avatar is the hand-built one (`buildAvatar` in `design/demo/src/scene.js`); in the real site it is rebuilt the same way in code, so there is no model file to load and no upload. Phase 2 is now: polish the hand-built avatar to the owner's taste (Fable high), approved at the demo review. Do not spend more credits on a generated avatar unless the owner asks.

**What happened on 5 Dec** (details in `NOTES.md`): model and four movements made for 79 credits. The recorded Idle and Cheer did not suit the model, so standing, floating and cheering are hand-made poses; Wave and Fall are used as recorded, rotation tracks only. Walk and sit were not bought because the demo does not use them. The model is 771 KB and each movement 50–70 KB.

## 5. Architecture

```
Portfolio/                   never a git repository
  PLAN.md  NOTES.md
  reference/lusion/          study frames
  assets-src/avatar/         the photo, the drawings and the generated model (tried, not used)
  design/                    looks/, copy-deck.md, demo/, avatar-viewer/, shots/
  docs/briefs/               one brief per phase for the builder
  site/                      the website; its own git repository from Phase 4
    apps/web/                the site
    apps/api/                API server and email worker
    packages/shared/         contact-form schema shared by web and api
    content/                 approved public text and data as typed TypeScript
```

npm workspaces inside `site/`. Node 24 (installed: 24.5.0, which satisfies every package chosen below).

### 5.1 Web (`site/apps/web`)

- React 19 with **React Router 8 in framework mode**, `ssr: false` with a `prerender` list for `/` and each `/work/<slug>`. The build writes one static HTML file per path with the text in it, so no web server process is needed. Confirmed in the 8.5.3 docs.
- Rules that follow from prerendering (all from the React Router docs; re-read them in Phase 4):
  - Routes are still rendered at build time, so every route must be safe to render without `window`. `React.lazy` is rendered at build time too and does **not** make a component client-only.
  - All three.js code lives in `*.client.tsx` modules and is mounted after hydration through a dynamic `import()` inside an effect.
  - The canvas is mounted in the root route component with its own error boundary (not in the `Layout` export, which also wraps the error boundary). An error in 3D drops to the Still tier; it never blanks the page.
  - No `action` or `headers` exports (there is no server). The contact form posts with `fetch` to the API.
  - The build also emits `__spa-fallback.html`; the host must serve it for unknown paths, and the 404 page needs its own file. Decide at Phase 10.
  - React Router's scroll restoration and Lenis must not both drive scroll on a route change; one small module owns it.
- The 3D code loads only on `/`. Landing directly on `/work/<slug>` downloads no 3D code. Moving from `/` to a project page fades the canvas out and pauses it.
- Vite 8, TypeScript, Tailwind CSS 4 (`@tailwindcss/vite`) with the design tokens as CSS custom properties.
- three.js through `@react-three/fiber` 9 with helpers from `@react-three/drei` 10. Renderer: WebGL2. `@react-three/postprocessing` only in the tunnel on the High tier.
- **No physics library.** The hero's 8–14 tokens use a small hand-written solver (spheres, soft push apart, pointer force, bounds), seeded for repeatable captures. (`@react-three/rapier` was measured at about 834 KB gzipped for its engine, which this scene does not justify.)
- The avatar and the job tokens are built in code, so the hero needs no model file. The tunnel's geometry is created when the visitor approaches that section.
- WebGL parts that follow a DOM box (the hero window, project cards on High) read that box's rectangle each frame. Scissor clipping is rectangular, so the rounded window needs a mask. Whether the canvas sits above or below the page text, the mask method, and the tracking method (drei `View` or one shared hook) are decided in the Phase 3 demo and recorded in `NOTES.md`.
- GSAP with ScrollTrigger, Lenis, and a small store (zustand) for scroll progress, tier, layout mode and section state.
- Fonts: self-hosted WOFF2, `font-display: swap`, with fallback-font metric overrides so the swap does not shift the layout. Images: AVIF or WebP with width and height set.
- The API address is read at build time from `VITE_API_URL`.

### 5.2 API and worker (`site/apps/api`)

- Express 5, TypeScript, `tsx` in development, compiled for production. Entry points `server.ts` (HTTP) and `worker.ts` (email worker) share the database and config code. An environment switch lets the worker loop run inside the server process, for hosts that give only one process.
- Database access with `pg` and hand-written SQL. Migrations are numbered `.sql` files applied by a small runner. (Prisma is on the resume, but its `latest` tag on 5 Dec 2026 is a release candidate, 8.0.0-rc.40, which also needs Node 24.11 or newer. If the owner wants Prisma, use the stable 7.x line and keep the claim query as raw SQL.)
- Validation with Zod from `packages/shared`. Config is read from the environment and validated at start; the process refuses to start on a missing value.
- `helmet`; a CORS allow-list (the web origin only, and the `X-Status-Token` header); `express-rate-limit`; `pino` logging with name, email and message redacted. `trust proxy` is set explicitly for the chosen host at Phase 10 (a wrong value makes every visitor share one address, or lets addresses be faked). The limiter's store is in memory, which is correct for one process; note it if the host runs more than one.

**Endpoints**

| Method and path | Purpose | Notes |
| --- | --- | --- |
| `GET /api/contact/ticket` | Proof that a form was opened | Returns a server-signed timestamp (HMAC). The form asks for it when it first gets focus |
| `POST /api/contact` | Save a message and queue the email | Body: `name` 1–80, `email` valid and 254 or shorter, `message` 10–2,000, optional `company` up to 120, the `ticket`, and a hidden trap field. Body limit 10 KB. Returns `202 { id, token }`; `400` with field errors; `429` when rate-limited (5 an hour per address; configurable, relaxed in tests) |
| `GET /api/contact/:id/status` | Feed the live tracker | Token in the `X-Status-Token` header, never in the URL. Returns only `{ stage }`. `Cache-Control: no-store`. Its own rate limit (120 a minute per address) |
| `GET /api/health` | Health check | `ok` or `degraded` only; no counts and no detail in public |

Trap rules: the ticket must be between 3 seconds and 2 hours old; the hidden field (named so that browsers do not autofill it, out of the tab order, hidden from assistive technology) must be empty. A hit returns a normal-looking `202` and stores and sends nothing.

Status token: 32 random bytes, returned once, stored as a SHA-256 hash, valid for 15 minutes. An unknown id, a wrong token and an expired token all return the same `404`.

The visitor's address is stored only as an HMAC with a secret key (a plain hash of an IPv4 address can be reversed by trying them all).

**Tables**

```sql
contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, company text,
  message text not null,
  ip_hmac text not null, user_agent text,
  status_token_hash text not null,
  status_token_expires_at timestamptz not null,
  created_at timestamptz not null default now()
)

email_outbox (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references contact_messages(id) on delete cascade,
  kind text not null check (kind in ('owner_notify','visitor_ack')),
  status text not null default 'pending'
    check (status in ('pending','sending','sent','dead','cancelled')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz, sent_at timestamptz,
  provider_message_id text,
  last_error_code text,          -- an error class or code only, never an address
  created_at timestamptz not null default now(),
  unique (message_id, kind)
)
```

**How a message flows (the outbox pattern)**

1. **Save.** `POST /api/contact` inserts the message row and its `owner_notify` outbox row in one transaction, then sends a Postgres `NOTIFY`. A `visitor_ack` row is inserted only if the acknowledgement switch is on at that moment.
2. **Claim.** The worker wakes on `LISTEN` (a direct, not pooled, connection) and also on a timer every 30 seconds. In one short transaction it takes a transaction-level advisory lock, then runs one `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *` that sets `status='sending'`, `locked_at=now()`, `attempts=attempts+1`. The inner `SELECT` picks a `pending` row whose `next_attempt_at` has passed **and whose kind is under its cap**, `owner_notify` first, oldest first. Because the cap is inside the claim, a row held by the cap is never claimed and never loses an attempt.
3. **Caps.** Counted over the last 24 hours of `sent_at` (a rolling window, so no time zone is involved): `owner_notify` 50, `visitor_ack` 20, each on its own.
4. **Send.** Nodemailer over SMTP with connection, greeting and socket timeouts of 30 seconds or less (check the option names in the Nodemailer 10 docs).
5. **Finish.** Success: `UPDATE … SET status='sent', sent_at=now(), provider_message_id=$3 WHERE id=$1 AND status='sending' AND locked_at=$2`. If no row matches, the sweep already took the row back; log it and do nothing else.
6. **Failures.**
   - *Login or configuration error* (bad password, bad host): do not use up the attempt. Put the row back to `pending`, pause sending, log loudly, report `degraded`, and try again every 5 minutes.
   - *Temporary error* on `owner_notify`: back to `pending` with a later `next_attempt_at`: 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h (about two days in total). After the last one, `dead`.
   - *Temporary error* on `visitor_ack`: retried (three attempts at most) only when the failure clearly happened before the mail server accepted the message. A failure or timeout after the message body was handed over has an unknown result, so the row goes to `dead` and is never sent again.
   - *Permanent rejection*: `dead`.
7. **Sweep**, on every timer tick: a row in `sending` whose `locked_at` is more than 2 minutes old is taken back. `owner_notify` returns to `pending` if attempts remain, otherwise `dead` (a duplicate note to the owner is harmless). `visitor_ack` goes to `dead` (a visitor must never get the same mail twice). Pending `visitor_ack` rows are set to `cancelled` when the switch is off.
8. **Nothing is lost silently.** The message row is always in the database. `npm run outbox:list` prints counts by status and the ids of dead rows (no personal data). `npm run outbox:requeue -- <id>` or `-- --all-dead` sets rows back to `pending` with `attempts=0`. `/api/health` reports `degraded` while sending is paused, the database is unreachable, or an `owner_notify` row has died in the last 7 days.
9. **Shutdown.** On `SIGTERM` the worker finishes its current send and exits.
10. **Retention.** A daily sweep deletes messages older than 12 months (the owner can change this). The form carries one privacy line: what is stored, why, and for how long.

**Emails**

- `owner_notify`: to the owner's mailbox, plain text, `Reply-To` set to the visitor's validated address. Always on. User text never goes into any other mail header.
- `visitor_ack`: a short "I got your message", with none of the visitor's text echoed back. **Off by default**, because an open form that mails any address can be abused to send unwanted mail.

**What the tracker shows**

| API stage | Meaning | Visitor sees |
| --- | --- | --- |
| `received` | The message row exists; the mail has not been tried yet | "Received" |
| `sending` | The worker has claimed the mail | "Sending" |
| `sent` | The mail server accepted it | "Sent". (Not "delivered": acceptance is all the server can know) |
| `delayed` | A try failed and another is scheduled, or the cap is holding it | "Saved. It will be sent shortly." |
| `saved` | The mail is `dead` | "Your message is saved, but my mailbox is not answering. Please email me directly", with the `mailto:` link |

Client rules: poll once a second for at most 30 seconds, then stop. Stages are shown in order with a minimum of 700 ms each, so a send that takes one second still plays Received, Sending, Sent, and the screen never shows a stage the server did not report. `received` for more than 20 seconds, or `sending` for more than 30 seconds, is shown as the `delayed` text. If the `POST` fails or takes more than 8 seconds, the form offers the `mailto:` link with the text filled in. No error ever shows internals.

**Mail in development and tests:** Nodemailer's JSON or stream transport, with each message written to a local folder as a file for manual checks. Nothing leaves the machine and nothing is installed. A real mailbox is configured only at Phase 10 with the owner's yes.

### 5.3 Hosting (decided at Stop 4)

The web build is static files and can go on any static host. The design does fix some needs for the backend, so the owner is told early: a Node process that stays on (or the one-process mode), a Postgres that allows a direct connection for `LISTEN`, and outbound SMTP. Some low-cost hosts sleep when idle or block mail ports; check the chosen host before committing to it. The 30-second timer can be lengthened if a host bills for database wake-ups. Company servers are never used for this.

## 6. Versions seen on npm on 5 Dec 2026

For orientation only. The builder re-checks at install, pins exact versions and reads the docs for each.

| Package | Latest | Package | Latest |
| --- | --- | --- | --- |
| react / react-dom | 19.3.1 | express | 5.3.0 |
| react-router, @react-router/dev, @react-router/node | 8.5.3 | pg | 8.23.1 |
| vite | 8.4.1 | nodemailer | 10.6.3 |
| three | 0.187.0 | zod | 4.6.7 |
| @react-three/fiber | 9.8.2 | helmet | 8.3.0 |
| @react-three/drei | 10.7.9 | express-rate-limit | 8.7.5 |
| @react-three/postprocessing | 3.2.2 | pino | 10.4.0 |
| postprocessing (required peer) | 6.39.6 | tsx | 4.23.15 |
| gsap | 3.15.1 | vitest | 5.1.2 |
| lenis | 1.3.30 | @playwright/test | 1.65.2 |
| tailwindcss, @tailwindcss/vite | 4.3.5 | @gltf-transform/cli | 4.5.1 |
| zustand | 5.1.0 | typescript-eslint | 8.74.0 |

Known constraints (checked the same day):

- **TypeScript: use the newest 6.0.x (6.0.3 on 5 Dec), not 7.** `typescript` latest is 7.0.2, but `typescript-eslint` 8.74.0 requires `>=4.8.4 <6.1.0`, and version 7 changes the programmatic API that tools rely on. Move to 7 only when the whole chain supports it.
- `@react-three/fiber` 9.8.2 needs React 19.0 up to but not including 19.4.
- `postprocessing` 6.39.6 needs `three` below 0.188.0, so pin `three` at 0.187.0.
- `@react-router/dev` 8.5.3 accepts Vite 7 or 8.
- `@types/node`: pin the 24.x line (latest is 26.x). Nodemailer 10 ships its own types; do not add `@types/nodemailer`.
- Check the GSAP licence page at install (the plan assumes the standard free licence covers this use).
- Installed locally: Node 24.5.0, npm 11.5.1, pnpm 11.24.0, PostgreSQL 18.6, Docker 29.2.1. Blender is not installed.

## 7. Budgets and quality bars

| Area | Target |
| --- | --- |
| First readable text | Under 1.5 s on a laptop; text never waits for 3D or for fonts |
| Largest contentful paint (phone, Lighthouse) | 2.5 s or less |
| Layout shift | 0.05 or less |
| JavaScript needed before any 3D | 250 KB gzipped or less |
| 3D code (three.js, helpers, scenes) | 350 KB gzipped or less, loaded after first paint |
| First 3D frame | Within 3 s of first paint on the owner's Mac on a normal connection |
| 3D assets | No model files (the avatar, tokens and gates are built in code). Any textures: 1 MB or less in total |
| Frame rate | 60 fps on the owner's M3 at High; 30 fps or more on the owner's phone at Medium (model recorded in `NOTES.md`) |
| Draw calls | 150 or fewer in any scene |
| Accessibility | Keyboard reaches every control in order; visible focus; contrast AA; headings in order; form errors announced; axe reports no serious issue |
| Reduced motion | Nothing keeps moving; all content present |
| No JavaScript | Name, statement, experience, projects, links and email are readable in the built HTML |
| Third-party requests at runtime | None |

Any target that cannot be met is reported with the measured number, not quietly dropped.

## 8. Checks

- Unit (Vitest, single worker): the shared schema; the API handlers; the worker's claim, cap, retry, failure classes, sweep and requeue rules against the real `portfolio_test` database with the JSON mail transport.
- End to end (Playwright, one browser, with GPU): the contact form through to `sent`; the `delayed` and `saved` paths with a failing transport; rate limit; trap field; the Still tier with WebGL disabled; reduced motion; a keyboard-only pass; a direct landing on a project page loads no 3D code.
- Pictures: at each phase, capture the full scroll at 1440, 768 and 390 wide with `?tier=` and the fixed seed, and compare with the approved demo. A headless browser draws WebGL in software and will fall to Still, so captures run in a normal browser window. The checker reads the pictures; a builder's "looks right" is never accepted without them.
- **Side by side with the demo (rule 0.12):** for every section and every state (hover, menu open, project page, each tracker outcome, reduced motion, Medium and Still tiers), one picture of the demo and one of the site at the same scroll position and width, at 1440, 768 and 390, laid out in `design/shots/compare/<phase>.html`. The checker writes a verdict per pair: same, better, or worse with the reason. Any "worse" blocks the phase.
- **Completeness list:** `docs/COMPLETENESS.md`, one line per promised item: the nine sections, each row of section 1.1 that names "our version", the five tracker states, the three tiers, layout modes, reduced motion, every endpoint and worker rule of section 5.2, every row of section 7. Each line gets a tick only with evidence (a picture, a test name or a measured number). The build is not finished while a line is open.
- Motion: pictures cannot show smoothness. The owner looks at the running site after Phases 6a and 6d, on his Mac and his phone.
- Speed: Lighthouse on the production build, not the dev server.
- Security pass in Phase 9: dependency audit; header check; attempts at mail header injection, rate-limit bypass, oversized bodies and status-token guessing; a secrets scan of `site/`.

## 9. Phases

Each phase: Fable writes `docs/briefs/PHASE-n.md` → one Opus builder (design phases: Fable itself) → the builder reports with evidence → Fable runs the checks itself and reads the pictures → at most two fix rounds, then stop and tell the owner → commit locally in `site/` → update `NOTES.md`.

| Phase | Work | Done when | Who and effort |
| --- | --- | --- | --- |
| 0 Setup | Record the owner's answers; folders; `NOTES.md`. (Lusion's hover states, menu, page change and phone layout were captured on 5 Dec: section 1.1) | Answers 1–8 are in `NOTES.md` | Fable medium |
| 1 Look and words | Look: Mint (chosen). Words: `design/copy-deck.md`, every line of the demo's text with its source (resume, report, or the owner's own statement) | Owner approves the words at the demo review | Fable high |
| 2 Avatar | Polish the hand-built avatar as the owner asks at the demo review; pick the one finish that ships | Owner approves it at the demo review | Fable high |
| 3 Design demo | Apply the owner's changes; add to the demo the two ideas it lacks (row M8: the hero token unfolding into the Experience track; the sent message as a 3D token); choose the font | **Stop 3**: owner approves the demo. It covers the look, the words and the avatar | Fable high |
| 3 (first pass, done 5 Dec) | Built early at the owner's request: `design/demo/Portfolio-demo.html`, one file, no outside requests. Source in `design/demo/src/`, rebuilt with `node build.mjs`. All sections, three looks, three avatar finishes, three 3D tiers, reduced motion, phone layout, project pages, menu, contact tracker with its three outcomes. Stand-in avatar, placeholder project pictures, system fonts. Checked in a real browser at 1440 and 390 wide: no errors, no horizontal overflow, 118 frames a second in the tunnel on the owner's Mac | Owner reviews it; his changes go into the demo | Fable |
| 4a Setup | `site/` with `git init`; npm workspaces; React Router 8 in framework mode with prerender; TypeScript 6.0.x; lint; test runner | `npm run build` writes an `index.html`; checks green | Sonnet medium; Fable checks at medium; Opus high if marked worse |
| 4b Shell | Design tokens of the Mint look from `design/demo/src/styles.css`; self-hosted fonts with metric overrides; header, menu card, footer; section skeletons | Matches the demo's header, menu and footer at 1440, 768 and 390 | Sonnet medium; Fable checks at medium; Opus high if marked worse |
| 4c 3D stage | Client-only canvas (`*.client.tsx`, mounted after hydration, own error boundary); tiers High, Medium, Still; `?tier=` override; the built HTML starts in the Still state | Built `index.html` holds the page text; no 3D code on `/work/*`; a thrown error in 3D leaves the page readable | Opus high; Fable checks at high |
| 4d Scroll and views | One scroll module (Lenis on desktop, native on touch, off under reduced motion); layout mode fixed at load; drawing a scene into a page rectangle with scissor, ported from `createStage` and `tick` in the demo | A test scene stays glued to its page box while scrolling and resizing | Opus high; Fable checks at high |
| 5 Content | All sections and project pages with the approved content from `content/`; "What I do"; 404 | Matches the demo at three widths in the Still tier; axe clean | Sonnet medium; Fable checks at medium; Opus high if marked worse |
| 6p Props | The job tokens and the tunnel gates, ported from `buildToken` and the gate code in the demo | Each matches its demo shape; within the draw-call budget | Sonnet medium; Fable checks at medium; Opus high if marked worse |
| 6a-1 Hero window and avatar | Rounded window with its mask; the hand-built avatar ported from `buildAvatar`; idle pose; head follows the pointer | Looks like the demo's hero with the tokens switched off | Opus high; Fable checks at high |
| 6a-2 Hero tokens | The small solver from `buildHero`: home positions, pointer push, keep-away from the avatar, fixed seed | Same behaviour as the demo; frame budget met on High and Medium; **owner look** | Opus high; Fable checks at high |
| 6b Ribbon and project cards | Scroll-drawn ribbon; card lean on desktop; plain images on touch | Ribbon never crosses text at 1440; cards settle flat when scrolling stops | Opus high; Fable checks at medium |
| 6c Experience track | Pinned track with one gate per story; stacked list on phones and under reduced motion | Works by wheel, touch and keyboard | Opus high; Fable checks at medium |
| 6d-1 Laptop zoom | The laptop mask and zoom from the demo (`tick`: the `laptop` transform and the cover rectangle); light page to dark world | The 3D inside the screen never jumps during the zoom | Opus high; Fable checks at high |
| 6d-2 Float and lines | Avatar float pose, halo, the three lines that spread and pass | Text never sits on the avatar's face; reduced-motion version shows a held pose | Opus high; Fable checks at high |
| 6d-3 Tunnel | Gates and blocks as instanced meshes, three colour phases, gate labels, avatar tumbling; arrival and wave | Same as the demo at High; Medium tier within budget; **owner look** | Opus high; Fable checks at high |
| 6e Contact scene | Avatar steps aside as the section scrolls in; drifting tokens; cheer hook | Avatar never overlaps the heading, links or form at 1440 and 390 | Opus high; Fable checks at medium |
| 7a Database and API | Role and two databases; migrations; the four endpoints of section 5.2; validation; rate limits; ticket and trap field | Handler tests green against `portfolio_test` | Opus high; Fable checks at high |
| 7b Worker: claim, send, retry | The claim statement, the send, the conditional finish, the failure classes and backoff | Tests prove: one mail per message; a temporary failure retries; a login failure pauses without using an attempt | Opus high; Fable checks at high |
| 7c Worker: sweep, caps, tools | Stuck-row sweep, rolling caps inside the claim, acknowledgement switch, retention, `outbox:list` and `outbox:requeue`, health states | Tests prove each rule in section 5.2 steps 3, 7, 8 and 10; a manual send produces exactly one mail file | Opus high; Fable checks at high |
| 8 Contact form | Form, validation, live tracker with its five states, `mailto:` fallback; the avatar cheers on Sent | End-to-end tests green, including the API stopped | Opus high; Fable checks at high |
| 9a Speed | Measure first; then fix the three largest problems; repeat once if a budget in section 7 is still missed | Every speed row in section 7 met or reported with its measured number | Opus high; Fable checks at high |
| 9b Phones, accessibility, search basics | Android and iPhone sizes; keyboard pass; axe; meta tags, share image, favicon, sitemap; stills for the Still tier | Remaining rows of section 7 met or reported | Sonnet medium; Fable checks at medium; Opus high if marked worse |
| 9c Security check | Dependency audit; headers; mail header injection; rate-limit bypass; oversized bodies; token guessing; secrets scan | Findings fixed or listed for the owner | Fable high |
| 9d Final comparison | The full side-by-side set and the completeness list, every line ticked with evidence | No pair marked "worse"; no open line; the owner has seen both | Fable high |
| 10 Going live | Hosting options with prices; environment; real mailbox; domain | **Stop 4**: owner says go | Sonnet medium; Fable checks at high; nothing is deployed without the owner's word |

Phase 7 does not depend on Phase 6 and may be done earlier, still one builder at a time.

## 10. Risks

| Risk | What we do about it |
| --- | --- |
| The owner later wants a closer likeness | The hand-built avatar is his choice; polish goes through the demo; the generated model is kept on disk if he changes his mind |
| Clips from the tool do not share a skeleton | Checked in Phase 2 step 4 before any scene depends on it |
| 3D is slow on phones | Tiers, frame monitor, Still state, budgets checked every phase, tests on the owner's own phone |
| New library versions behave differently from what a builder remembers | Rule 0.6; the constraints in section 6 |
| Something from the reports goes public that the owner later regrets | The owner approves every word at the demo review; planning notes are kept out of the repository; nothing is online before Stop 4 |
| The contact form is abused to send mail | Acknowledgement off by default; rate limit; caps; signed ticket; trap field |
| A visitor's message is lost | Always saved first; two days of retries; `saved` state with the email link; list and requeue scripts; `degraded` health |
| The site reads as a Lusion copy | The table in Part 1; own idea, own objects, own colours; rule 0.9 |
| The Mac runs out of memory | Rule 0.3; Vite, not a heavier dev server; local Postgres instead of containers |
| Scope grows | Version 1 is one long page plus project pages. Sound, a blog, a second language and an admin screen are out of scope |

## 11. Open questions (for the log)

Answered on 5 Dec: display name (Sourya); email (souryagupta2005@gmail.com, no phone); the Eko work (reports may be used, ELOKA in general words only); the photo upload (done; the hand-built avatar was chosen); glasses (silver); project screenshots (after the build); resume (no download for now); phones (design for both Android and iPhone); look (Mint); backend (Postgres only); models and effort (Fable plans and checks, Opus builds, Sonnet builds the easy steps; medium and high only); no downgrade against the demo.

Still open: the owner's review of the demo (changes, words, avatar polish, font); whether to show CGPA (default no).

To ask later: the sending and receiving mailbox (Phase 7 design needs none; Phase 10 does); hosting and its cost; a domain; whether the visitor acknowledgement is switched on; whether to add a challenge widget to the form; how long messages are kept, if not 12 months.
