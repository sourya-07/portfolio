import * as THREE from "three";
import { buildAvatar } from "./avatar.client";
import { lights } from "./lights.client";
import type { Rect } from "./hero.client";
import type { MailState } from "../lib/store";
import { buildGlassB } from "./glassB.client";
import type { GlassBreak } from "./glassShared.client";
import { createMailToken, type MailInput, type MailProbe } from "./mail.client";
import { lerp, rnd, smooth } from "./math.client";
import type { Theme3D } from "./theme3d.client";
import { LoopColor, makeTileSet } from "./tiles.client";
import { buildToken, tokenKind, wobble, type Palette } from "./tokens.client";

// The dark scene (the run and the contact scene): buildDark() from design/demo/src/scene.js —
// halo, tunnel of instanced gates and blocks, drifting tokens, cheer. Mint phase colours only.
// Keep the behaviour and the numbers.
// Phase 6h (demo final picks, scene.js ICONS and GLASS blocks): a third of the tunnel's flying pieces are technology
// tiles (tiles.client.ts), and the run ends in the glass break. Both need a renderer (the tiles' mark picture) or a
// window, so they are options: the scene tests build without them.
// GLASS LOOK (the 6 Dec redesign, demo scene.js edits marked GLASS LOOK): the break is look B "Through the last gate"
// (glassB.client.ts). It places and poses the avatar itself from the last gates to the landing (glass.pose), gets the
// view each frame and holds the dust's points, which disposeTree does not free (dispose).

export interface DarkOptions {
  tier: "high" | "medium";
  /** Phase 6h: the technology tiles among the tunnel's pieces (needs `renderer`). */
  icons?: boolean;
  /** Phase 6h: the glass break at the end of the run; p is then the stretched progress (lib/glass.ts). */
  glass?: boolean;
  /** A phone-sized window (fewer shards). */
  phone?: boolean;
  renderer?: THREE.WebGLRenderer;
  /** Read each update: frozen (no clock) and reduced motion. */
  motion?: () => { frozen: boolean; rm: boolean };
  /** DARK MODE (K5): the stage's Theme3D; lights, fog, the ring, the tunnel, the glass and the avatar then follow the theme in place. */
  theme?: Theme3D;
}

export interface DarkScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** p: run progress 0..1; aspect: view w/h; c: contact progress 0..1; fx, fy: on-screen fraction of the view. */
  update(t: number, p: number, aspect: number, c?: number, fx?: number, fy?: number): void;
  cheer(t: number): void;
  /** Ends a cheer now (used while frozen, where the clock never reaches the end). */
  endCheer(): void;
  /** The avatar's root (read by the stage's debug probe for the overlap check). */
  avatar: THREE.Object3D;
  /**
   * Phase 8, the sent message's token (three/mail.client.ts): the tracker's stage and the page boxes for
   * the next update, with the view rect it will be drawn into. `frozen`: nothing moves, so it is not drawn.
   */
  setMail(input: MailInput, rect: Rect, frozen: boolean): void;
  /** The mail token's state and box on screen (debug probe). */
  mailProbe(): MailProbe;
  /** True when the mail token needs this frame's page boxes (see MailToken.wantsBoxes). */
  mailWantsBoxes(state: MailState | null): boolean;
  /** Phase 6h: how many pieces are technology tiles (0 when off), and how many shards the pane has (0: no glass). */
  readonly iconCount: number;
  readonly shardCount: number;
  /** GLASS LOOK: the reduced-motion fade is running (a frozen page keeps drawing until it ends). */
  fading(): boolean;
  /** Frees what disposeTree(scene) does not (the glass's dust points); call both. */
  dispose(): void;
}

interface Block {
  gi: number;
  ang: number;
  rad: number;
  dz: number;
  sx: number;
  sy: number;
  sz: number;
  k: number;
  white: boolean;
}

interface Drift {
  g: THREE.Group;
  a: number;
  b: number;
  c: number;
  sp: THREE.Vector3;
}

type Pt = [number, number];

