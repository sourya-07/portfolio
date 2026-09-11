# Ideas from the reference site (diegogomes.nl)

Written 5 Dec 2026 by the designer (Fable). This is a shortlist for you to pick from. **Nothing is built. The demo and the site were not touched.**

This file has two parts:

1. **In easy words** (for you). Read this part.
2. **Work sheet** (for the AI helpers). You don't need to read it.

---

# Part 1 — In easy words

## What I did

I opened the site in real Google Chrome at desktop size (1440 × 900) and phone size (390 × 844). I scrolled the whole page slowly, tried the mouse on everything, opened a project, opened the phone menu, used the keyboard, and looked at it with "reduce motion" switched on.

## What that site is

A designer's portfolio dressed up as a **design tool and a film**: rulers, a film clock, a cross-hair mouse pointer, picture frames with size labels. That costume is his identity, so we leave it alone. Under the costume there are a few good *ways of doing things*. Those are what this list is about.

## How I chose

An idea is on the list only if it:

1. moves with **plain downward scrolling** (your rule: nothing to aim at, no drag, no sideways swipe),
2. helps **our own story**: one job going through its steps, with the avatar as the guide,
3. keeps the site fast, readable and usable on phones and with motion switched off.

## The shortlist

Nine ideas. Four are my picks, in the order I would do them.

| # | Idea | Where in our site | Cost | Pick |
| --- | --- | --- | --- | --- |
| 1 | A job log that types itself as you scroll | The run (tunnel) | Small | **TOP PICK** |
| 2 | A row of the five area names with a mint pill on the current one | What I do | Small | **TOP PICK** |
| 3 | A step rail: a small token rides down the page edge, section by section | Whole page | Medium | **TOP PICK** |
| 4 | The footer name fills in: the run is complete | Footer | Small | **TOP PICK** |
| 5 | Marker strokes on key phrases, and numbers that roll up | About | Small | Good next |
| 6 | Press the email to copy it, with a "Copied" answer | Contact | Small | Nice to have |
| 7 | Five small finishing touches | Several | Small | Nice to have |
| 8 | Projects as full-screen sheets that stack | Projects | Large | Not now |
| 9 | A band of tech names that slides as you scroll | After Skills | Small | Lowest |

Cost words: **small** = one short build piece. **Medium** = one normal build piece. **Large** = redoing a section that is already built and checked.

**If you pick some:** each picked idea goes into the demo file first, with its own on/off switch in "Demo controls", so you can compare with and without. It goes into the real site only after your yes.

**My rating of this shortlist: 8.5 out of 10.** What keeps it from a 10: none of it has been seen moving yet, and idea 3 needs a look in the demo before anyone can be sure it stays quiet enough.

---

## The ideas, one by one

### 1. A job log that types itself — TOP PICK

- **What the reference does:** in one long scene, a line of text writes itself letter by letter while you scroll, with a blinking text cursor. The writing follows the scroll, so it never runs ahead of the reader.
- **In our site:** The run, inside the tunnel. Today a small pill in the bottom left corner shows one word at a time (Received, then Checked, Queued, Sent). It becomes a small **log card**. As the avatar comes near a gate, that gate's word types itself: scroll forward and letters appear, scroll back and they go away. When the gate lights up, the word gets an amber tick and stays. At the end all four are ticked. The card is forest black with off-white text and amber ticks, rounded like our other cards. It uses the same four words you already approved. No new text.
- **Why it makes ours better:** the tunnel is our longest scene and has almost no words. The log says in plain words what the visitor is watching: a job passing its gates. It also teaches the words that come back in the real message tracker right after ("Received … Sent").
- **Cost:** small. It changes one small piece that already exists.
- **Risk, and how we avoid it:** text over a moving dark scene can be hard to read, so the card has a solid background and text of 16 px or more. On a small phone it stays one line, as today, but typed. With "reduce motion" on, all four lines are simply shown ticked. For speed: the text changes about 30 times across the whole tunnel, not on every frame.
- **Scroll-first:** yes. Only scrolling drives it.

