// ---------- the real avatar: a rigged model made from the owner's photo ----------
// Expects THREE, GLTFLoader and SkeletonUtils in scope, and the model bytes embedded in the page
// (script tags with ids "glb-base" and "glb-clip-<name>", base64). If none is embedded, REAL stays
// null and the stand-in made of simple shapes is used instead.

let REAL = null; // { scene, clips: { idle, wave, fall, cheer } }

async function loadRealAvatar() {
  const bytes = (id) => {
    const el = document.getElementById(id); if (!el) return null;
    const bin = atob(el.textContent.trim()); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  };
  const base = bytes('glb-base'); if (!base) return null;
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(base, '');
  const clips = {};
  for (const el of document.querySelectorAll('script[id^="glb-clip-"]')) {
    const name = el.id.slice(9);
    const g = await loader.parseAsync(bytes(el.id), '');
    const clip = g.animations.sort((a, b) => b.duration - a.duration)[0]; if (!clip) continue;
    // keep rotations only (plus a small vertical bob of the hips for standing clips): no travel across the floor
    clip.tracks = clip.tracks.filter((tr) => tr.name.endsWith('.quaternion'));
    clip.name = name; clips[name] = clip;
  }
  REAL = { scene: gltf.scene, clips };
  return REAL;
}

// Hand-made poses, written as turns around the world axes (the avatar faces +z, its left side is +x).
// They are turned into bone rotations once, when the avatar is built, so the bones' own axes do not matter.
// Standing, floating and cheering are made by hand; waving and falling are recorded movements.
const HAND_POSES = {
  idle: [['LeftArm', 'z', -0.5], ['RightArm', 'z', 0.5], ['LeftForeArm', 'x', -0.18], ['RightForeArm', 'x', -0.18]],
  desk: [['LeftArm', 'z', -0.5], ['RightArm', 'z', 0.5], ['LeftForeArm', 'x', -0.18], ['RightForeArm', 'x', -0.18]],
  float: [['LeftArm', 'z', 0.62], ['RightArm', 'z', -0.62], ['LeftUpLeg', 'z', 0.1], ['RightUpLeg', 'z', -0.1], ['LeftLeg', 'x', 0.22], ['RightUpLeg', 'x', -0.16]],
  cheer: [['LeftArm', 'z', 2.0], ['RightArm', 'z', -2.0], ['LeftForeArm', 'z', 0.3], ['RightForeArm', 'z', -0.3]],
};
const CLIP_OF = { wave: 'wave', fall: 'fall' };

