// Phase 9b: draws the favicon set and the share pictures from SVG, in the Mint look, and writes them to public/.
// Run by hand when a title changes (the PNGs are kept in the repository, so the build needs no browser):
//   npm run share-images -w @portfolio/web
// Uses the Chromium of playwright-core (already a dev dependency) only to turn SVG into PNG. On the 8 GB Mac take the
// shared browser lock around it. Words come from @portfolio/content: the hero line and role for home, each project's
// title and tags for its page. The mark is the site's job token (styles/footer.css .foot-token): an accent tile, 30%
// corner radius, with an ink tick.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createElement } from "react";
import * as server from "react-dom/server";
import { runnerImport } from "vite";

const app = fileURLToPath(new URL("..", import.meta.url));
const pub = fileURLToPath(new URL("../public/", import.meta.url));

// styles/tokens.css (Mint)
const C = {
  ground: "#f2f4ef",
  ink: "#0f1f1a",
  inkSoft: "#3d4c47",
  field: "#b6cbca",
  fieldSoft: "#dfe7e3",
  accent: "#e8a020",
  onAccent: "#0f1f1a",
  window: "#10201b",
  dark: "#07100d",
};
const W = 1200;
const H = 630;
const PAD = 72;
const TEXT_W = 520;

const load = (id) => runnerImport(id, { configFile: false, root: app, logLevel: "error", oxc: { jsx: { runtime: "automatic" } } });
const { module: content } = await load("@portfolio/content");
const { module: artMod } = await load("/app/components/ProjectArt.tsx");
const { IDENTITY, PROJECTS } = content;

/** The job token: a 16-unit tile at (x, y) scaled to `size`. */
const token = (x, y, size, fill = C.accent, tick = C.onAccent) => {
  const k = size / 16;
  return `<g transform="translate(${x} ${y}) scale(${k})"><rect width="16" height="16" rx="4.8" fill="${fill}"/><path d="M3.4 8.5 6.6 11.6 12.6 5" transform="translate(2.56 2.56) scale(0.68)" fill="none" stroke="${tick}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>`;
};
/** The rail's job token (styles/steps.css .rail-token): a dark tile with an accent line and a cut. */
const railToken = (x, y, size) => {
  const k = size / 16;
  return `<g transform="translate(${x} ${y}) scale(${k})"><rect width="16" height="16" rx="5" fill="${C.ground}"/><rect x="4" y="5" width="8" height="2" rx="1" fill="${C.accent}"/><rect x="4" y="9" width="8" height="2" rx="1" fill="${C.field}"/></g>`;
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${token(0, 0, 16)}</svg>\n`;
/** Square icons with a full ground background (iOS fills transparency with black): the token at 62%. */
const squareIcon = (size) => {
  const t = Math.round(size * 0.62);
  const o = (size - t) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="${C.ground}"/>${token(o, o, t)}</svg>`;
};

const font = readFileSync(`${pub}fonts/figtree-latin-wght-normal.woff2`).toString("base64");
const shell = (body, w, h) =>
  `<!doctype html><html><head><style>@font-face{font-family:Figtree;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${body}</body></html>`;