export function buildDark(pal: Palette, opts: DarkOptions): DarkScene {
  const tmp = new THREE.Vector3(),
    mtx = new THREE.Matrix4(),
    quat = new THREE.Quaternion(),
    eul = new THREE.Euler(),
    scl = new THREE.Vector3(),
    col = new THREE.Color();
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(new THREE.Color(pal.dark), 9, 50);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 120);
  const theme = opts.theme;
  const cur = () => (theme ? theme.pal : pal); // the palette now (it follows the theme)
  const rim = lights(scene, pal, pal.rim ?? pal.accent, "run", theme); // DARK MODE: pal.rim is the accent in light
  const av = buildAvatar();
  scene.add(av.root);
  // the avatar's box in its own space, in the pose it is built in (the mail token lands beside it)
  const avatarBox = new THREE.Box3().setFromObject(av.root);
  const mail = createMailToken(scene, pal, theme);
  let mailRect: Rect | null = null,
    mailFrozen = true;

  const haloMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.accent), transparent: true, opacity: 0, fog: false });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.03, 8, 120), haloMat);
  halo.position.z = -1.6;
  scene.add(halo);
  // DARK MODE: the fog and the ring behind the desk follow their tokens in place (--halo is the accent in light)
  if (theme) {
    theme.color("run", fog.color, () => theme.pal.dark);
    theme.color("run", haloMat.color, () => theme.tok("--halo", theme.pal.accent));
  }

  // tunnel of gates
  const NG = opts.tier === "high" ? 46 : 26,
    GAP = 2.3;
  const frame = (pts: Pt[], inner: Pt[]) => {
    const s = new THREE.Shape();
    pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    s.closePath();
    const h = new THREE.Path();
    inner
      .slice()
      .reverse()
      .forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1])));
    h.closePath();
    s.holes.push(h);
    return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 1 });
  };
  const poly = (n: number, r: number, rot: number): Pt[] =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i / n) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  const sq = frame(poly(4, 3.3, Math.PI / 4), poly(4, 3.14, Math.PI / 4));
  const hex = frame(poly(6, 3.0, 0), poly(6, 2.86, 0));
  const basic = () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const nSq = Math.ceil(NG * 0.62),
    nHex = NG - nSq;
  const gatesSq = new THREE.InstancedMesh(sq, basic(), nSq),
    gatesHex = new THREE.InstancedMesh(hex, basic(), nHex);
  gatesSq.frustumCulled = false;
  gatesHex.frustumCulled = false;
  scene.add(gatesSq, gatesHex);
  const NB = opts.tier === "high" ? 420 : 150;
  const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), basic(), NB);
  blocks.frustumCulled = false;
  scene.add(blocks);
  const R = rnd(21);
  const bl: Block[] = Array.from({ length: NB }, () => ({
    gi: Math.floor(R() * NG),
    ang: R() * Math.PI * 2,
    rad: 2.3 + R() * 1.5,
    dz: (R() - 0.5) * 2,
    sx: 0.05 + R() * 0.34,
    sy: 0.04 + R() * 0.16,
    sz: 0.06 + R() * 0.6,
    k: R(),
    white: R() < 0.35,
  }));
  // ICONS: about a third of the flying pieces, the ones nearest the middle of the tunnel (they pass closest to the
  // camera, so the mark can be read), are small tiles with a technology mark. The other pieces are as before.
  const tileIdx = opts.icons && opts.renderer ? bl.map((_, k) => k).sort((a, b) => bl[a]!.rad - bl[b]!.rad).slice(0, Math.round(NB / 3)) : [];
  const isTile = new Uint8Array(NB);
  tileIdx.forEach((k) => {
    isTile[k] = 1;
  });
  const tiles = tileIdx.length && opts.renderer ? makeTileSet(opts.renderer, tileIdx.length) : null;
  const tileRgb = { r: 0, g: 0, b: 0 };
  if (tiles) {
    tileIdx.forEach((_, j) => tiles.setMark(j, j * 11));
    const dk = LoopColor.parse(pal.dark);
    tiles.mat.uniforms.uInk.value.set(dk[0]!, dk[1]!, dk[2]);
    tiles.mat.uniforms.uFogCol.value.set(dk[0]!, dk[1]!, dk[2]);
    scene.add(tiles.mesh);
  }
  // GLASS: the break in the last gate. Phones and the Medium tier get fewer pieces; with the icons on a few tiles fly
  // through it with the pieces.
  const glass: GlassBreak | null = opts.glass
    ? buildGlassB(scene, pal, { lite: !!opts.phone || opts.tier !== "high", phone: !!opts.phone, icons: !!opts.icons, renderer: opts.renderer, theme })
    : null;
  const motion = opts.motion ?? (() => ({ frozen: false, rm: false }));
  // Mint phase colours. DARK MODE: tokens (--tunnel-near, --tunnel-far, --tunnel-spark); in light the same colours as
  // before, and the tunnel's three colours and its white pieces follow the theme in place
  const tok = (name: string, or: string) => (theme ? theme.tok(name, or) : or);
  const phaseCols = () => [tok("--tunnel-near", "#b6cbca"), cur().accent, tok("--tunnel-far", "#f2f4ef")];
  const PC = phaseCols().map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color];
  const white = new THREE.Color(tok("--tunnel-spark", "#ffffff"));
  if (theme) {
    PC.forEach((c, i) => theme.color("run", c, () => phaseCols()[i]!));
    theme.color("run", white, () => tok("--tunnel-spark", "#ffffff"));
  }
  const travelMax = NG * GAP + 22;

  // drifting tokens for the contact scene
  const drift: Drift[] = [];
  const RR = rnd(5);
  for (let i = 0; i < 8; i++) { // 8 on every tier (no-downgrade rule, as the hero tokens)
    const g = buildToken(tokenKind(i + 1), pal);
    scene.add(g);
    drift.push({ g, a: RR(), b: RR(), c: RR(), sp: new THREE.Vector3(RR() - 0.5, RR() - 0.5, RR() - 0.5) });
  }
  let cheerUntil = 0;

  function update(t: number, p: number, aspect: number, c = 0, fx = 1, fy = 1) {
    // the view can be larger than the window (it covers it), so work from the part that is on screen
    const va = (aspect * fx) / fy,
      narrow = va < 1.05;
    const pull = lerp(1.9, 1, smooth(0.7, 1.3, va)); // tall screens: step the camera back
    const camZ = (p < 0.28 ? lerp(4.3, 3.7, smooth(0.1, 0.28, p)) : lerp(3.7, 6.2, smooth(0.28, 0.56, p))) * pull;
    const lookY = lerp(0.42, 0.1, smooth(0.08, 0.3, p));
    camera.position.set(0, lookY, camZ);
    camera.lookAt(0, lookY, -2);
    fog.near = camZ + 3;
    fog.far = camZ + 44;
    const T20 = Math.tan((20 * Math.PI) / 180),
      hh = T20 * camZ * fy,
      hw = T20 * camZ * aspect * fx; // half height and width on screen, at the avatar
    // avatar path
    const mo = motion();
    const GX = glass && !mo.rm ? glass.extra : 0; // GLASS: the landing waits until the pane has broken
    const turn = smooth(0.25, 0.4, p),
      sink = smooth(0.24, 0.36, p),
      fall = smooth(0.42, 0.6, p),
      arrive = smooth(0.9 + GX, 0.99 + GX, p);
    const inTunnel = fall * (1 - arrive);
    // when the run ends the avatar waves in the middle; as the contact section scrolls in (c) it steps aside
    const cc = smooth(0.15, 0.95, c);
    const restX = lerp(0, narrow ? 0 : -0.57 * hw, cc),
      restY = lerp(-0.3, narrow ? lookY + hh * 0.42 : lookY - hh * 0.71, cc),
      restS = lerp(Math.min(1.1, hw * 0.75), narrow ? hw * 0.6 : hh * 0.325, cc);
    const x = lerp(Math.sin(t * 0.45) * 0.55 * inTunnel, restX, arrive);
    const y = lerp(lerp(lerp(-0.2, -1.85, sink), Math.cos(t * 0.37) * 0.35, fall), restY, arrive);
    const z = lerp(lerp(0, -7.5, fall) - (GX && glass ? glass.fall(p) : 0), 0, arrive); // GLASS: it falls on, into the pane
    av.root.position.set(x, y, z);
    av.root.scale.setScalar(lerp(1, restS, arrive));
    av.root.rotation.set(inTunnel * Math.sin(t * 0.9) * 1.1, turn * (1 - arrive) * (1.3 + inTunnel * t * 0.6), inTunnel * Math.cos(t * 0.7) * 0.9);
    const cheering = t < cheerUntil ? 1 : 0;
    const wDesk = 1 - smooth(0.02, 0.1, p),
      wFloat = smooth(0.06, 0.16, p) * (1 - fall),
      wWave = arrive * (1 - cheering);
    // GLASS LOOK: the glass places the avatar itself from the last gates to the landing, and poses it too
    const own = GX && glass ? glass.pose(av, { t, p, x, y, z, rotX: av.root.rotation.x, rotY: av.root.rotation.y, rotZ: av.root.rotation.z, restX, restY, restS }) : null;
    if (own) av.pose(own.w, t, own.lx, own.ly);
    else
      av.pose(
        { desk: wDesk, float: wFloat, fall: inTunnel, wave: wWave, cheer: arrive * cheering, idle: 0.0001 },
        t,
        arrive * Math.sin(t * 0.3) * 0.2 + arrive * cc * 0.4 * (narrow ? 0 : 1),
        0,
      );
    // halo
    haloMat.opacity = smooth(0.1, 0.2, p) * (1 - smooth(0.42, 0.56, p)) * 0.55;
    halo.visible = haloMat.opacity > 0.001; // GLASS LOOK: an unseen ring must not stand in front of the glass
    halo.rotation.z = t * 0.05;
    // tunnel
    const u = smooth(0.5, 0.93, p),
      travel = u * travelMax;
    const tunnelOn = p > 0.47 && p < 0.99;
    gatesSq.visible = gatesHex.visible = blocks.visible = tunnelOn;
    if (tiles) tiles.mesh.visible = tunnelOn; // ICONS
    if (tunnelOn) {
      const zOf = (i: number) => -i * GAP - 12 + travel,
        zCut = camZ + 1.3;
      const phaseOf = (i: number) => (i < NG * 0.34 ? 0 : i < NG * 0.67 ? 1 : 2);
      const set = (mesh: THREE.InstancedMesh, k: number, i: number) => {
        const wz = zOf(i),
          vis = wz < zCut;
        const lit = smooth(-16, -3, wz);
        eul.set(0, 0, i * 0.12 + (phaseOf(i) === 1 ? t * 0.12 : 0) + (phaseOf(i) === 2 ? -t * 0.2 + i * 0.25 : 0));
        quat.setFromEuler(eul);
        const s = vis ? (phaseOf(i) === 2 ? 0.86 + 0.14 * Math.sin(i * 1.3) : 1) : 0.0001;
        mtx.compose(tmp.set(0, 0, wz), quat, scl.set(s, s, 1));
        mesh.setMatrixAt(k, mtx);
        col.copy(PC[phaseOf(i)]).multiplyScalar(0.1 + 0.9 * lit);
        mesh.setColorAt(k, col);
      };
      for (let i = 0; i < nSq; i++) set(gatesSq, i, i);
      for (let i = 0; i < nHex; i++) set(gatesHex, i, nSq + i);
      for (let k = 0; k < NB; k++) {
        const b = bl[k]!,
          wz = zOf(b.gi) + b.dz,
          vis = wz < zCut,
          lit = smooth(-16, -3, wz);
        const a = b.ang + b.gi * 0.12,
          fl = 0.55 + 0.45 * Math.sin(t * (2 + b.k * 5) + b.k * 30);
        eul.set(0, 0, a);
        quat.setFromEuler(eul);
        const s = vis && !isTile[k] ? 1 : 0.0001; // ICONS: a piece that is a tile is drawn below, not here
        mtx.compose(tmp.set(Math.cos(a) * b.rad, Math.sin(a) * b.rad, wz), quat, scl.set(b.sx * s, b.sy * s, b.sz * s));
        blocks.setMatrixAt(k, mtx);
        col.copy(b.white ? white : PC[phaseOf(b.gi)]).multiplyScalar((0.06 + 0.94 * lit) * fl);
        blocks.setColorAt(k, col);
      }
      for (const mesh of [gatesSq, gatesHex, blocks]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      // ICONS: each tile stands where its piece was, upright and facing the camera with a small sway, in one tone
      // (the tunnel's first colour). Like the gates it is dim far away and lights up as it comes near; it does not flicker.
      if (tiles) {
        for (let j = 0; j < tileIdx.length; j++) {
          const b = bl[tileIdx[j]!]!,
            wz = zOf(b.gi) + b.dz,
            lit = smooth(-16, -3, wz),
            a = b.ang + b.gi * 0.12,
            s = wz < zCut ? 0.62 : 0.0001;
          eul.set(Math.sin(t * 0.6 + b.k * 20) * 0.2, Math.cos(t * 0.5 + b.k * 31) * 0.3, (b.k - 0.5) * 0.44);
          quat.setFromEuler(eul);
          mtx.compose(tmp.set(Math.cos(a) * b.rad, Math.sin(a) * b.rad, wz), quat, scl.set(s, s, s));
          tiles.mesh.setMatrixAt(j, mtx);
          col.copy(PC[0]).multiplyScalar(0.1 + 0.9 * lit).getRGB(tileRgb, THREE.SRGBColorSpace);
          tiles.tint[j * 3] = tileRgb.r;
          tiles.tint[j * 3 + 1] = tileRgb.g;
          tiles.tint[j * 3 + 2] = tileRgb.b;
        }
        tiles.mat.uniforms.uFog.value.set(fog.near, fog.far);
        tiles.flush();
      }
      const ph = u < 0.36 ? 0 : u < 0.68 ? 1 : 2;
      rim.color.copy(PC[ph]);
    } else rim.color.set(cur().rim ?? cur().accent); // DARK MODE: the accent in light, the mint glow in dark
    // drifting tokens in the contact scene
    for (let i = 0; i < drift.length; i++) {
      const d = drift[i]!,
        on = arrive;
      d.g.visible = on > 0.01;
      const side = i % 2 ? 1 : -1;
      const bx = narrow ? side * lerp(0.5, 0.95, d.a) * hw : (side * lerp(0.44, 1.05, d.a) - cc * 0.47) * hw;
      const by = lookY + (narrow ? lerp(0.05, 0.9, d.b) : lerp(-0.93, 0.19, d.b) - cc * 0.35) * hh;
      d.g.position.set(bx + Math.sin(t * 0.3 + i * 2) * 0.25, by + Math.cos(t * 0.4 + i) * 0.22 + (1 - on) * 3, lerp(-3.4, -1.2, d.c));
      d.g.scale.setScalar(on * (0.8 + d.c * 0.5) * (narrow ? Math.min(1, hw * 0.55) : 1));
      wobble(d.g, t * (cheering ? 4 : 1), i + 3, cheering ? 0.8 : 0);
    }
    // the sent message's token (after the avatar and the camera are placed for this frame)
    if (mailRect) {
      mail.update({
        t,
        camZ,
        lookY,
        aspect,
        rect: mailRect,
        avatar: av.root,
        avatarBox,
        on: arrive,
        narrowF: narrow ? Math.min(1, hw * 0.55) : 1,
        cheering: cheering === 1,
        frozen: mailFrozen,
      });
    }
    if (glass) glass.update(t, p, camera, camZ, mo.frozen, mo.rm, { aspect, fx, fy, lookY, av }); // GLASS (the view: the gate's size and height follow it)
    theme?.flash("run"); // DARK MODE: in dark the flash of the break is capped, and there is one flash only (theme3d.client.ts)
  }
  theme?.adopt("run", scene); // DARK MODE: the avatar, the tokens, the tiles and the glass follow the theme in place
  return {
    scene,
    camera,
    update,
    avatar: av.root,
    cheer(t: number) {
      cheerUntil = t + 4;
    },
    endCheer() {
      cheerUntil = 0;
    },
    setMail(input, rect, frozen) {
      mail.setInput(input);
      mailRect = rect;
      mailFrozen = frozen;
    },
    mailProbe: () => mail.probe(),
    mailWantsBoxes: (state) => mail.wantsBoxes(state),
    iconCount: tileIdx.length,
    shardCount: glass ? glass.shards : 0,
    fading: () => !!glass?.fading(),
    dispose() {
      glass?.dispose();
    },
  };
}