function buildRealAvatar(finish) {
  const model = SkeletonUtils.clone(REAL.scene);
  const bones = {}; let mesh = null;
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
  // finish: the same model, three materials
  const src = mesh.material, map = src.map || null;
  let mat;
  if (finish === 'toon') mat = new THREE.MeshToonMaterial({ map, gradientMap: toonRamp() });
  else mat = new THREE.MeshStandardMaterial({ map, roughness: finish === 'blocky' ? 0.95 : 0.78, metalness: 0, flatShading: finish === 'blocky' });
  mesh.material = mat; mesh.frustumCulled = false;

  // size and place it like the stand-in: about 2.3 units tall, feet at y = -0.97, facing +z
  model.updateMatrixWorld(true);
  const top = new THREE.Vector3(), foot = new THREE.Vector3();
  (bones.head_end || bones.Head).getWorldPosition(top);
  (bones.LeftToeBase || bones.LeftFoot).getWorldPosition(foot);
  const h = Math.max(0.001, top.y - Math.min(0, foot.y));
  const k = 2.3 / h;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); body.add(model);
  model.scale.multiplyScalar(k); model.position.y = -0.97;

  // glasses are a separate part on the head bone, so they stay thin and sharp
  const head = bones.Head;
  const gl = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.28, metalness: 0.75 });
  const lensM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.14, depthWrite: false });
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0065, 8, 30), metal); rim.position.x = s * 0.086; rim.scale.set(1, 0.86, 1); gl.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.066, 26), lensM); lens.position.set(s * 0.086, 0, 0.001); lens.scale.set(1, 0.86, 1); gl.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.007, 0.2), metal); arm.position.set(s * 0.158, 0.012, -0.1); gl.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.007), metal); bridge.position.y = 0.02; gl.add(bridge);
  if (head) {
    head.add(gl);
    // work in the head bone's own space: find its size in the world and the forward point of the face
    model.updateMatrixWorld(true);
    const ws = new THREE.Vector3(); head.getWorldScale(ws);
    const inv = 1 / ws.x;
    const hp = new THREE.Vector3(), ep = new THREE.Vector3(), fp = new THREE.Vector3();
    head.getWorldPosition(hp); (bones.head_end || head).getWorldPosition(ep); (bones.headfront || head).getWorldPosition(fp);
    const headH = Math.max(0.05, ep.y - hp.y);            // neck joint to the top of the head, in world units
    const eye = new THREE.Vector3(hp.x, hp.y + headH * AV.eyeUp, hp.z + (fp.z - hp.z) * AV.eyeFwd + headH * AV.eyeOut);
    head.worldToLocal(eye); gl.position.copy(eye);
    gl.scale.setScalar(inv * headH * AV.glassSize);
    // bone space may be rotated against the world: align the glasses with the world axes
    const q = new THREE.Quaternion(); head.getWorldQuaternion(q); gl.quaternion.copy(q.invert());
  }

  // movements
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const name in REAL.clips) { const a = mixer.clipAction(REAL.clips[name]); a.play(); a.setEffectiveWeight(0); actions[name] = a; }
  const names = Object.keys(bones);
  const rest = {}; for (const n of names) rest[n] = bones[n].quaternion.clone();
  // turn each hand-made pose into a target rotation per bone
  const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
  const targets = {};
  model.updateMatrixWorld(true);
  for (const key in HAND_POSES) {
    targets[key] = {};
    for (const [n, axis, angle] of HAND_POSES[key]) {
      const bn = bones[n]; if (!bn) continue;
      const pw = new THREE.Quaternion(); bn.parent.getWorldQuaternion(pw);
      const start = targets[key][n] || rest[n];
      const bw = pw.clone().multiply(start);                                   // the bone's rotation in the world
      const turned = new THREE.Quaternion().setFromAxisAngle(AX[axis], angle).multiply(bw);
      targets[key][n] = pw.clone().invert().multiply(turned);                  // back into the parent's space
    }
  }
  const look = { x: 0, y: 0 }, e = new THREE.Euler(), q2 = new THREE.Quaternion(), hq = new THREE.Quaternion();
  const started = {};

  return {
    root, body, head, real: true,
    // w: weights for idle, desk, float, cheer (hand-made) and wave, fall (recorded). t: seconds.
    pose(w, t, lx = 0, ly = 0) {
      let total = 0, clipW = 0, handW = 0;
      for (const key in w) { const v = w[key] || 0; total += v; if (actions[CLIP_OF[key]]) clipW += v; else handW += v; }
      if (total <= 0) { total = 1; handW = 1; }
      // recorded movements give one whole pose
      for (const a in actions) actions[a].setEffectiveWeight(0);
      if (clipW > 0) {
        for (const key in w) {
          const name = CLIP_OF[key], a = actions[name]; if (!a) continue;
          if (w[key] > 0.02) {
            if (started[name] == null) started[name] = t;            // each movement plays from its own beginning
            a.time = (t - started[name]) % a.getClip().duration;
            a.setEffectiveWeight(w[key] / clipW);
          } else started[name] = null;
        }
        mixer.update(0);
      } else for (const name in started) started[name] = null;
      const mixHand = handW / total;
      for (const n of names) {
        const bn = bones[n];
        if (clipW <= 0) bn.quaternion.copy(rest[n]);
        if (mixHand <= 0) continue;
        // blend the hand-made poses that are switched on
        let acc = 0; hq.copy(rest[n]);
        for (const key in w) {
          const v = w[key] || 0; if (!v || actions[CLIP_OF[key]]) continue;
          const tq = (targets[key] && targets[key][n]) || rest[n];
          acc += v; if (acc === v) hq.copy(tq); else hq.slerp(tq, v / acc);
        }
        if (clipW <= 0) bn.quaternion.copy(hq); else bn.quaternion.slerp(hq, mixHand);
      }
      // a small bounce while cheering
      body.position.y = ((w.cheer || 0) / total) * Math.abs(Math.sin(t * 6)) * 0.07;
      // breathing, and the head follows the pointer a little
      if (bones.Spine02) { e.set(0.018 * Math.sin(t * 1.6) * mixHand, 0, 0); bones.Spine02.quaternion.multiply(q2.setFromEuler(e)); }
      look.x += (lx - look.x) * 0.09; look.y += (ly - look.y) * 0.09;
      if (head) { e.set(-look.y * 0.3, look.x * 0.55, 0); head.quaternion.multiply(q2.setFromEuler(e)); }
    },
  };
}

// placement of the glasses on the face, as fractions of the head height (tuned on the test page)
const AV = { eyeUp: 0.385, eyeFwd: 1, eyeOut: 0.02, glassSize: 1.5 };

// one entry point for the scenes: the real avatar if it is there and wanted, else the stand-in
function makeAvatar(finish, which) {
  if (REAL && which !== 'standin') return buildRealAvatar(finish);
  return buildAvatar(finish);
}
