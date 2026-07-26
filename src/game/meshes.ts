import * as THREE from 'three';
import type { AlienForm, FormId, SaveData } from './forms';

/* ═══════════════════════════════════════════════════════════
   Premium stylized-realistic materials (PBR + clearcoat)
   ═══════════════════════════════════════════════════════════ */

function pbr(
  color: number,
  opts: {
    emissive?: number;
    em?: number;
    metal?: number;
    rough?: number;
    clearcoat?: number;
    clearcoatRough?: number;
    sheen?: number;
    sheenColor?: number;
    opacity?: number;
    flat?: boolean;
  } = {},
): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.em ?? 0,
    metalness: opts.metal ?? 0.12,
    roughness: opts.rough ?? 0.48,
    clearcoat: opts.clearcoat ?? 0.25,
    clearcoatRoughness: opts.clearcoatRough ?? 0.4,
    sheen: opts.sheen ?? 0,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(opts.sheenColor ?? 0xffffff),
    transparent: (opts.opacity ?? 1) < 1,
    opacity: opts.opacity ?? 1,
    flatShading: opts.flat ?? false,
    envMapIntensity: 0.85,
  });
  return m;
}

function skinMat(hex = 0xe8b898): THREE.MeshPhysicalMaterial {
  return pbr(hex, {
    rough: 0.55,
    metal: 0.02,
    clearcoat: 0.18,
    clearcoatRough: 0.55,
    sheen: 0.35,
    sheenColor: 0xffc9a8,
    emissive: 0x3a1810,
    em: 0.04,
  });
}

function glowMat(color: number, intensity = 1.4): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.15,
    roughness: 0.25,
    toneMapped: false,
  });
}

function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export interface HeroRig {
  root: THREE.Group;
  body: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  head?: THREE.Object3D;
  extraArms?: THREE.Object3D[];
  wings?: THREE.Object3D[];
  watch?: THREE.Object3D;
  formId: FormId;
  glowBits: THREE.Object3D[];
  animParts: THREE.Object3D[];
}

export type ClothesSkin = SaveData['clothesSkin'];
export type WatchSkin = SaveData['watchSkin'];

function watchColors(skin: WatchSkin) {
  if (skin === 'gold') return { band: 0xc9a227, face: 0x14110a, glow: 0xffe066, metal: 0.85 };
  if (skin === 'dark') return { band: 0x1a1a1a, face: 0x050805, glow: 0x00ff99, metal: 0.7 };
  return { band: 0x163d22, face: 0x07140c, glow: 0x7cff6b, metal: 0.55 };
}

function clothesPalette(skin: ClothesSkin) {
  if (skin === 'hoodie') {
    return {
      jacket: 0x1a6b32,
      shirt: 0xf2f2f2,
      pants: 0x2a2a34,
      shoes: 0x111114,
      stripe: 0x7cff6b,
      accent: 0x0d3d1c,
    };
  }
  if (skin === 'plumber') {
    return {
      jacket: 0x1a2f55,
      shirt: 0xffffff,
      pants: 0x222228,
      shoes: 0x1a1a1a,
      stripe: 0x3db8ff,
      accent: 0x0a1a33,
    };
  }
  // Classic Ben Tennyson
  return {
    jacket: 0x2f9b42,
    shirt: 0xf7f7f7,
    pants: 0x6e5230,
    shoes: 0x161616,
    stripe: 0x8dff7a,
    accent: 0x1e6b2c,
  };
}

/* ═══════════════════════════════════════════════════════════
   BEN TENNYSON — detailed human hero
   ═══════════════════════════════════════════════════════════ */

