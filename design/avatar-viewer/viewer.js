// ---------- avatar test page: turn it, change the finish, play a movement ----------
const qs = new URLSearchParams(location.search);
const st = { finish: qs.get('finish') || 'clay', move: qs.get('move') || 'idle', glasses: qs.get('glasses') || 'on', which: qs.get('which') || 'real', rot: Number(qs.get('rot') || 0), zoom: qs.get('zoom') || 'body' };
if (qs.get('bar') === '0') document.documentElement.classList.add('nobar');
await loadRealAvatar();
if (!REAL) { st.which = 'standin'; document.getElementById('vwNote').textContent = 'The model made from your photo is not here yet, so this shows the stand-in.'; }

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene(); scene.background = new THREE.Color(cssVar('--window'));
scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(cssVar('--dark')), 1.15));
const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(3, 4.5, 6); scene.add(key);
const rim = new THREE.DirectionalLight(new THREE.Color(cssVar('--accent')), 1.6); rim.position.set(-4, 2, -3); scene.add(rim);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
let av = null, spin = st.rot, auto = qs.get('rot') == null, drag = null;
function rebuild() {
  if (av) { scene.remove(av.root); disposeTree(av.root); }
  av = makeAvatar(st.finish, st.which); scene.add(av.root);
  av.root.traverse((o) => { if (o.geometry && o.geometry.type === 'TorusGeometry' && o.parent) o.parent.visible = st.glasses === 'on'; });
  let tris = 0; av.root.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  const el = document.getElementById('glb-base');
  document.getElementById('vwInfo').textContent = av.real
    ? `${Math.round(tris).toLocaleString()} triangles. Model file ${(el.textContent.length * 0.75 / 1024).toFixed(0)} KB. Movements loaded: ${Object.keys(REAL.clips).join(', ') || 'none yet (hand-made poses are shown)'}.`
    : `${Math.round(tris).toLocaleString()} triangles. Stand-in made of simple shapes.`;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
function paint() {
  for (const seg of document.querySelectorAll('.vw-seg')) for (const b of seg.children) b.setAttribute('aria-pressed', String(st[seg.dataset.k] === b.dataset.v));
}
document.querySelector('.vw-panel').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]'); if (!b) return;
  st[b.parentElement.dataset.k] = b.dataset.v; paint(); rebuild();
});
canvas.style.pointerEvents = 'auto'; canvas.style.touchAction = 'none';
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: spin }; auto = false; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (drag) spin = drag.s + (e.clientX - drag.x) * 0.01; });
canvas.addEventListener('pointerup', () => { drag = null; });
addEventListener('resize', resize);
rebuild(); resize(); paint();
let t = 0, prev = performance.now();
(function loop(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now; t += dt;
  if (auto) spin += dt * 0.35;
  av.root.rotation.y = spin;
  av.pose({ [st.move]: 1 }, t, 0, 0);
  const face = st.zoom === 'face';
  const dist = face ? 2.2 : 6.6, y = face ? 1.02 : 0.2;
  camera.position.set(0, y, dist); camera.lookAt(0, y, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
})(prev);
