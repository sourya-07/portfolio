// Builds two one-file pages: node build.mjs
//   Portfolio-demo.html            the clickable design demo
//   ../avatar-viewer/Avatar-viewer.html   the avatar test page
// Each holds its styles, three.js (MIT licence), the avatar model and the scripts.
// Neither makes a network request; both open straight from the file system.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, 'src', f), 'utf8');
const pkg = join(here, 'vendor', 'three-pkg', 'package');
const three = (f) => readFileSync(join(pkg, f), 'utf8');
const embed = (s) => JSON.stringify(s).replace(/</g, '\\u003c');
const tag = (id, code) => `<script type="application/json" id="${id}">${embed(code)}</script>`;

const libs = [
  tag('three-core', three('build/three.core.js')),
  tag('three-module', three('build/three.module.js')),
  tag('three-bgu', three('examples/jsm/utils/BufferGeometryUtils.js')),
  tag('three-skel', three('examples/jsm/utils/SkeletonUtils.js')),
  tag('three-gltf', three('examples/jsm/loaders/GLTFLoader.js')),
].join('\n');

// the avatar model and its movements, if they have been made (assets-src is private and never published)
const modelDir = join(here, '..', '..', 'assets-src', 'avatar', 'web');
let models = '';
if (existsSync(join(modelDir, 'base.glb'))) {
  const b64 = (f) => readFileSync(join(modelDir, f)).toString('base64');
  models += `<script type="application/octet-stream" id="glb-base">${b64('base.glb')}</script>\n`;
  for (const f of readdirSync(modelDir)) if (/^clip-[a-z]+\.glb$/.test(f)) models += `<script type="application/octet-stream" id="glb-${f.slice(0, -4)}">${b64(f)}</script>\n`;
}

function page(title, css, body, scripts, withModel, head = '') {
  const js = scripts.join('\n');
  if (/<\/script/i.test(js + head.replace(/<\/script>\n$/, ''))) throw new Error('a script close tag inside the code would break the page');
  return `<!doctype html>
<html lang="en" data-look="mint">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${head}<style>
${css}
</style>
</head>
<body>
${body}
${libs}
${withModel ? models : ''}<script type="module">
${js}
</script>
</body>
</html>
`;
}

// "What I do" is written into the page here, from content.js, so its words are there without JavaScript
const { AREAS } = new Function(src('content.js') + '\nreturn { AREAS };')();
const areaId = (x) => 'area-' + x.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const areaCards = AREAS.map((x) => `
        <article class="area fade wait" id="${areaId(x)}">
          <h3>${x.title}</h3>
          <div><p>${x.text}</p><ul class="chips">${x.tech.map((t) => `<li class="chip">${t}</li>`).join('')}</ul></div>
        </article>`).join('');
// idea 2: the row of area names above the cards uses the cards' own titles, so the two can never differ
const areaIndex = AREAS.map((x) => `
            <li><a href="#${areaId(x)}">${x.title}</a></li>`).join('');
// EXPERIENCE LOOK: the five stories are written into the page too (the same markup app.js writes), so they can be read without JavaScript
const { STORIES } = new Function(src('content.js') + '\nreturn { STORIES };')();
const storyCards = STORIES.map((s) => `
  <article class="story">
    <h3>${s.title}</h3>
    <div class="story-panel"><p>${s.text}</p><ul class="chips">${s.chips.map((c) => `<li class="chip">${c}</li>`).join('')}</ul></div>
  </article>`).join('');
const demoBody = src('body.html').replace('<!-- AREA CARDS -->', () => areaCards).replace('<!-- AREA INDEX -->', () => areaIndex).replace('<div class="stories" id="stories"></div>', () => `<div class="stories" id="stories">${storyCards}</div>`);
if (!demoBody.includes('<article class="story">')) throw new Error('body.html has no empty #stories block'); // EXPERIENCE LOOK
if (!demoBody.includes('class="area fade wait"')) throw new Error('body.html has no <!-- AREA CARDS --> mark');
if (!demoBody.includes(`href="#${areaId(AREAS[0])}"`)) throw new Error('body.html has no <!-- AREA INDEX --> mark');

const demo = page('Sourya, portfolio design demo', src('styles.css') + '\n' + src('extras.css') + '\n' + src('areas.css') + '\n' + src('experience.css') + '\n' + src('dark.css'), demoBody, [src('boot.js'), src('content.js'), src('scene.js'), src('dark3d.js'), src('avatar.js'), src('tech.js'), src('loop.js'), src('glass.js'), src('companion.js'), src('areas.js'), src('experience.js'), src('app.js'), src('extras.js'), src('dark.js')], false, `<script>\n${src('theme-head.js')}</script>\n`); // DARK MODE (demo, 6 Dec): dark.css last so it wins, dark.js after extras.js, theme-head.js in <head> before the styles so the theme is set before the first paint; experience.css + experience.js: Experience looks A and B (demo, 6 Dec; before app.js, which calls it; experience.css before dark.css so the dark theme can map its tokens); areas.css + areas.js: "What I do" looks A and B (demo, 6 Dec; areas.js must come before app.js, which calls it); tech.js + loop.js: the tunnel icons and the looping background (demo, 5 Dec); extras.css + extras.js: ELOKA, Projects A/B, Skills A/B, module maps, cursor, counter (demo, 5 Dec)
writeFileSync(join(here, 'Portfolio-demo.html'), demo);
console.log('built Portfolio-demo.html', (demo.length / 1048576).toFixed(2) + ' MB', '(hand-built avatar; the owner chose it over the generated one on 5 Dec 2026)');

const vdir = join(here, '..', 'avatar-viewer');
if (existsSync(join(vdir, 'viewer.js'))) {
  const v = page('Sourya, avatar test page', src('styles.css') + '\n' + readFileSync(join(vdir, 'viewer.css'), 'utf8'), readFileSync(join(vdir, 'viewer.html'), 'utf8'), [src('boot.js'), src('scene.js'), src('avatar.js'), readFileSync(join(vdir, 'viewer.js'), 'utf8')], true);
  writeFileSync(join(vdir, 'Avatar-viewer.html'), v);
  console.log('built Avatar-viewer.html', (v.length / 1048576).toFixed(2) + ' MB');
}