function buildHuman(
  bodyG: THREE.Group,
  clothes: ClothesSkin,
  watchSkin: WatchSkin,
  s: number,
): {
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  head: THREE.Object3D;
  watch: THREE.Object3D;
  glowBits: THREE.Object3D[];
  animParts: THREE.Object3D[];
} {
  const pal = clothesPalette(clothes);
  const skin = skinMat(0xf0c2a0);
  const skinDark = skinMat(0xd4a07e);
  const hair = pbr(0x3a2416, { rough: 0.78, metal: 0.02, sheen: 0.2, sheenColor: 0x6a4030 });
  const hairTip = pbr(0x4a3020, { rough: 0.7, metal: 0.02 });
  const jacket = pbr(pal.jacket, { rough: 0.62, metal: 0.05, sheen: 0.15, sheenColor: pal.stripe });
  const jacketDark = pbr(pal.accent, { rough: 0.7, metal: 0.04 });
  const shirt = pbr(pal.shirt, { rough: 0.78, metal: 0.0 });
  const pants = pbr(pal.pants, { rough: 0.72, metal: 0.04 });
  const pantsDark = pbr(0x4a3820, { rough: 0.75, metal: 0.03 });
  const shoes = pbr(pal.shoes, { rough: 0.4, metal: 0.25, clearcoat: 0.4 });
  const stripe = pbr(pal.stripe, { rough: 0.4, metal: 0.1, emissive: pal.stripe, em: 0.15 });
  const eyeWhite = pbr(0xf8f8f8, { rough: 0.25, metal: 0.0, clearcoat: 0.6 });
  const iris = pbr(0x3d6b2e, { rough: 0.2, metal: 0.05, clearcoat: 0.8 });
  const pupil = pbr(0x0a0a0a, { rough: 0.15, metal: 0.0 });
  const brow = pbr(0x2a1a10, { rough: 0.8, metal: 0.0 });
  const lip = pbr(0xc4786a, { rough: 0.45, metal: 0.0, sheen: 0.3, sheenColor: 0xffaaaa });
  const wc = watchColors(watchSkin);
  const glowBits: THREE.Object3D[] = [];
  const animParts: THREE.Object3D[] = [];

  // ── Torso ──
  // Shirt
  add(bodyG, new THREE.CapsuleGeometry(0.24, 0.38, 8, 14), shirt, 0, 1.14 * s, 0.01, s, s, s * 0.95);
  // Jacket body (open front)
  add(bodyG, new THREE.CapsuleGeometry(0.3, 0.42, 8, 14), jacket, 0, 1.18 * s, -0.02, s * 1.08, s, s * 1.05);
  // Jacket panels L/R
  add(bodyG, new THREE.BoxGeometry(0.22, 0.52, 0.28), jacket, -0.2 * s, 1.2 * s, 0.08, s, s, s);
  add(bodyG, new THREE.BoxGeometry(0.22, 0.52, 0.28), jacket, 0.2 * s, 1.2 * s, 0.08, s, s, s);
  // Inner lining
  add(bodyG, new THREE.BoxGeometry(0.18, 0.45, 0.06), jacketDark, -0.12 * s, 1.2 * s, 0.2, s, s, s);
  add(bodyG, new THREE.BoxGeometry(0.18, 0.45, 0.06), jacketDark, 0.12 * s, 1.2 * s, 0.2, s, s, s);
  // Collar
  add(bodyG, new THREE.BoxGeometry(0.48, 0.1, 0.34), jacket, 0, 1.5 * s, 0.04, s, s, s);
  add(bodyG, new THREE.BoxGeometry(0.14, 0.16, 0.08), jacket, -0.18 * s, 1.52 * s, 0.16, s, s, s, 0.3, 0, -0.2);
  add(bodyG, new THREE.BoxGeometry(0.14, 0.16, 0.08), jacket, 0.18 * s, 1.52 * s, 0.16, s, s, s, 0.3, 0, 0.2);
  // Stripe accent
  add(bodyG, new THREE.BoxGeometry(0.07, 0.48, 0.32), stripe, -0.28 * s, 1.2 * s, 0.02, s, s, s);
  // Zipper
  add(bodyG, new THREE.BoxGeometry(0.03, 0.4, 0.04), pbr(0x888888, { metal: 0.9, rough: 0.2 }), 0, 1.2 * s, 0.22);

  // ── Head group (look-at target) ──
  const head = new THREE.Group();
  head.position.set(0, 1.62 * s, 0.02);
  bodyG.add(head);

  // Skull
  add(head, new THREE.SphereGeometry(0.245, 20, 18), skin, 0, 0.2 * s, 0, s, s * 1.06, s * 0.98);
  // Jaw / chin
  add(head, new THREE.SphereGeometry(0.16, 14, 12), skin, 0, 0.02 * s, 0.06, s * 1.05, s * 0.7, s * 0.9);
  // Cheeks
  add(head, new THREE.SphereGeometry(0.08, 10, 8), skinDark, -0.14 * s, 0.12 * s, 0.12, s, s * 0.8, s);
  add(head, new THREE.SphereGeometry(0.08, 10, 8), skinDark, 0.14 * s, 0.12 * s, 0.12, s, s * 0.8, s);
  // Ears
  add(head, new THREE.SphereGeometry(0.055, 10, 8), skin, -0.24 * s, 0.18 * s, 0, s, s * 1.15, s * 0.7);
  add(head, new THREE.SphereGeometry(0.055, 10, 8), skin, 0.24 * s, 0.18 * s, 0, s, s * 1.15, s * 0.7);
  // Nose
  add(head, new THREE.SphereGeometry(0.035, 8, 8), skinDark, 0, 0.14 * s, 0.22, s, s * 1.1, s * 1.3);
  // Mouth
  add(head, new THREE.BoxGeometry(0.08, 0.018, 0.025), lip, 0, 0.04 * s, 0.21);
  // Eyes
  add(head, new THREE.SphereGeometry(0.042, 12, 10), eyeWhite, -0.075 * s, 0.18 * s, 0.195);
  add(head, new THREE.SphereGeometry(0.042, 12, 10), eyeWhite, 0.075 * s, 0.18 * s, 0.195);
  add(head, new THREE.SphereGeometry(0.028, 10, 8), iris, -0.075 * s, 0.18 * s, 0.225);
  add(head, new THREE.SphereGeometry(0.028, 10, 8), iris, 0.075 * s, 0.18 * s, 0.225);
  add(head, new THREE.SphereGeometry(0.014, 8, 8), pupil, -0.075 * s, 0.18 * s, 0.245);
  add(head, new THREE.SphereGeometry(0.014, 8, 8), pupil, 0.075 * s, 0.18 * s, 0.245);
  // Eye shine
  add(head, new THREE.SphereGeometry(0.008, 6, 6), pbr(0xffffff, { rough: 0.1 }), -0.065 * s, 0.195 * s, 0.25);
  add(head, new THREE.SphereGeometry(0.008, 6, 6), pbr(0xffffff, { rough: 0.1 }), 0.085 * s, 0.195 * s, 0.25);
  // Brows
  add(head, new THREE.BoxGeometry(0.07, 0.016, 0.02), brow, -0.075 * s, 0.24 * s, 0.2, 1, 1, 1, 0, 0, 0.15);
  add(head, new THREE.BoxGeometry(0.07, 0.016, 0.02), brow, 0.075 * s, 0.24 * s, 0.2, 1, 1, 1, 0, 0, -0.15);

  // Spiky Ben hair — layered cones + volume
  add(head, new THREE.SphereGeometry(0.26, 16, 12), hair, 0, 0.32 * s, -0.04, 1.08, 0.72, 1.05);
  const spikes: [number, number, number, number, number][] = [
    [-0.12, 0.52, 0.02, 0.1, 0.32],
    [0.0, 0.56, -0.02, 0.12, 0.38],
    [0.12, 0.5, 0.04, 0.1, 0.3],
    [-0.06, 0.48, -0.12, 0.09, 0.26],
    [0.08, 0.46, -0.1, 0.09, 0.24],
    [-0.18, 0.42, 0.0, 0.08, 0.22],
    [0.18, 0.4, 0.02, 0.08, 0.2],
    [0.0, 0.44, 0.1, 0.07, 0.18],
  ];
  for (const [x, y, z, r, h] of spikes) {
    const sp = add(head, new THREE.ConeGeometry(r, h, 6), hair, x * s, y * s, z * s, 1, 1, 1, 0.15 + Math.random() * 0.2, 0, (x || 0.01) * 0.8);
    animParts.push(sp);
  }
  // Sideburns / fringe
  add(head, new THREE.SphereGeometry(0.08, 10, 8), hairTip, -0.2 * s, 0.22 * s, 0.05, 1, 1.2, 0.8);
  add(head, new THREE.SphereGeometry(0.08, 10, 8), hairTip, 0.2 * s, 0.22 * s, 0.05, 1, 1.2, 0.8);

  // Neck
  add(bodyG, new THREE.CylinderGeometry(0.09, 0.11, 0.14, 12), skin, 0, 1.58 * s, 0.02);

  // ── Arms ──
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.4 * s, 1.42 * s, 0);
  rightArm.position.set(0.4 * s, 1.42 * s, 0);
  bodyG.add(leftArm, rightArm);
  // Upper arm jacket
  add(leftArm, new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), jacket, -0.06, -0.12, 0);
  add(rightArm, new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), jacket, 0.06, -0.12, 0);
  // Forearm skin
  add(leftArm, new THREE.CapsuleGeometry(0.07, 0.22, 6, 10), skin, -0.08, -0.38, 0.02);
  add(rightArm, new THREE.CapsuleGeometry(0.07, 0.22, 6, 10), skin, 0.08, -0.38, 0.02);
  // Hands
  add(leftArm, new THREE.SphereGeometry(0.085, 12, 10), skin, -0.09, -0.55, 0.03);
  add(rightArm, new THREE.SphereGeometry(0.085, 12, 10), skin, 0.09, -0.55, 0.03);
  // Fingers hint
  for (let i = 0; i < 3; i++) {
    add(leftArm, new THREE.CapsuleGeometry(0.015, 0.05, 3, 4), skin, -0.09 - i * 0.02, -0.62, 0.04 + i * 0.01);
    add(rightArm, new THREE.CapsuleGeometry(0.015, 0.05, 3, 4), skin, 0.09 + i * 0.02, -0.62, 0.04 + i * 0.01);
  }

  // ── OMNITRIX (signature prop) ──
  const watch = new THREE.Group();
  watch.position.set(-0.1, -0.42, 0.05);
  leftArm.add(watch);
  // Band
  add(watch, new THREE.TorusGeometry(0.105, 0.032, 10, 24), pbr(wc.band, { metal: wc.metal, rough: 0.3, clearcoat: 0.5 }), 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0);
  // Case
  const face = add(watch, new THREE.CylinderGeometry(0.085, 0.09, 0.048, 16), pbr(wc.face, { metal: 0.7, rough: 0.25, clearcoat: 0.6 }), 0, 0, 0.015, 1, 1, 1, Math.PI / 2, 0, 0);
  // Dial glass
  const dial = add(watch, new THREE.CircleGeometry(0.068, 20), glowMat(wc.glow, 1.5), 0, 0.01, 0.042);
  // Hourglass core
  const core = add(watch, new THREE.OctahedronGeometry(0.032, 0), glowMat(0xe8ffe8, 2.0), 0, 0.015, 0.055);
  // Outer energy ring
  const ring = add(watch, new THREE.TorusGeometry(0.095, 0.01, 8, 28), glowMat(wc.glow, 1.2), 0, 0, 0.02, 1, 1, 1, Math.PI / 2, 0, 0);
  // Side buttons
  add(watch, new THREE.BoxGeometry(0.03, 0.04, 0.025), pbr(0x222, { metal: 0.6, rough: 0.3 }), -0.1, 0, 0.01);
  add(watch, new THREE.BoxGeometry(0.03, 0.04, 0.025), pbr(0x222, { metal: 0.6, rough: 0.3 }), 0.1, 0, 0.01);
  glowBits.push(dial, face, core, ring);
  animParts.push(core, ring);

  // ── Legs ──
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.13 * s, 0.74 * s, 0);
  rightLeg.position.set(0.13 * s, 0.74 * s, 0);
  bodyG.add(leftLeg, rightLeg);
  // Thigh
  add(leftLeg, new THREE.CapsuleGeometry(0.1, 0.28, 6, 10), pants, 0, -0.14, 0);
  add(rightLeg, new THREE.CapsuleGeometry(0.1, 0.28, 6, 10), pants, 0, -0.14, 0);
  // Shin
  add(leftLeg, new THREE.CapsuleGeometry(0.085, 0.26, 6, 10), pants, 0, -0.42, 0.01);
  add(rightLeg, new THREE.CapsuleGeometry(0.085, 0.26, 6, 10), pants, 0, -0.42, 0.01);
  // Cargo pockets
  add(leftLeg, new THREE.BoxGeometry(0.12, 0.1, 0.06), pantsDark, 0.09, -0.12, 0.07);
  add(rightLeg, new THREE.BoxGeometry(0.12, 0.1, 0.06), pantsDark, -0.09, -0.12, 0.07);
  // Knees
  add(leftLeg, new THREE.SphereGeometry(0.07, 10, 8), pants, 0, -0.28, 0.04);
  add(rightLeg, new THREE.SphereGeometry(0.07, 10, 8), pants, 0, -0.28, 0.04);
  // Shoes
  add(leftLeg, new THREE.BoxGeometry(0.15, 0.09, 0.28), shoes, 0, -0.6, 0.05);
  add(rightLeg, new THREE.BoxGeometry(0.15, 0.09, 0.28), shoes, 0, -0.6, 0.05);
  // Sole
  add(leftLeg, new THREE.BoxGeometry(0.16, 0.03, 0.3), pbr(0x0a0a0a, { rough: 0.9 }), 0, -0.66, 0.05);
  add(rightLeg, new THREE.BoxGeometry(0.16, 0.03, 0.3), pbr(0x0a0a0a, { rough: 0.9 }), 0, -0.66, 0.05);
  // Green shoe stripe
  add(leftLeg, new THREE.BoxGeometry(0.155, 0.025, 0.08), stripe, 0, -0.56, 0.14);
  add(rightLeg, new THREE.BoxGeometry(0.155, 0.025, 0.08), stripe, 0, -0.56, 0.14);

  return { leftArm, rightArm, leftLeg, rightLeg, head, watch, glowBits, animParts };
}