```
 THE RUN, inside the tunnel (wide screen)
┌──────────────────────────────────────────────────────────────┐
│             ╲                            ╱                   │
│               ╲       ┌──────────┐     ╱    gates light up   │
│                 ╲     │  avatar  │   ╱      one by one       │
│                   ╲   │  falls   │ ╱                         │
│                       └──────────┘                           │
│  ┌─────────────────┐                                         │
│  │ ✓ Received      │   passed: amber tick, stays             │
│  │ ✓ Checked       │                                         │
│  │ › Queu▍         │   typing itself as you scroll           │
│  │   Sent          │   still to come: grey-green             │
│  └─────────────────┘                                         │
└──────────────────────────────────────────────────────────────┘
 today this corner shows one word at a time:   ( Gate: Queued )
```

### 2. The five area names with a mint pill on the current one — TOP PICK

- **What the reference does:** a short row of labels, and a small "focus box" that hops to the label that is current.
- **In our site:** What I do, on wide screens (the version where the cards move sideways). On the same line as the heading, on the right: **Frontend, Backend, AI and ML, System design, Automation**. A soft mint pill sits behind the name of the card that is in the middle of the screen. As you scroll down and the cards move sideways, the pill slides and stretches to the next name. Names already passed are dark, names still to come are grey-green. It takes the place of the thin amber bar at the bottom (or both can stay; you decide in the demo).
- **Why it makes ours better:** in a sideways section people want to know "how many are there, and where am I?". The bar only shows how far. The row shows how many, which one, and what comes next. Each name is also a link, so someone using only the keyboard can jump straight to an area.
- **Cost:** small. Good timing too: this section is not built in the real site yet, so it can go in together with it.
- **Risk, and how we avoid it:** five names need room. Between about 900 and 1100 px wide the row drops under the heading. On phones, on touch and with "reduce motion" the section is a plain list, so no row is needed there. Dark text on the mint pill is easy to read (contrast about 10 to 1).
- **Scroll-first:** yes. Clicking a name is an extra, never needed.

```
 WHAT I DO (wide screen)
┌───────────────────────────────────────────────────────────────────────────┐
│ What I do          Frontend  ( Backend )  AI and ML  System design  Automation
│                               ▲ soft mint pill: slides to the card in the middle
│ ┌────────────────┐ ┌────────────────┐ ┌────────────────┐ ┌───────────
│ │ Frontend       │ │ Backend        │ │ AI and machine │ │ System
│ │ ...            │ │ ...            │ │ learning ...   │ │ design ...
│ │ [chips]        │ │ [chips]        │ │ [chips]        │ │ [chips]
│ └────────────────┘ └────────────────┘ └────────────────┘ └───────────
│       ◄─────── the cards still move sideways as you scroll down
└───────────────────────────────────────────────────────────────────────────┘
```

### 3. A step rail down the page edge — TOP PICK