// the installed Google Chrome, as the design/shots tools use (playwright-core downloads no browser)
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });

  const png = async (svg, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(shell(svg, w, h));
    await page.evaluate(() => document.fonts.ready);
    return page.screenshot({ type: "png", omitBackground: true, clip: { x: 0, y: 0, width: w, height: h } });
  };

  /** Breaks `text` into lines no wider than `max` px, measured with Figtree in the browser. */
  const wrap = async (text, size, weight, spacing, max) => {
    await page.setContent(shell("", 10, 10));
    return page.evaluate(
      async ({ text, size, weight, spacing, max }) => {
        await document.fonts.load(`${weight} ${size}px Figtree`);
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = `${weight} ${size}px Figtree`;
        ctx.letterSpacing = `${spacing}px`;
        const lines = [];
        let line = "";
        for (const w of text.split(" ")) {
          const next = line ? `${line} ${w}` : w;
          if (line && ctx.measureText(next).width > max) {
            lines.push(line);
            line = w;
          } else line = next;
        }
        if (line) lines.push(line);
        return lines;
      },
      { text, size, weight, spacing, max },
    );
  };

  /** The largest title size (64 down to 40) that fits in `maxLines` lines. */
  const fitTitle = async (text, maxLines) => {
    for (let size = 64; size >= 40; size -= 4) {
      const lines = await wrap(text, size, 500, -0.03 * size, TEXT_W);
      if (lines.length <= maxLines || size === 40) return { size, lines };
    }
  };

  /** The foot line on one line at 24 px down to 20 px; else wrapped at 24 px, with no "·" left at a line end. */
  const fitFoot = async (text) => {
    for (let size = 24; size >= 20; size -= 2) {
      const lines = await wrap(text, size, 500, 0, TEXT_W);
      if (lines.length === 1) return { size, lines };
    }
    return { size: 24, lines: (await wrap(text, 24, 500, 0, TEXT_W)).map((l) => l.replace(/ ·$/, "")) };
  };

  const textLines = (lines, x, y, size, lh, weight, fill, spacing = 0) =>
    lines
      .map(
        (l, i) =>
          `<text x="${x}" y="${y + i * lh}" font-family="Figtree" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" fill="${fill}">${esc(l)}</text>`,
      )
      .join("");

  /** A share card: the name with the token top left, an optional small label, the title, a foot line; `panel` on the right. */
  const card = async ({ label, title, foot, panel }) => {
    const t = await fitTitle(title, label ? 3 : 4);
    const lh = Math.round(t.size * 1.06);
    const f = await fitFoot(foot);
    const footLines = f.lines;
    const footY = H - PAD - (footLines.length - 1) * 32;
    const titleH = lh * t.lines.length;
    // the title block sits in the middle of the space between the name row and the foot line
    const top = 150;
    const bottom = footY - 40;
    const titleTop = top + Math.max(0, (bottom - top - titleH - (label ? 44 : 0)) / 2) + (label ? 44 : 0);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${C.ground}"/>
${token(PAD, PAD - 4, 36)}
<text x="${PAD + 50}" y="${PAD + 24}" font-family="Figtree" font-size="30" font-weight="600" letter-spacing="-0.3" fill="${C.ink}">${esc(IDENTITY.name)}</text>
${label ? `<text x="${PAD}" y="${titleTop - 22}" font-family="Figtree" font-size="18" font-weight="600" letter-spacing="0.6" fill="${C.inkSoft}">${esc(label.toUpperCase())}</text>` : ""}
${textLines(t.lines, PAD, titleTop + t.size * 0.82, t.size, lh, 500, C.ink, -0.03 * t.size)}
${textLines(footLines, PAD, footY, f.size, 32, 500, C.inkSoft)}
${panel}
</svg>`;
  };

  // the right-hand panel: x 652..1128, y 72..558, the site's 20 px radius
  const PX = 652;
  const PW = W - PAD - PX;
  const PH = H - 2 * PAD;
  const clip = `<clipPath id="pc"><rect x="${PX}" y="${PAD}" width="${PW}" height="${PH}" rx="20"/></clipPath>`;

  // home: the dark hero window with job tokens in it
  const homePanel = `<defs>${clip}</defs><g clip-path="url(#pc)"><rect x="${PX}" y="${PAD}" width="${PW}" height="${PH}" fill="${C.window}"/>
${token(PX + 150, PAD + 150, 176)}
${railToken(PX + 70, PAD + 66, 56)}
${token(PX + 352, PAD + 92, 44, C.field, C.window)}
${railToken(PX + 360, PAD + 360, 64)}
${token(PX + 92, PAD + 382, 40, C.fieldSoft, C.window)}
${token(PX + 236, PAD + 404, 28)}
</g>`;

  // a project: its placeholder art (components/ProjectArt.tsx) on the field colour, whole (meet), like the project page
  const artVars = `--ground:${C.ground};--ink:${C.ink};--field:${C.field};--field-soft:${C.fieldSoft};--accent:${C.accent};--on-accent:${C.onAccent}`;
  const projectPanel = (p) => {
    const art = server
      .renderToStaticMarkup(createElement(artMod.ProjectArt, { kind: p.art, title: p.title }))
      .replace(/^<svg /, `<svg x="${PX}" y="${PAD}" width="${PW}" height="${PH}" style="${artVars}" `)
      .replace('preserveAspectRatio="xMidYMid slice"', 'preserveAspectRatio="xMidYMid meet"');
    return `<defs>${clip}</defs><g clip-path="url(#pc)"><rect x="${PX}" y="${PAD}" width="${PW}" height="${PH}" fill="${C.field}"/>${art}</g>`;
  };

  const write = (rel, data) => {
    writeFileSync(`${pub}${rel}`, data);
    console.log(`share-images: public/${rel}`);
  };

  // favicon set
  write("favicon.svg", favicon);
  const png32 = await png(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 16 16">${token(0, 0, 16)}</svg>`, 32, 32);
  write("favicon-32.png", png32);
  write("favicon.ico", ico(png32, 32));
  write("apple-touch-icon.png", await png(squareIcon(180), 180, 180));
  write("icon-192.png", await png(squareIcon(192), 192, 192));
  write("icon-512.png", await png(squareIcon(512), 512, 512));
  write(
    "site.webmanifest",
    `${JSON.stringify(
      {
        name: IDENTITY.name,
        short_name: IDENTITY.name,
        start_url: "/",
        display: "browser",
        background_color: C.ground,
        theme_color: C.ground,
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      null,
      2,
    )}\n`,
  );

  // share pictures
  mkdirSync(`${pub}og`, { recursive: true });
  const role = IDENTITY.hero.sub.split(". ").at(-1);
  write("og/home.png", await png(await card({ title: IDENTITY.hero.h1, foot: role, panel: homePanel }), W, H));
  for (const p of PROJECTS) {
    write(`og/${p.slug}.png`, await png(await card({ label: IDENTITY.work.heading, title: p.title, foot: p.tags, panel: projectPanel(p) }), W, H));
  }
} finally {
  await browser.close();
}

/** A one-image .ico holding a PNG (valid since Windows Vista; every current browser reads it). */
function ico(pngBuf, size) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(1, 4); // one image
  head.writeUInt8(size, 6);
  head.writeUInt8(size, 7);
  head.writeUInt8(0, 8); // no palette
  head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10); // colour planes
  head.writeUInt16LE(32, 12); // bits per pixel
  head.writeUInt32LE(pngBuf.length, 14);
  head.writeUInt32LE(22, 18); // offset of the image
  return Buffer.concat([head, pngBuf]);
}