/* ═══════════════════════════════════════════════════════════
   ALIEN FORMS
   ═══════════════════════════════════════════════════════════ */

export function buildHeroMesh(
  form: AlienForm,
  clothes: ClothesSkin = 'classic',
  watchSkin: WatchSkin = 'classic',
): HeroRig {
  const root = new THREE.Group();
  root.name = `hero-${form.id}`;
  const bodyG = new THREE.Group();
  root.add(bodyG);

  const s = form.scale;
  let leftArm: THREE.Object3D = new THREE.Group();
  let rightArm: THREE.Object3D = new THREE.Group();
  let leftLeg: THREE.Object3D = new THREE.Group();
  let rightLeg: THREE.Object3D = new THREE.Group();
  let head: THREE.Object3D | undefined;
  let extraArms: THREE.Object3D[] | undefined;
  let wings: THREE.Object3D[] | undefined;
  let watch: THREE.Object3D | undefined;
  let glowBits: THREE.Object3D[] = [];
  let animParts: THREE.Object3D[] = [];

  switch (form.id) {
    case 'human': {
      const h = buildHuman(bodyG, clothes, watchSkin, s);
      leftArm = h.leftArm;
      rightArm = h.rightArm;
      leftLeg = h.leftLeg;
      rightLeg = h.rightLeg;
      head = h.head;
      watch = h.watch;
      glowBits = h.glowBits;
      animParts = h.animParts;
      break;
    }

    case 'brute': {
      // FOUR ARMS — red tetramand tank
      const red = pbr(0xc0392b, { emissive: 0x4a0a08, em: 0.25, rough: 0.48, metal: 0.08, sheen: 0.15, sheenColor: 0xff6644 });
      const redDark = pbr(0x8e2419, { rough: 0.55, metal: 0.06, emissive: 0x2a0504, em: 0.1 });
      const pants = pbr(0x1a1a1a, { rough: 0.7, metal: 0.1 });
      const gold = glowMat(0xffe066, 1.3);
      // Massive torso
      add(bodyG, new THREE.CapsuleGeometry(0.55, 0.7, 8, 16), red, 0, 1.4 * s, 0, s, s, s);
      add(bodyG, new THREE.SphereGeometry(0.35, 14, 12), redDark, -0.28 * s, 1.65 * s, 0.15, s, s * 0.7, s); // pec L
      add(bodyG, new THREE.SphereGeometry(0.35, 14, 12), redDark, 0.28 * s, 1.65 * s, 0.15, s, s * 0.7, s);
      add(bodyG, new THREE.SphereGeometry(0.3, 12, 10), redDark, 0, 1.15 * s, 0.2, s * 1.2, s * 0.6, s); // abs
      // Head
      head = new THREE.Group();
      head.position.set(0, 2.05 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.36, 16, 14), red, 0, 0.15, 0, s, s * 0.95, s);
      add(head, new THREE.BoxGeometry(0.5, 0.1, 0.22), redDark, 0, 0.38, 0.05); // brow ridge
      const e1 = add(head, new THREE.SphereGeometry(0.07, 12, 10), gold, -0.11 * s, 0.18, 0.3 * s);
      const e2 = add(head, new THREE.SphereGeometry(0.07, 12, 10), gold, 0.11 * s, 0.18, 0.3 * s);
      add(head, new THREE.SphereGeometry(0.03, 8, 8), pbr(0x1a1000, { rough: 0.2 }), -0.11 * s, 0.18, 0.35 * s);
      add(head, new THREE.SphereGeometry(0.03, 8, 8), pbr(0x1a1000, { rough: 0.2 }), 0.11 * s, 0.18, 0.35 * s);
      glowBits.push(e1, e2);
      // Jaw
      add(head, new THREE.BoxGeometry(0.28, 0.1, 0.18), redDark, 0, -0.05, 0.15);
      // Omnitrix chest badge
      const badge = add(bodyG, new THREE.CircleGeometry(0.14, 16), glowMat(0x7cff6b, 1.6), 0, 1.45 * s, 0.52);
      add(bodyG, new THREE.OctahedronGeometry(0.06, 0), glowMat(0xe8ffe8, 2), 0, 1.45 * s, 0.55);
      glowBits.push(badge);
      // 4 arms
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      const la2 = new THREE.Group();
      const ra2 = new THREE.Group();
      leftArm.position.set(-0.7 * s, 1.7 * s, 0);
      rightArm.position.set(0.7 * s, 1.7 * s, 0);
      la2.position.set(-0.65 * s, 1.2 * s, 0.15 * s);
      ra2.position.set(0.65 * s, 1.2 * s, 0.15 * s);
      bodyG.add(leftArm, rightArm, la2, ra2);
      const armSeg = (g: THREE.Object3D, side: number) => {
        add(g, new THREE.CapsuleGeometry(0.16, 0.55, 6, 10), red, side * 0.18, -0.3, 0);
        add(g, new THREE.SphereGeometry(0.14, 10, 8), redDark, side * 0.2, -0.55, 0.02); // elbow
        add(g, new THREE.CapsuleGeometry(0.13, 0.4, 6, 10), red, side * 0.25, -0.75, 0.02);
        add(g, new THREE.SphereGeometry(0.18, 12, 10), redDark, side * 0.32, -1.0, 0.04); // fist
      };
      armSeg(leftArm, -1);
      armSeg(rightArm, 1);
      armSeg(la2, -1);
      armSeg(ra2, 1);
      extraArms = [la2, ra2];
      // Legs
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.28 * s, 0.7 * s, 0);
      rightLeg.position.set(0.28 * s, 0.7 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.18, 0.5, 6, 10), pants, 0, -0.3, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.18, 0.5, 6, 10), pants, 0, -0.3, 0);
      add(leftLeg, new THREE.BoxGeometry(0.26, 0.12, 0.38), pbr(0x111, { rough: 0.5, metal: 0.2 }), 0, -0.62, 0.06);
      add(rightLeg, new THREE.BoxGeometry(0.26, 0.12, 0.38), pbr(0x111, { rough: 0.5, metal: 0.2 }), 0, -0.62, 0.06);
      break;
    }

    case 'raptor': {
      // XLR8 — blue speedster
      const blue = pbr(0x2c7fd4, { emissive: 0x0a2858, em: 0.35, rough: 0.35, metal: 0.25, clearcoat: 0.5 });
      const blueDark = pbr(0x1a4a8a, { rough: 0.4, metal: 0.3 });
      const helm = pbr(0x0e0e14, { rough: 0.3, metal: 0.55, clearcoat: 0.4 });
      const white = pbr(0xf0f4ff, { rough: 0.35, metal: 0.1 });
      add(bodyG, new THREE.CapsuleGeometry(0.24, 0.55, 8, 14), blue, 0, 1.05 * s, 0, s * 0.95, s, s * 0.85);
      // Tail
      add(bodyG, new THREE.CapsuleGeometry(0.08, 0.55, 6, 8), blue, 0, 0.9 * s, -0.5 * s, 1, 1, 1, Math.PI / 2.4, 0, 0);
      add(bodyG, new THREE.ConeGeometry(0.08, 0.25, 6), blueDark, 0, 0.85 * s, -0.85 * s, 1, 1, 1, Math.PI / 2.2, 0, 0);
      // Head / helmet
      head = new THREE.Group();
      head.position.set(0, 1.55 * s, 0.08);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.26, 16, 14), helm, 0, 0.12, 0, s, s, s * 1.15);
      add(head, new THREE.BoxGeometry(0.32, 0.08, 0.1), helm, 0, 0.05, 0.22); // snout
      const visor = add(head, new THREE.BoxGeometry(0.34, 0.09, 0.06), glowMat(0x7cff6b, 1.8), 0, 0.15, 0.26);
      glowBits.push(visor);
      // Speed stripes
      add(bodyG, new THREE.BoxGeometry(0.07, 0.45, 0.28), white, -0.2, 1.1 * s, 0);
      add(bodyG, new THREE.BoxGeometry(0.07, 0.45, 0.28), white, 0.2, 1.1 * s, 0);
      const badge = add(bodyG, new THREE.CircleGeometry(0.09, 14), glowMat(0x7cff6b, 1.5), 0, 1.2 * s, 0.26);
      glowBits.push(badge);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.3 * s, 1.2 * s, 0.05);
      rightArm.position.set(0.3 * s, 1.2 * s, 0.05);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.065, 0.32, 5, 8), blue, -0.06, -0.15, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.065, 0.32, 5, 8), blue, 0.06, -0.15, 0.08);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.14 * s, 0.55 * s, 0);
      rightLeg.position.set(0.14 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.07, 0.35, 5, 8), blue, 0, -0.18, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.07, 0.35, 5, 8), blue, 0, -0.18, 0.04);
      // Sphere feet
      add(leftLeg, new THREE.SphereGeometry(0.15, 14, 12), helm, 0, -0.42, 0.08);
      add(rightLeg, new THREE.SphereGeometry(0.15, 14, 12), helm, 0, -0.42, 0.08);
      add(leftLeg, new THREE.TorusGeometry(0.12, 0.025, 8, 16), pbr(0x333, { metal: 0.8, rough: 0.2 }), 0, -0.42, 0.08, 1, 1, 1, Math.PI / 2, 0, 0);
      add(rightLeg, new THREE.TorusGeometry(0.12, 0.025, 8, 16), pbr(0x333, { metal: 0.8, rough: 0.2 }), 0, -0.42, 0.08, 1, 1, 1, Math.PI / 2, 0, 0);
      break;
    }

    case 'fire': {
      // HEATBLAST — magma + living flame
      const rock = pbr(0x4e342e, { rough: 0.85, metal: 0.05, flat: true });
      const rockDark = pbr(0x3e2723, { rough: 0.9, metal: 0.04, flat: true });
      const magma = glowMat(0xff5722, 1.6);
      const flame = glowMat(0xffab00, 2.0);
      const flameCore = glowMat(0xfff176, 2.4);
      add(bodyG, new THREE.CapsuleGeometry(0.34, 0.65, 8, 14), rock, 0, 1.15 * s, 0, s, s, s);
      // Magma cracks
      add(bodyG, new THREE.BoxGeometry(0.08, 0.55, 0.38), magma, -0.14, 1.2 * s, 0.12);
      add(bodyG, new THREE.BoxGeometry(0.06, 0.4, 0.36), magma, 0.16, 1.1 * s, 0.1);
      add(bodyG, new THREE.BoxGeometry(0.5, 0.05, 0.36), magma, 0, 1.35 * s, 0.1);
      // Head
      head = new THREE.Group();
      head.position.set(0, 1.85 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.34, 16, 14), rock, 0, 0.12, 0, s, s, s);
      const eyeL = add(head, new THREE.SphereGeometry(0.065, 12, 10), flameCore, -0.11, 0.15, 0.28);
      const eyeR = add(head, new THREE.SphereGeometry(0.065, 12, 10), flameCore, 0.11, 0.15, 0.28);
      glowBits.push(eyeL, eyeR);
      // Flame crown
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const h = 0.4 + (i % 3) * 0.12;
        const f = add(head, new THREE.ConeGeometry(0.1 - (i % 2) * 0.02, h, 7), i % 2 ? flame : flameCore, Math.cos(a) * 0.14, 0.45 + h * 0.2, Math.sin(a) * 0.14);
        glowBits.push(f);
        animParts.push(f);
      }
      const mainFlame = add(head, new THREE.ConeGeometry(0.16, 0.6, 8), flame, 0, 0.55, 0);
      glowBits.push(mainFlame);
      animParts.push(mainFlame);
      const badge = add(bodyG, new THREE.CircleGeometry(0.11, 14), glowMat(0x7cff6b, 1.5), 0, 1.25 * s, 0.38);
      glowBits.push(badge);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.46 * s, 1.4 * s, 0);
      rightArm.position.set(0.46 * s, 1.4 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.11, 0.48, 6, 10), rock, -0.1, -0.25, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.11, 0.48, 6, 10), rock, 0.1, -0.25, 0);
      glowBits.push(add(leftArm, new THREE.SphereGeometry(0.14, 12, 10), magma, -0.12, -0.58, 0));
      glowBits.push(add(rightArm, new THREE.SphereGeometry(0.14, 12, 10), magma, 0.12, -0.58, 0));
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.18 * s, 0.6 * s, 0);
      rightLeg.position.set(0.18 * s, 0.6 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.12, 0.45, 6, 10), rockDark, 0, -0.28, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.12, 0.45, 6, 10), rockDark, 0, -0.28, 0);
      break;
    }

    case 'ghost': {
      // GHOSTFREAK
      const gmat = pbr(0xc5d0dc, {
        emissive: 0x4a3060,
        em: 0.4,
        rough: 0.35,
        metal: 0.05,
        opacity: 0.82,
        clearcoat: 0.5,
        sheen: 0.4,
        sheenColor: 0xaa88cc,
      });
      const skinPeel = pbr(0x8e8e9a, { rough: 0.6, metal: 0.05, emissive: 0x3a3060, em: 0.2, opacity: 0.9 });
      add(bodyG, new THREE.SphereGeometry(0.4, 18, 16), gmat, 0, 1.55 * s, 0, s, s * 1.15, s);
      add(bodyG, new THREE.ConeGeometry(0.38, 0.95, 14, 1, true), gmat, 0, 0.85 * s, 0, s, s, s, Math.PI, 0, 0);
      // Skin peel chains
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const chain = add(bodyG, new THREE.CapsuleGeometry(0.035, 0.55, 4, 6), skinPeel, Math.cos(a) * 0.32, 1.0 * s, Math.sin(a) * 0.32);
        animParts.push(chain);
      }
      head = new THREE.Group();
      head.position.set(0, 1.55 * s, 0);
      bodyG.add(head);
      const eye = add(head, new THREE.SphereGeometry(0.13, 14, 12), glowMat(0x7cff6b, 1.8), 0, 0.08, 0.32 * s);
      add(head, new THREE.SphereGeometry(0.055, 10, 8), pbr(0x0a0a0a, { rough: 0.2 }), 0, 0.08, 0.42 * s);
      glowBits.push(eye);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.4 * s, 1.4 * s, 0);
      rightArm.position.set(0.4 * s, 1.4 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.08, 0.48, 6, 10), gmat, -0.08, -0.2, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.08, 0.48, 6, 10), gmat, 0.08, -0.2, 0);
      // Ghost hands
      add(leftArm, new THREE.SphereGeometry(0.1, 10, 8), gmat, -0.1, -0.5, 0.02);
      add(rightArm, new THREE.SphereGeometry(0.1, 10, 8), gmat, 0.1, -0.5, 0.02);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(0, 0.5, 0);
      rightLeg.position.set(0, 0.5, 0);
      bodyG.add(leftLeg, rightLeg);
      break;
    }

    case 'tech': {
      // UPGRADE — liquid metal mechamorph
      const body = pbr(0x121212, { rough: 0.25, metal: 0.85, clearcoat: 0.6, clearcoatRough: 0.15, emissive: 0x0a1a0a, em: 0.2 });
      const circuit = glowMat(0x33ff66, 1.7);
      add(bodyG, new THREE.CapsuleGeometry(0.32, 0.6, 10, 16), body, 0, 1.18 * s, 0, s, s, s);
      // Circuit traces
      add(bodyG, new THREE.BoxGeometry(0.07, 0.65, 0.36), circuit, 0, 1.2 * s, 0.04);
      add(bodyG, new THREE.BoxGeometry(0.48, 0.05, 0.36), circuit, 0, 1.38 * s, 0.04);
      add(bodyG, new THREE.BoxGeometry(0.48, 0.05, 0.36), circuit, 0, 1.05 * s, 0.04);
      add(bodyG, new THREE.BoxGeometry(0.05, 0.3, 0.36), circuit, -0.18, 1.2 * s, 0.04);
      add(bodyG, new THREE.BoxGeometry(0.05, 0.3, 0.36), circuit, 0.18, 1.2 * s, 0.04);
      head = new THREE.Group();
      head.position.set(0, 1.85 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.3, 16, 14), body, 0, 0.12, 0);
      const eye = add(head, new THREE.SphereGeometry(0.13, 14, 12), circuit, 0, 0.14, 0.26);
      glowBits.push(eye);
      const ring = add(bodyG, new THREE.RingGeometry(0.09, 0.15, 16), circuit, 0, 1.28 * s, 0.36);
      glowBits.push(ring);
      animParts.push(ring);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.42 * s, 1.38 * s, 0);
      rightArm.position.set(0.42 * s, 1.38 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.1, 0.45, 6, 12), body, -0.08, -0.22, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.1, 0.45, 6, 12), body, 0.08, -0.22, 0);
      glowBits.push(add(rightArm, new THREE.BoxGeometry(0.16, 0.1, 0.2), circuit, 0.12, -0.52, 0.06));
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.16 * s, 0.6 * s, 0);
      rightLeg.position.set(0.16 * s, 0.6 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.1, 0.45, 6, 10), body, 0, -0.26, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.1, 0.45, 6, 10), body, 0, -0.26, 0);
      break;
    }

    case 'flyer': {
      // STINKFLY
      const green = pbr(0x27ae60, { emissive: 0x0a4a20, em: 0.3, rough: 0.45, metal: 0.1, sheen: 0.25, sheenColor: 0x88ff88 });
      const yellow = pbr(0xf4d03f, { rough: 0.4, metal: 0.08, emissive: 0x6a5a10, em: 0.15 });
      const wingMat = new THREE.MeshPhysicalMaterial({
        color: 0xb8f0a8,
        emissive: 0x4a8a30,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        metalness: 0.1,
        roughness: 0.25,
        clearcoat: 0.8,
        clearcoatRoughness: 0.15,
        transmission: 0.35,
        thickness: 0.3,
      });
      add(bodyG, new THREE.SphereGeometry(0.4, 16, 14), green, 0, 1.22 * s, 0, s * 1.15, s * 0.78, s);
      head = new THREE.Group();
      head.position.set(0, 1.65 * s, 0.1);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.28, 14, 12), green, 0, 0.1, 0);
      // 4 eyes
      for (const [x, y] of [[-0.1, 0.14], [0.1, 0.14], [-0.16, 0.02], [0.16, 0.02]]) {
        glowBits.push(add(head, new THREE.SphereGeometry(0.065, 10, 8), glowMat(0x7cff6b, 1.5), x! * s, y! * s, 0.28 * s));
      }
      // Mandibles
      add(head, new THREE.ConeGeometry(0.05, 0.18, 5), yellow, -0.09, -0.08, 0.25, 1, 1, 1, Math.PI / 2, 0, 0.35);
      add(head, new THREE.ConeGeometry(0.05, 0.18, 5), yellow, 0.09, -0.08, 0.25, 1, 1, 1, Math.PI / 2, 0, -0.35);
      // Antennae
      add(head, new THREE.CapsuleGeometry(0.015, 0.25, 3, 4), yellow, -0.08, 0.35, 0);
      add(head, new THREE.CapsuleGeometry(0.015, 0.25, 3, 4), yellow, 0.08, 0.35, 0);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.38 * s, 1.22 * s, 0);
      rightArm.position.set(0.38 * s, 1.22 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.06, 0.35, 4, 8), green, -0.08, -0.12, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.06, 0.35, 4, 8), green, 0.08, -0.12, 0.08);
      const lw = new THREE.Group();
      const rw = new THREE.Group();
      lw.position.set(-0.32 * s, 1.38 * s, -0.05);
      rw.position.set(0.32 * s, 1.38 * s, -0.05);
      bodyG.add(lw, rw);
      add(lw, new THREE.PlaneGeometry(1.05, 0.55), wingMat, -0.48, 0.08, 0, 1, 1, 1, 0.2, 0.3, 0.35);
      add(rw, new THREE.PlaneGeometry(1.05, 0.55), wingMat, 0.48, 0.08, 0, 1, 1, 1, 0.2, -0.3, -0.35);
      // secondary wings
      add(lw, new THREE.PlaneGeometry(0.6, 0.35), wingMat, -0.3, -0.1, 0.05, 1, 1, 1, 0.4, 0.2, 0.2);
      add(rw, new THREE.PlaneGeometry(0.6, 0.35), wingMat, 0.3, -0.1, 0.05, 1, 1, 1, 0.4, -0.2, -0.2);
      wings = [lw, rw];
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.14 * s, 0.9 * s, 0);
      rightLeg.position.set(0.14 * s, 0.9 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.05, 0.32, 4, 6), yellow, 0, -0.18, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.05, 0.32, 4, 6), yellow, 0, -0.18, 0.04);
      break;
    }

    case 'diamond': {
      // DIAMONDHEAD
      const crystal = pbr(0x4fc3f7, {
        emissive: 0x1565c0,
        em: 0.45,
        rough: 0.12,
        metal: 0.35,
        clearcoat: 1.0,
        clearcoatRough: 0.08,
      });
      const crystalDark = pbr(0x0288d1, { rough: 0.15, metal: 0.4, clearcoat: 0.9, emissive: 0x01579b, em: 0.3 });
      const shard = glowMat(0xb3e5fc, 1.4);
      add(bodyG, new THREE.OctahedronGeometry(0.52, 0), crystal, 0, 1.3 * s, 0, s * 0.9, s * 1.25, s * 0.9);
      head = new THREE.Group();
      head.position.set(0, 1.95 * s, 0);
      bodyG.add(head);
      add(head, new THREE.OctahedronGeometry(0.32, 0), crystal, 0, 0.1, 0, s, s, s);
      // Spikes
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(bodyG, new THREE.OctahedronGeometry(0.12, 0), crystalDark, Math.cos(a) * 0.48, 1.35 * s + Math.sin(i) * 0.1, Math.sin(a) * 0.48, 0.55, 1.3, 0.55);
      }
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.1, 12), glowMat(0x7cff6b, 1.5), 0, 1.35 * s, 0.42));
      const el = add(head, new THREE.SphereGeometry(0.05, 10, 8), shard, -0.09, 0.12, 0.22);
      const er = add(head, new THREE.SphereGeometry(0.05, 10, 8), shard, 0.09, 0.12, 0.22);
      glowBits.push(el, er);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.48 * s, 1.45 * s, 0);
      rightArm.position.set(0.48 * s, 1.45 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.OctahedronGeometry(0.18, 0), crystal, -0.12, -0.28, 0, 0.65, 1.5, 0.65);
      add(rightArm, new THREE.OctahedronGeometry(0.18, 0), crystal, 0.12, -0.28, 0, 0.65, 1.5, 0.65);
      add(leftArm, new THREE.OctahedronGeometry(0.12, 0), crystalDark, -0.18, -0.55, 0, 0.7, 1.2, 0.7);
      add(rightArm, new THREE.OctahedronGeometry(0.12, 0), crystalDark, 0.18, -0.55, 0, 0.7, 1.2, 0.7);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.18 * s, 0.7 * s, 0);
      rightLeg.position.set(0.18 * s, 0.7 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.OctahedronGeometry(0.16, 0), crystal, 0, -0.28, 0, 0.65, 1.35, 0.65);
      add(rightLeg, new THREE.OctahedronGeometry(0.16, 0), crystal, 0, -0.28, 0, 0.65, 1.35, 0.65);
      break;
    }

    case 'beast': {
      // WILDMUTT
      const fur = pbr(0xe67e22, { rough: 0.85, metal: 0.02, sheen: 0.5, sheenColor: 0xffaa55, emissive: 0x5a2808, em: 0.12 });
      const darkFur = pbr(0xa04000, { rough: 0.88, metal: 0.02, sheen: 0.3, sheenColor: 0xcc6622 });
      add(bodyG, new THREE.SphereGeometry(0.48, 16, 14), fur, 0, 0.98 * s, 0, s * 1.2, s * 0.88, s * 1.1);
      head = new THREE.Group();
      head.position.set(0, 1.45 * s, 0.18);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.36, 14, 12), fur, 0, 0.1, 0, s, s, s);
      // Gill receptors (no eyes)
      for (let i = 0; i < 4; i++) {
        add(head, new THREE.BoxGeometry(0.05, 0.16, 0.035), darkFur, -0.3 * s, 0.05 + i * 0.07, 0.1);
        add(head, new THREE.BoxGeometry(0.05, 0.16, 0.035), darkFur, 0.3 * s, 0.05 + i * 0.07, 0.1);
      }
      // Jaw
      add(head, new THREE.BoxGeometry(0.32, 0.14, 0.24), darkFur, 0, -0.12, 0.28 * s);
      // Teeth
      for (let i = 0; i < 4; i++) {
        add(head, new THREE.ConeGeometry(0.02, 0.06, 4), pbr(0xf5f5f5, { rough: 0.3 }), (i - 1.5) * 0.06, -0.18, 0.38);
      }
      // Quills
      for (let i = 0; i < 6; i++) {
        const q = add(bodyG, new THREE.ConeGeometry(0.05, 0.32, 5), darkFur, (i - 2.5) * 0.1, 1.3 * s, -0.42 * s, 1, 1, 1, -0.85, 0, 0);
        animParts.push(q);
      }
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.42 * s, 1.05 * s, 0.12);
      rightArm.position.set(0.42 * s, 1.05 * s, 0.12);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.11, 0.35, 6, 8), fur, -0.08, -0.18, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.11, 0.35, 6, 8), fur, 0.08, -0.18, 0.08);
      add(leftArm, new THREE.SphereGeometry(0.13, 12, 10), darkFur, -0.12, -0.45, 0.1);
      add(rightArm, new THREE.SphereGeometry(0.13, 12, 10), darkFur, 0.12, -0.45, 0.1);
      // Claws
      for (let i = 0; i < 3; i++) {
        add(leftArm, new THREE.ConeGeometry(0.02, 0.1, 4), pbr(0xeee, { rough: 0.3 }), -0.12 - i * 0.03, -0.55, 0.12);
        add(rightArm, new THREE.ConeGeometry(0.02, 0.1, 4), pbr(0xeee, { rough: 0.3 }), 0.12 + i * 0.03, -0.55, 0.12);
      }
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.2 * s, 0.55 * s, 0);
      rightLeg.position.set(0.2 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, 0, -0.2, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, 0, -0.2, 0.04);
      break;
    }

    case 'bolt': {
      // CANNONBOLT
      const plate = pbr(0xf4d03f, { rough: 0.35, metal: 0.35, clearcoat: 0.55, emissive: 0x6a5a10, em: 0.15 });
      const body = pbr(0xf5f0dc, { rough: 0.55, metal: 0.05, sheen: 0.2 });
      const plateDark = pbr(0xd4a017, { rough: 0.4, metal: 0.4, clearcoat: 0.4 });
      add(bodyG, new THREE.SphereGeometry(0.52, 20, 18), body, 0, 1.08 * s, 0, s, s * 0.95, s);
      // Armor plates
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(bodyG, new THREE.BoxGeometry(0.32, 0.48, 0.1), i % 2 ? plate : plateDark, Math.cos(a) * 0.48, 1.12 * s, Math.sin(a) * 0.48);
      }
      head = new THREE.Group();
      head.position.set(0, 1.65 * s, 0.08);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.3, 14, 12), body, 0, 0.1, 0);
      add(head, new THREE.SphereGeometry(0.065, 10, 8), pbr(0x1a1a1a, { rough: 0.3 }), -0.09, 0.14, 0.28 * s);
      add(head, new THREE.SphereGeometry(0.065, 10, 8), pbr(0x1a1a1a, { rough: 0.3 }), 0.09, 0.14, 0.28 * s);
      // Eye shine
      add(head, new THREE.SphereGeometry(0.02, 6, 6), pbr(0xffffff, { rough: 0.1 }), -0.08, 0.16, 0.32 * s);
      add(head, new THREE.SphereGeometry(0.02, 6, 6), pbr(0xffffff, { rough: 0.1 }), 0.1, 0.16, 0.32 * s);
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.09, 14), glowMat(0x7cff6b, 1.5), 0, 1.18 * s, 0.55));
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.48 * s, 1.15 * s, 0);
      rightArm.position.set(0.48 * s, 1.15 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.SphereGeometry(0.18, 12, 10), body, -0.08, -0.15, 0);
      add(rightArm, new THREE.SphereGeometry(0.18, 12, 10), body, 0.08, -0.15, 0);
      add(leftArm, new THREE.BoxGeometry(0.2, 0.22, 0.14), plate, -0.12, -0.15, 0.08);
      add(rightArm, new THREE.BoxGeometry(0.2, 0.22, 0.14), plate, 0.12, -0.15, 0.08);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.2 * s, 0.55 * s, 0);
      rightLeg.position.set(0.2 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.SphereGeometry(0.16, 12, 10), body, 0, -0.18, 0);
      add(rightLeg, new THREE.SphereGeometry(0.16, 12, 10), body, 0, -0.18, 0);
      break;
    }

    default: {
      bodyG.add(leftArm, rightArm, leftLeg, rightLeg);
    }
  }

  // Ground energy ring under every form
  const groundRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55 * form.scale, 0.022, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0x7cff6b, transparent: true, opacity: 0.55, toneMapped: false }),
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.04;
  root.add(groundRing);
  glowBits.push(groundRing);

  // Soft contact shadow blob
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.45 * form.scale, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  root.add(blob);

  return {
    root,
    body: bodyG,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    extraArms,
    wings,
    watch,
    formId: form.id,
    glowBits,
    animParts,
  };
}