- **What the reference does:** a thin strip that never leaves the screen says which chapter you are in ("number of total, name") and has a line that fills up as you go.
- **In our site:** the whole page. Our page is one job going through **8 steps** (Hello, About, What I do, Experience, Projects, Skills, The run, Contact). On wide screens a thin line stands in the right margin with 8 small dots, one per section. A small **job token** (the same dark rounded square with an amber stripe as on the Experience track) rides down the line exactly as far as you have scrolled. The line behind it turns amber. When the token reaches a dot, a small label slides out for a second ("03 What I do") and tucks back in. Each section heading gets a small "03 / 08" above it, and the menu shows the same numbers and marks where you are. On the dark scenes the colours flip to light, as the header already does.
- **On phones:** no rail. A thin amber line along the very top edge grows as you scroll. The small step numbers above the headings stay.
- **Why it makes ours better:** the page is more than 20 screens long and the header hides while you scroll down. The rail quietly answers "where am I, and how much is left?". And it shows the site's main idea, a job moving through steps, on every screen, not only in Experience and the tunnel.
- **Cost:** medium. It is a new piece and it touches every heading and the menu.
- **Risk, and how we avoid it:** it is one more thing always on screen. So it stays thin (a 16 px token on a 2 px line), has no background, lives only in the margin and is hidden on phones. Screen readers skip it, because the headings and the menu already say the same. For speed it moves one small thing per frame. One thing to check in the demo: in the Experience section two tokens would move at once (this one and the track's own). If that looks busy, the rail's token becomes a plain amber dot.
- **A lighter version, if you want less:** only the step numbers above the headings and in the menu, no rail. Cost: small.
- **Scroll-first:** yes.

```
 ANY SECTION (wide screen)                                     right margin
┌───────────────────────────────────────────────────────────────┬──────┐
│                                                               │  ●   │ 01 Hello     (passed: amber)
│  03 / 08                                                      │  ●   │ 02 About
│  What I do                                                    │  ▣   │ 03  ◄ the job token: moves
│                                                               │  ○   │ 04    down as you scroll
│  ┌───────────┐ ┌───────────┐ ┌───────────┐                    │  ○   │ 05
│  │           │ │           │ │           │                    │  ○   │ 06
│  └───────────┘ └───────────┘ └───────────┘                    │  ○   │ 07
│                                                               │  ○   │ 08 Contact
└───────────────────────────────────────────────────────────────┴──────┘
 when the token reaches a dot, a label slides out for a second:   [ 03 What I do ] ▣
 phone: no rail. A thin amber line along the top edge grows instead.
```

### 4. The footer name fills in: the run is complete — TOP PICK

- **What the reference does:** at the very bottom, the owner's big name builds itself out of hundreds of small dots as you arrive.
- **In our site:** the footer. The big **SOURYA** starts as dim letters, dark green on forest black. As you scroll the last stretch, the letters light up from left to right in off-white, with a thin amber edge at the front, the same way our track bars fill. At the very bottom the name is fully lit and a small token with a tick lands after the last letter. No new words.
- **Why it makes ours better:** today the story just stops after Contact. This gives it an ending that fits the idea: the job that started at the top is done. The Experience track and the message tracker fill the same way, so it feels like one system.
- **Cost:** small.
- **Risk, and how we avoid it:** with "reduce motion" on, or if scripts fail, the name is fully lit from the start, so nothing is ever hidden. Reaching the bottom always finishes the fill, on any screen height. It needs no 3D, so phones are fine. For speed, only the name's own area is redrawn, and only while the footer is on screen.
- **Scroll-first:** yes.

```
 FOOTER (forest black)

 1. the footer comes into view     SOURYA        all letters dim
                                   ░░░░░░
 2. scroll a little more           SOURYA        first letters lit, thin amber edge at the front
                                   ███▌░░
 3. the bottom of the page         SOURYA ▣✓     all lit; a small token with a tick lands after the name
                                   ██████
```

### 5. Marker strokes on key phrases, and numbers that roll up — good next

- **What the reference does:** in his About text, a few key phrases get a highlight block one after another as you scroll past. In his project pages, result numbers count up.
- **In our site:** About. Three key phrases in the paragraph get a **mint marker stroke** that grows from left to right as the paragraph crosses the middle of the screen (for example "full-stack products", "retrieval and LLM-backed tools", "keep running with nobody watching"; you choose the phrases). The four numbers roll up like a counter, once, when they come into view.
- **Why it makes ours better:** recruiters skim. The marker shows the three things to remember, and the numbers feel alive.
- **Cost:** small.
- **Risk, and how we avoid it:** the text itself is never dimmed or hidden, only a background grows behind it, so reading is exactly as today. The ribbon in that section is already amber, so the marker is mint only, or the section gets loud. The real numbers are in the page from the start; the roll is only for the eye. With "reduce motion" on: markers shown, no roll.
- **Scroll-first:** yes.

### 6. Press the email to copy it — nice to have

- **What the reference does:** his email address is one big button. One press copies the address, and a "Copied" label pops up.
- **In our site:** Contact. The Email pill shows the address. One press copies it, and the pill's text changes to "Copied ✓" for two seconds.
- **Why it makes ours better:** on many computers an email link opens nothing useful. Copying always works. The form stays the main way to write to you.
- **Cost:** small.
- **Risk, and how we avoid it:** if the browser will not copy, the pill opens the mail app as it does today. A screen reader hears "Email address copied".
- **Scroll-first:** not a scroll effect. It is a normal press on something the visitor already wants to press. Nothing to aim at.

### 7. Five small finishing touches — nice to have

Each is tiny and can be taken alone.

1. **"Esc" key hint on the Back pill** of a project page (desktop only). His close button shows the key. Ours already closes with Esc; this tells people.
2. **Skills rows arrive one after another** (a blink apart) instead of as one block. He does this with his lists.
3. **Local time in the footer:** "Pune · 14:45 IST". He shows his city's time. It tells a recruiter abroad when you are awake.
4. **Project cards numbered "01 / 03"**, as his are.
5. **A tiny scroll hint** next to "Scroll to start the run": a small token sliding down a short line. It stops after the first scroll.

Cost: small each. Risk: close to none; all are off with "reduce motion". Scroll-first: yes, or not about motion at all.

### 8. Projects as full-screen sheets that stack — not now

- **What the reference does:** every project takes a whole screen: number, title and two lines on the left, one big picture on the right. The next project slides up over the one before, and the page takes that project's colour.
- **In our site:** Projects. Each of the three projects would become a full-screen sheet (paper, soft mint, mint), and the next sheet would slide over the last one as you scroll.
- **Why it could be better:** bigger pictures, more room per project, nothing to aim at.
- **Cost:** large. It replaces the two-column cards, their lean and the fly-in to the project page, which you approved and which are already built and checked.
- **Risk:** redone work, and two more screens on an already long page. Big sheets with the drawn placeholder pictures would also look empty.
- **My advice:** not now. Look at it again when your real screenshots arrive.
- **Scroll-first:** yes.

### 9. A band of tech names that slides as you scroll — lowest

- **What the reference does:** big words slide sideways across the screen while you scroll.
- **In our site:** one band of tech names between Skills and The run, moving only when you scroll.
- **Why it is last:** we already show the tech twice (the chips in What I do, and the Skills list). A third time is repetition and makes the page longer.
- **Cost:** small. **Risk:** low. **Scroll-first:** yes.

---

## What I would NOT take, and why

1. **The opening film that locks scrolling for 6 to 10 seconds** (with a Skip button). Our rule is that the words are readable at once.
2. **The custom mouse pointer** (a cross-hair with numbers and labels; the real pointer is hidden). It needs aiming, it is bad for accessibility, and it is his signature.
3. **Sound and the sound switch.** Our plan has no sound, it is extra download, and sound surprises people.
4. **The design-tool costume:** picture frames with size labels, rulers, corner marks, a grid floor, a film clock. That is his identity as a designer. Ours is the pipeline.
5. **The second, fake pointer with his name on it** that selects, types and draws. His signature. Our guide is the avatar.
6. **The giant name across a cut-out portrait** with the colours flipped where they cross. That is his hero. Ours is the 3D window.
7. **Letters that scramble when a label changes.** Unreadable for a moment. We use a simple roll.
8. **Text that stays faint until you scroll to it.** It is hard to read while faint. Our text is never hidden or dimmed.
9. **Mouse-only effects:** a stack of pictures that follows the mouse over his services list, other rows going dim, buttons that lean toward the mouse. They need aiming and do nothing on a phone.
10. **Words that keep changing by themselves** ("I make …", "Available for …"). Text that never stops moving needs a pause button. Our motion is tied to scrolling.
11. **Scrolling smoothed by script on phones** (that is how it behaved in my test) **and a bar fixed to the bottom of the phone screen.** They fight the phone's own scrolling and the browser's own bar.
12. **His weight:** about 6.7 MB for one visit (video 2.5 MB, pictures 3.5 MB, 8 font files). Ours stays inside its small budget.
13. **Small type:** 12 px labels, and 14 px reading text on phones. Ours stays at 16 px or more.

## Good things that site does that we already have

The header hides when you scroll down and comes back when you scroll up (your own request). Headings rise line by line. A project picture grows into its project page. The header changes colour over dark scenes. A calmer version for "reduce motion". A "skip to content" link for keyboard users. Esc closes a project.

---
---

# Part 2 — Work sheet (for the AI helpers)

## Rules for anything picked

- Ideas and techniques only. Nothing from the reference is reused: no look, layout, words, images, fonts, logo or code (same as PLAN.md rule 0.9 for Lusion).
- Demo first: each picked idea is added to `design/demo/src/` behind a Demo controls switch and a URL switch, default off, then rebuilt with `node build.mjs`. The site changes only after the owner approves it in the demo. The approved demo stays the no-downgrade reference (PLAN.md rule 0.12) until he approves the new state.
- Text is never hidden by CSS (PLAN.md 2.5). Every new effect has a reduced-motion state and a no-JS state that show the final content.
- No new font. Labels use Figtree with tabular figures. No new words without the owner's yes: ideas 1, 2 and 4 need none; idea 3 uses the section names and numbers; ideas 5, 6 and 7 need small wording choices from him.

## How the study was done

- Playwright 1.65.2 from `design/shots/tools/node_modules`, installed Google Chrome (`channel: 'chrome'`), headed, audio muted. Three short runs on 5 Dec 2026, one browser at a time: desktop scroll-through; desktop idle, hover, project open, keyboard, reduced motion; phone (390 × 844, touch, device scale 2) plus desktop leftovers.
- About 100 small pictures and three logs are in the scratch folder `/private/tmp/claude-501/s/913023209051/scratchpad/ref-study/` (may be cleared at any time). They are someone else's work: never copy them into the project, never show them as our design.

## What moves and when (measured)

| Area | What happens |
| --- | --- |
| Build | One page. Lenis smooth scroll on desktop and on touch. One full-screen canvas plus small ones, 7 videos. Two font families, 8 files, 194 KB. JS about 306 KB transferred. |
| Length | 19,286 px at 1440 × 900; 17,557 px at 390 × 844; 16,667 px with reduced motion. |
| Loading | 0–1 s: dark screen with a small drawn box and a text cursor. Then an intro film with "sound" and "skip intro" buttons. Scroll is locked until the film ends (6–10 s in my runs). |
| Fixed chrome | Top bar with four links (the current one marked); it hides on scroll down and returns on scroll up. Bottom strip: a film clock, "chapter n / 8 — name" (the name re-writes itself with scrambled letters on change), a page progress line. Colours flip over light scenes. |
| Hero, 0 to about 2,600 px | A film scrubbed by scroll (clock 1.85 s to 5.6 s). Big type over a cut-out portrait, floating tool tiles, dark turns to light near 900 px. A focus bracket steps through three labels. |
| Work, about 2,900 to 8,700 px | Number chip, huge heading, an index row of the six projects. Then six full-screen sheets (about 950 px each): info left, framed picture right; each sheet covers the one before; the page tint changes per project; the frame tilts a little while moving. |
| Statement scene, 8,950 to about 14,450 px | Pinned, five beats ("n / 5"). Outlined ghost words drift behind. A scripted second pointer selects, types and underlines. Beat 4 is a line typed by scroll with a prompt mark and caret. Dark turns to light at beat 5. A small counter ticks with scroll. |
| Services, 14,450 to 15,850 px | Five numbered rows; titles rise from behind a mask as they enter. Hover: other rows dim and a stack of pictures follows the mouse. A band of tool names below. |
| About, 15,870 to 17,200 px | Highlight blocks switch on phrase by phrase with scroll; a word roller with a focus bracket (runs by itself); a framed portrait that plays a clip on hover; three lists that fade in row by row. Then two crossing word bands that slide with scroll. |
| Contact and footer, 17,230 px to the end | Huge heading, an "available for" roller, the email as one button (press copies, a "copied" stamp tilts in), a row of links, the name assembled from dots, a local clock, back to top. |
| Hover and pointer | Link and button labels roll letter by letter (front and back copies per letter, with a hidden plain copy for screen readers). The pointer is replaced by a cross-hair with coordinates; over pictures it becomes a label. |
| Opening a project | Click: the picture fills the screen within about 0.35 s; the title rises letter by letter between about 1.2 and 3 s; a "close" pill shows the Esc key; the URL gets `#slug` and the page title changes; a separate scroller opens over the page. Esc returns to the same scroll position within about 1.5 s. |
| Phone | Same order in one column. Menu button opens a full-screen numbered list. The bottom strip stays. The pinned statement scene still runs. Reading text 14 px. |
| Reduced motion | Intro skipped; the pinned statement scene becomes plain stacked blocks showing their final states. |
| Keyboard | Skip link; 2 px outline on focus. |

## Where each idea lands in our code

| Idea | Demo (`design/demo/src/`) | Site |
| --- | --- | --- |
| 1 Job log | `body.html` `#runGate`; `app.js` tick, the `gi` block (gates over `u = (p - 0.6) / 0.31`, four words in `GATE_WORDS`); `styles.css` `.run-gate` | `apps/web/app/lib/run.client.ts`, `Run.tsx`; words in `content/src/run.ts` (phase 6d is built: a small follow-up piece) |
| 2 Area index | `app.js` the `areas` block (it already knows each card's scroll position); `styles.css` `.areas-bar` | Phase 6f (not built yet): add to its brief |
| 3 Step rail | New fixed element; section list; `dark-top` logic for the colour flip; menu card numbers | New small piece after 6f; `Header.tsx` for the menu marks (`aria-current`) |
| 4 Footer fill | `body.html` `.foot-name`; one scroll value from the tick | `Footer.tsx` |
| 5 Markers, number roll | `body.html` About paragraph and `.stats` | `About.tsx` |
| 6 Copy email | `.contact-links` | `Contact.tsx` |

Notes for the builder briefs:

- Idea 1: type by scroll, not by time. Letters shown = share of the way to that gate, so scrolling back un-types. The tick lands when the gate's 3D ring lights. The card stays `aria-hidden` like the pill. Reduced motion and Still tier: all four lines ticked.
- Idea 2: the pill's left and width follow the scroll between two names (no timed tween), so it can never lag behind the cards. The names are links to each card's scroll position; mark the current one with `aria-current`. Only in the pinned view.
- Idea 3: the rail is `aria-hidden` and not focusable; the menu carries the real "current" state. Token position = page scroll progress, one transform per frame. Hidden under 901 px and on touch; there a 3 px top line (`scaleX`). Check next to M8 and the Experience track at 1440, 1100 and 901 wide.
- Idea 4: two stacked copies of the name, the lit one clipped by progress (0 when the footer's top meets the screen bottom, 1 at the page end). The footer must keep drawing 0 3D frames.
- Idea 5: the highlight is a background that grows; never change the text colour or opacity. The numbers stay as real text in the HTML; the roll is added by script after the page is interactive.
- Idea 6: the pill stays a real control with a visible label; announce the result in a polite live region; fall back to `mailto:` when the clipboard is not available.
- Idea 7: show the Esc hint only where Esc really works (a project opened from a card, fine pointer). The local time comes from the browser's own clock (`Asia/Kolkata`), no request, updated once a minute; its wording needs the owner's yes. The scroll hint stops after the first scroll and is off under reduced motion.

## Limits of this study

- Three short visits on one Mac, one browser. Timings are read from picture timestamps, good to about 0.2 s.
- Sound was kept muted, so what the sound does was not heard.
- Whether the reference smooths touch scrolling by script is my reading of its page state during a simulated swipe, not a test on a real phone.