/* ═══════════════════════════════════════════════════════════
   ENEMIES
   ═══════════════════════════════════════════════════════════ */

export type EnemyKind = 'drone' | 'turret' | 'elite' | 'boss' | 'vilgax';

export function buildEnemyMesh(kind: EnemyKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'drone') {
    const mat = pbr(0x6c3483, { emissive: 0x2a0a40, em: 0.5, metal: 0.6, rough: 0.3, clearcoat: 0.4 });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), mat);
    body.castShadow = true;
    g.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), glowMat(0xff3355, 1.8));
    eye.position.z = 0.4;
    g.add(eye);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.38, 4, 6), pbr(0x4a235a, { metal: 0.65, rough: 0.28 }));
      arm.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0);
      g.add(arm);
    }
    // thruster glow
    const thruster = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), glowMat(0xaa44ff, 1.4));
    thruster.position.y = -0.4;
    g.add(thruster);
  } else if (kind === 'turret') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.38, 16), pbr(0x34495e, { metal: 0.75, rough: 0.3 }));
    base.position.y = 0.2;
    base.castShadow = true;
    g.add(base);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), pbr(0x5d6d7e, { metal: 0.7, rough: 0.28, clearcoat: 0.3 }));
    head.position.y = 0.62;
    g.add(head);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.75, 12), pbr(0x1a1a1a, { metal: 0.85, rough: 0.2 }));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.62, 0.52);
    g.add(barrel);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), glowMat(0xffaa00, 1.6));
    lens.position.set(0, 0.62, 0.35);
    g.add(lens);
  } else if (kind === 'elite') {
    const body = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68, 0),
      pbr(0x1a5276, { emissive: 0x0a2040, em: 0.55, metal: 0.65, rough: 0.28, clearcoat: 0.45 }),
    );
    body.position.y = 0.9;
    body.castShadow = true;
    g.add(body);
    const shield = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.055, 10, 40),
      new THREE.MeshPhysicalMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.3,
        transparent: true,
        opacity: 0.65,
        metalness: 0.4,
        roughness: 0.15,
        clearcoat: 0.8,
        toneMapped: false,
      }),
    );
    shield.position.y = 0.9;
    shield.name = 'shield';
    g.add(shield);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), glowMat(0x00e5ff, 1.7));
    eye.position.set(0, 0.95, 0.55);
    g.add(eye);
  } else if (kind === 'vilgax') {
    const skin = pbr(0x5e35b1, { emissive: 0x1a0530, em: 0.35, rough: 0.5, metal: 0.12, sheen: 0.2, sheenColor: 0xaa66ff });
    const armor = pbr(0x1a1a2e, { metal: 0.75, rough: 0.28, clearcoat: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.15, 10, 18), skin);
    body.position.y = 1.55;
    body.castShadow = true;
    g.add(body);
    // Shoulders
    const sl = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), armor);
    sl.position.set(-0.7, 2.0, 0);
    g.add(sl);
    const sr = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), armor);
    sr.position.set(0.7, 2.0, 0);
    g.add(sr);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 16), skin);
    head.position.y = 2.7;
    g.add(head);
    // Tentacle beard
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.45, 4, 6), skin);
      t.position.set((i - 2.5) * 0.1, 2.28, 0.38);
      t.rotation.x = 0.55 + (i % 2) * 0.15;
      g.add(t);
    }
    // Red eye
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), glowMat(0xff2244, 2.0));
    eye.position.set(0, 2.75, 0.4);
    g.add(eye);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.58, 0.5), armor);
    chest.position.y = 1.65;
    g.add(chest);
    // Chest gem
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat(0xff4466, 1.6));
    gem.position.set(0, 1.7, 0.28);
    g.add(gem);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.09, 12, 48), glowMat(0xff2244, 1.5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    ring.name = 'bossRing';
    g.add(ring);
  } else {
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 1),
      pbr(0x1a1a2e, { emissive: 0x0a2040, em: 0.5, metal: 0.6, rough: 0.28, clearcoat: 0.4 }),
    );
    core.position.y = 1.5;
    core.castShadow = true;
    g.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.1, 12, 48), glowMat(0xff3355, 1.4));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.5;
    ring.name = 'bossRing';
    g.add(ring);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), glowMat(0xff2244, 1.8));
    eye.position.set(0, 1.55, 0.9);
    g.add(eye);
  }
  return g;
}

/** Legacy arena helper kept for compatibility */
export function buildArena(scene: THREE.Scene, tint = 0x050a12): THREE.Group {
  const arena = new THREE.Group();
  scene.background = new THREE.Color(tint);
  scene.fog = new THREE.FogExp2(tint, 0.014);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    pbr(0x0d1f2d, { metal: 0.45, rough: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arena.add(floor);

  const grid = new THREE.GridHelper(50, 40, 0x1a4a3a, 0x0a2a22);
  grid.position.y = 0.02;
  arena.add(grid);

  const border = new THREE.Mesh(
    new THREE.TorusGeometry(26, 0.14, 10, 80),
    new THREE.MeshBasicMaterial({ color: 0x7cff6b, toneMapped: false }),
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.15;
  arena.add(border);

  scene.add(arena);
  return arena;
}
