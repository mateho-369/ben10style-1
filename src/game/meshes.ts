import * as THREE from 'three';
import type { AlienForm, FormId, SaveData } from './forms';

/** Premium stylized PBR material */
function pbr(
  color: number,
  opts: {
    emissive?: number;
    em?: number;
    metal?: number;
    rough?: number;
    opacity?: number;
  } = {},
): THREE.MeshStandardMaterial {
  const opacity = opts.opacity ?? 1;
  return new THREE.MeshStandardMaterial({
    color,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.em ?? 0,
    metalness: opts.metal ?? 0.15,
    roughness: opts.rough ?? 0.55,
    transparent: opacity < 1,
    opacity,
  });
}

function glowMat(color: number, intensity = 1.2): THREE.MeshStandardMaterial {
  return pbr(color, { emissive: color, em: intensity, metal: 0.2, rough: 0.35 });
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
  if (skin === 'gold') return { band: 0xc9a227, face: 0x141410, glow: 0xffe066, rim: 0xffd700 };
  if (skin === 'dark') return { band: 0x1a1a1a, face: 0x050805, glow: 0x00ff88, rim: 0x00cc66 };
  return { band: 0x1b3d28, face: 0x0a160e, glow: 0x7cff6b, rim: 0x39ff14 };
}

function clothesPalette(skin: ClothesSkin) {
  if (skin === 'hoodie') {
    return {
      jacket: 0x1f6b38,
      jacketDark: 0x145028,
      shirt: 0xf2f2f2,
      pants: 0x2a2a32,
      pantsDark: 0x1a1a22,
      shoes: 0x111114,
      accent: 0x7cff6b,
      hair: 0x3b2416,
      skin: 0xe8b898,
      skinShadow: 0xc48a6a,
    };
  }
  if (skin === 'plumber') {
    return {
      jacket: 0x1a2f55,
      jacketDark: 0x0f1c38,
      shirt: 0xffffff,
      pants: 0x222228,
      pantsDark: 0x15151a,
      shoes: 0x0e0e12,
      accent: 0x33aaff,
      hair: 0x3b2416,
      skin: 0xe8b898,
      skinShadow: 0xc48a6a,
    };
  }
  return {
    jacket: 0x2f9e45,
    jacketDark: 0x1f7030,
    shirt: 0xf7f7f7,
    pants: 0x6e5230,
    pantsDark: 0x4a361e,
    shoes: 0x141416,
    accent: 0x7cff6b,
    hair: 0x3b2416,
    skin: 0xe8b898,
    skinShadow: 0xc48a6a,
  };
}

function makeOmnitrix(parent: THREE.Object3D, skin: WatchSkin, glowBits: THREE.Object3D[]): THREE.Group {
  const wc = watchColors(skin);
  const watch = new THREE.Group();
  parent.add(watch);

  // Band
  add(watch, new THREE.TorusGeometry(0.115, 0.038, 10, 24), pbr(wc.band, { metal: 0.55, rough: 0.35 }), 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, 0);
  // Case
  add(watch, new THREE.CylinderGeometry(0.095, 0.1, 0.055, 16), pbr(wc.face, { metal: 0.7, rough: 0.25, emissive: wc.glow, em: 0.25 }), 0, 0, 0.02, 1, 1, 1, Math.PI / 2, 0, 0);
  // Outer ring glow
  const ring = add(watch, new THREE.TorusGeometry(0.1, 0.014, 8, 24), glowMat(wc.glow, 1.4), 0, 0, 0.045, 1, 1, 1, Math.PI / 2, 0, 0);
  glowBits.push(ring);
  // Dial face
  const dial = add(watch, new THREE.CircleGeometry(0.07, 20), glowMat(wc.glow, 1.6), 0, 0, 0.055);
  glowBits.push(dial);
  // Hourglass core
  const core = add(watch, new THREE.OctahedronGeometry(0.032, 0), glowMat(0xe8ffe8, 2.0), 0, 0, 0.07);
  glowBits.push(core);
  // Side buttons
  add(watch, new THREE.BoxGeometry(0.03, 0.045, 0.03), pbr(wc.rim, { metal: 0.6, rough: 0.3 }), 0.11, 0, 0.01);
  add(watch, new THREE.BoxGeometry(0.03, 0.045, 0.03), pbr(wc.rim, { metal: 0.6, rough: 0.3 }), -0.11, 0, 0.01);

  return watch;
}

function buildHuman(
  bodyG: THREE.Group,
  clothes: ClothesSkin,
  watchSkin: WatchSkin,
  s: number,
): Pick<HeroRig, 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'watch' | 'glowBits' | 'head' | 'animParts'> {
  const pal = clothesPalette(clothes);
  // Soft human skin (low metal, gentle warm emissive) — not plastic/Lego
  const skin = pbr(pal.skin, { rough: 0.58, metal: 0.0, emissive: 0x3a2018, em: 0.05 });
  const skinDark = pbr(pal.skinShadow, { rough: 0.62, metal: 0.0, emissive: 0x2a1510, em: 0.03 });
  const hair = pbr(pal.hair, { rough: 0.92, metal: 0.0 });
  const jacket = pbr(pal.jacket, { rough: 0.55, metal: 0.12, emissive: pal.jacket, em: 0.07 });
  const jacketDark = pbr(pal.jacketDark, { rough: 0.58, metal: 0.1 });
  const shirt = pbr(pal.shirt, { rough: 0.88, metal: 0.0 });
  const pants = pbr(pal.pants, { rough: 0.82, metal: 0.04 });
  const pantsDark = pbr(pal.pantsDark, { rough: 0.84, metal: 0.04 });
  const shoes = pbr(pal.shoes, { rough: 0.4, metal: 0.3 });
  const accent = glowMat(pal.accent, 1.15);
  const glowBits: THREE.Object3D[] = [];
  const animParts: THREE.Object3D[] = [];

  // Hips / torso core
  add(bodyG, new THREE.SphereGeometry(0.22, 16, 14), shirt, 0, 0.95 * s, 0, 1.15, 0.7, 0.9);
  // Shirt torso
  add(bodyG, new THREE.CapsuleGeometry(0.27, 0.38, 8, 14), shirt, 0, 1.22 * s, 0.02, s, s, s * 0.95);
  // Jacket body open
  add(bodyG, new THREE.CapsuleGeometry(0.32, 0.42, 8, 14), jacket, 0, 1.28 * s, 0, s * 1.05, s, s);
  // Jacket panels
  add(bodyG, new THREE.BoxGeometry(0.18, 0.55, 0.28), jacketDark, -0.22 * s, 1.25 * s, 0.12, 1, 1, 1, 0, 0.15, 0.08);
  add(bodyG, new THREE.BoxGeometry(0.18, 0.55, 0.28), jacketDark, 0.22 * s, 1.25 * s, 0.12, 1, 1, 1, 0, -0.15, -0.08);
  // Collar
  add(bodyG, new THREE.TorusGeometry(0.2, 0.04, 6, 16, Math.PI), jacket, 0, 1.55 * s, 0.04, 1.1, 1, 1.1, 0.4, 0, 0);
  // Accent stripe
  add(bodyG, new THREE.BoxGeometry(0.06, 0.5, 0.34), accent, -0.3 * s, 1.26 * s, 0.02);

  // Neck
  add(bodyG, new THREE.CylinderGeometry(0.1, 0.12, 0.14, 12), skin, 0, 1.62 * s, 0.02);

  // Head group
  const head = new THREE.Group();
  head.position.set(0, 1.88 * s, 0.02);
  bodyG.add(head);
  animParts.push(head);

  add(head, new THREE.SphereGeometry(0.265, 20, 18), skin, 0, 0, 0, 1, 1.05, 0.98);
  // Cheek / jaw soft
  add(head, new THREE.SphereGeometry(0.12, 12, 10), skinDark, -0.14, -0.08, 0.12, 1, 0.8, 0.7);
  add(head, new THREE.SphereGeometry(0.12, 12, 10), skinDark, 0.14, -0.08, 0.12, 1, 0.8, 0.7);
  // Ears
  add(head, new THREE.SphereGeometry(0.06, 8, 8), skin, -0.25, 0, 0, 0.7, 1, 0.6);
  add(head, new THREE.SphereGeometry(0.06, 8, 8), skin, 0.25, 0, 0, 0.7, 1, 0.6);
  // Eyes with whites
  add(head, new THREE.SphereGeometry(0.045, 10, 10), pbr(0xffffff, { rough: 0.3 }), -0.08, 0.04, 0.21);
  add(head, new THREE.SphereGeometry(0.045, 10, 10), pbr(0xffffff, { rough: 0.3 }), 0.08, 0.04, 0.21);
  add(head, new THREE.SphereGeometry(0.025, 8, 8), pbr(0x2a1a10, { rough: 0.4 }), -0.08, 0.04, 0.25);
  add(head, new THREE.SphereGeometry(0.025, 8, 8), pbr(0x2a1a10, { rough: 0.4 }), 0.08, 0.04, 0.25);
  add(head, new THREE.SphereGeometry(0.01, 6, 6), pbr(0xffffff, { rough: 0.2 }), -0.07, 0.05, 0.27);
  add(head, new THREE.SphereGeometry(0.01, 6, 6), pbr(0xffffff, { rough: 0.2 }), 0.09, 0.05, 0.27);
  // Brows
  add(head, new THREE.BoxGeometry(0.07, 0.015, 0.02), hair, -0.085, 0.1, 0.22, 1, 1, 1, 0, 0, 0.15);
  add(head, new THREE.BoxGeometry(0.07, 0.015, 0.02), hair, 0.085, 0.1, 0.22, 1, 1, 1, 0, 0, -0.15);
  // Nose
  add(head, new THREE.SphereGeometry(0.03, 8, 8), skinDark, 0, -0.02, 0.24, 0.7, 1, 0.9);
  // Mouth
  add(head, new THREE.BoxGeometry(0.07, 0.015, 0.02), pbr(0xb06060, { rough: 0.5 }), 0, -0.1, 0.23);
  // Freckles
  for (const [fx, fy] of [
    [-0.12, -0.02],
    [0.12, -0.03],
    [-0.1, -0.06],
    [0.1, -0.05],
  ]) {
    add(head, new THREE.SphereGeometry(0.008, 4, 4), skinDark, fx!, fy!, 0.24);
  }

  // Spiky hair cluster
  add(head, new THREE.SphereGeometry(0.28, 14, 12), hair, 0, 0.1, -0.04, 1.05, 0.72, 1.05);
  const spikes: [number, number, number, number][] = [
    [-0.14, 0.28, 0.02, 0.26],
    [-0.04, 0.34, -0.02, 0.32],
    [0.08, 0.32, 0.0, 0.3],
    [0.16, 0.26, 0.04, 0.24],
    [-0.08, 0.22, -0.14, 0.22],
    [0.05, 0.2, -0.16, 0.2],
  ];
  for (const [sx, sy, sz, h] of spikes) {
    add(head, new THREE.ConeGeometry(0.07, h, 6), hair, sx, sy, sz, 1, 1, 1, 0.15 + Math.random() * 0.2, 0, (Math.random() - 0.5) * 0.4);
  }

  // Arms
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  leftArm.position.set(-0.4 * s, 1.48 * s, 0);
  rightArm.position.set(0.4 * s, 1.48 * s, 0);
  bodyG.add(leftArm, rightArm);

  // Shoulder pads jacket
  add(leftArm, new THREE.SphereGeometry(0.12, 12, 10), jacket, -0.02, 0.02, 0);
  add(rightArm, new THREE.SphereGeometry(0.12, 12, 10), jacket, 0.02, 0.02, 0);
  // Upper arm
  add(leftArm, new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), jacket, -0.06, -0.2, 0);
  add(rightArm, new THREE.CapsuleGeometry(0.085, 0.28, 6, 10), jacket, 0.06, -0.2, 0);
  // Forearm skin
  add(leftArm, new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), skin, -0.08, -0.48, 0.02);
  add(rightArm, new THREE.CapsuleGeometry(0.07, 0.24, 6, 10), skin, 0.08, -0.48, 0.02);
  // Hands
  add(leftArm, new THREE.SphereGeometry(0.085, 10, 10), skin, -0.09, -0.68, 0.03);
  add(rightArm, new THREE.SphereGeometry(0.085, 10, 10), skin, 0.09, -0.68, 0.03);

  // Omnitrix on left wrist
  const watch = makeOmnitrix(leftArm, watchSkin, glowBits);
  watch.position.set(-0.09, -0.55, 0.06);
  watch.rotation.y = 0.3;

  // Legs
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  leftLeg.position.set(-0.15 * s, 0.78 * s, 0);
  rightLeg.position.set(0.15 * s, 0.78 * s, 0);
  bodyG.add(leftLeg, rightLeg);

  add(leftLeg, new THREE.CapsuleGeometry(0.11, 0.32, 6, 10), pants, 0, -0.18, 0);
  add(rightLeg, new THREE.CapsuleGeometry(0.11, 0.32, 6, 10), pants, 0, -0.18, 0);
  add(leftLeg, new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), pantsDark, 0, -0.48, 0.01);
  add(rightLeg, new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), pantsDark, 0, -0.48, 0.01);
  // Cargo pockets
  add(leftLeg, new THREE.BoxGeometry(0.12, 0.12, 0.08), pantsDark, 0.09, -0.12, 0.08);
  add(rightLeg, new THREE.BoxGeometry(0.12, 0.12, 0.08), pantsDark, -0.09, -0.12, 0.08);
  // Sneakers
  add(leftLeg, new THREE.BoxGeometry(0.15, 0.09, 0.28), shoes, 0, -0.68, 0.05);
  add(rightLeg, new THREE.BoxGeometry(0.15, 0.09, 0.28), shoes, 0, -0.68, 0.05);
  add(leftLeg, new THREE.BoxGeometry(0.16, 0.03, 0.1), accent, 0, -0.64, 0.14);
  add(rightLeg, new THREE.BoxGeometry(0.16, 0.03, 0.1), accent, 0, -0.64, 0.14);
  add(leftLeg, new THREE.SphereGeometry(0.05, 8, 8), shoes, 0, -0.68, -0.08);
  add(rightLeg, new THREE.SphereGeometry(0.05, 8, 8), shoes, 0, -0.68, -0.08);

  return { leftArm, rightArm, leftLeg, rightLeg, watch, glowBits, head, animParts };
}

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
  // Visual aliases for expanded roster
  const visualId: FormId = (
    form.id === 'waybig' ? 'brute' :
    form.id === 'humungousaur' ? 'brute' :
    form.id === 'upchuck' ? 'flyer' :
    form.id === 'echo' ? 'tech' :
    form.id === 'bigchill' ? 'ghost' :
    form.id === 'herox' ? 'fire' :
    form.id
  );
  const meshForm = visualId === form.id ? form : { ...form, id: visualId, color: form.color, emissive: form.emissive, scale: form.scale };

  let leftArm!: THREE.Object3D;
  let rightArm!: THREE.Object3D;
  let leftLeg!: THREE.Object3D;
  let rightLeg!: THREE.Object3D;
  let head: THREE.Object3D | undefined;
  let extraArms: THREE.Object3D[] | undefined;
  let wings: THREE.Object3D[] | undefined;
  let watch: THREE.Object3D | undefined;
  let glowBits: THREE.Object3D[] = [];
  let animParts: THREE.Object3D[] = [];

  const mat = pbr(form.color, { emissive: form.emissive, em: 0.45, metal: 0.2, rough: 0.5 });
  const dark = pbr(0x1a1a22, { metal: 0.3, rough: 0.55 });
  const white = pbr(0xf0f0f0, { rough: 0.45 });

  switch (visualId) {
    case 'human': {
      const h = buildHuman(bodyG, clothes, watchSkin, s);
      leftArm = h.leftArm;
      rightArm = h.rightArm;
      leftLeg = h.leftLeg;
      rightLeg = h.rightLeg;
      watch = h.watch;
      glowBits = h.glowBits;
      head = h.head;
      animParts = h.animParts;
      break;
    }
    case 'brute': {
      const red = pbr(0xc0392b, { emissive: 0x5a1008, em: 0.35, rough: 0.55, metal: 0.12 });
      const redDark = pbr(0x922b21, { rough: 0.6, metal: 0.1 });
      const pants = pbr(0x1a1a1a, { rough: 0.7, metal: 0.15 });
      // Massive torso
      add(bodyG, new THREE.CapsuleGeometry(0.55, 0.7, 10, 16), red, 0, 1.4 * s, 0, s, s, s);
      add(bodyG, new THREE.SphereGeometry(0.35, 14, 12), redDark, -0.28, 1.65 * s, 0.15, 1.1, 0.9, 0.9);
      add(bodyG, new THREE.SphereGeometry(0.35, 14, 12), redDark, 0.28, 1.65 * s, 0.15, 1.1, 0.9, 0.9);
      // Abs
      for (let i = 0; i < 3; i++) {
        add(bodyG, new THREE.BoxGeometry(0.18, 0.12, 0.08), redDark, -0.12, 1.15 * s + i * 0.14, 0.4);
        add(bodyG, new THREE.BoxGeometry(0.18, 0.12, 0.08), redDark, 0.12, 1.15 * s + i * 0.14, 0.4);
      }
      head = new THREE.Group();
      head.position.set(0, 2.2 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.36, 16, 14), red, 0, 0, 0);
      add(head, new THREE.BoxGeometry(0.5, 0.1, 0.28), redDark, 0, 0.22, 0.05); // brow
      const e1 = add(head, new THREE.SphereGeometry(0.07, 10, 10), glowMat(0xffe066, 1.5), -0.12, 0.02, 0.3);
      const e2 = add(head, new THREE.SphereGeometry(0.07, 10, 10), glowMat(0xffe066, 1.5), 0.12, 0.02, 0.3);
      glowBits.push(e1, e2);
      // Headband
      add(head, new THREE.TorusGeometry(0.34, 0.04, 6, 16), dark, 0, 0.15, 0, 1, 1, 1, Math.PI / 2.2, 0, 0);
      const badge = add(bodyG, new THREE.CircleGeometry(0.14, 16), glowMat(0x7cff6b, 1.4), 0, 1.5 * s, 0.55);
      glowBits.push(badge);

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      const la2 = new THREE.Group();
      const ra2 = new THREE.Group();
      leftArm.position.set(-0.7 * s, 1.7 * s, 0);
      rightArm.position.set(0.7 * s, 1.7 * s, 0);
      la2.position.set(-0.65 * s, 1.2 * s, 0.15);
      ra2.position.set(0.65 * s, 1.2 * s, 0.15);
      bodyG.add(leftArm, rightArm, la2, ra2);
      for (const [arm, side] of [
        [leftArm, -1],
        [rightArm, 1],
        [la2, -1],
        [ra2, 1],
      ] as const) {
        add(arm, new THREE.SphereGeometry(0.18, 12, 10), red, side * 0.05, 0, 0);
        add(arm, new THREE.CapsuleGeometry(0.15, 0.55, 6, 10), red, side * 0.18, -0.4, 0);
        add(arm, new THREE.SphereGeometry(0.18, 10, 10), dark, side * 0.28, -0.78, 0.05);
      }
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.28 * s, 0.7 * s, 0);
      rightLeg.position.set(0.28 * s, 0.7 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.18, 0.45, 6, 10), pants, 0, -0.3, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.18, 0.45, 6, 10), pants, 0, -0.3, 0);
      add(leftLeg, new THREE.BoxGeometry(0.28, 0.14, 0.42), dark, 0, -0.62, 0.06);
      add(rightLeg, new THREE.BoxGeometry(0.28, 0.14, 0.42), dark, 0, -0.62, 0.06);
      extraArms = [la2, ra2];
      animParts = [head];
      break;
    }
    case 'raptor': {
      const blue = pbr(0x2c6fbb, { emissive: 0x0a2858, em: 0.4, metal: 0.25, rough: 0.4 });
      const helm = pbr(0x0e0e14, { metal: 0.55, rough: 0.3 });
      add(bodyG, new THREE.CapsuleGeometry(0.24, 0.55, 8, 14), blue, 0, 1.05 * s, 0, s * 0.95, s, s * 0.85);
      add(bodyG, new THREE.ConeGeometry(0.14, 0.75, 8), blue, 0, 0.95 * s, -0.55 * s, 1, 1, 1, Math.PI / 2.3, 0, 0);
      head = new THREE.Group();
      head.position.set(0, 1.65 * s, 0.1);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.28, 16, 14), helm, 0, 0, 0, 1, 1, 1.15);
      const visor = add(head, new THREE.BoxGeometry(0.38, 0.1, 0.12), glowMat(0x7cff6b, 1.8), 0, 0.02, 0.26);
      glowBits.push(visor);
      add(bodyG, new THREE.BoxGeometry(0.07, 0.48, 0.28), white, -0.2, 1.1 * s, 0.05);
      add(bodyG, new THREE.BoxGeometry(0.07, 0.48, 0.28), white, 0.2, 1.1 * s, 0.05);
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.09, 14), glowMat(0x7cff6b, 1.3), 0, 1.15 * s, 0.28));

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.3 * s, 1.2 * s, 0.05);
      rightArm.position.set(0.3 * s, 1.2 * s, 0.05);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), blue, -0.06, -0.16, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), blue, 0.06, -0.16, 0.08);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.14 * s, 0.55 * s, 0);
      rightLeg.position.set(0.14 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.07, 0.35, 4, 8), blue, 0, -0.2, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.07, 0.35, 4, 8), blue, 0, -0.2, 0.04);
      // Sphere feet with detail rings
      for (const leg of [leftLeg, rightLeg]) {
        add(leg, new THREE.SphereGeometry(0.15, 14, 12), helm, 0, -0.45, 0.06);
        add(leg, new THREE.TorusGeometry(0.12, 0.02, 6, 16), white, 0, -0.45, 0.06, 1, 1, 1, Math.PI / 2, 0, 0);
      }
      animParts = [head];
      break;
    }
    case 'fire': {
      const rock = pbr(0x5d4037, { emissive: 0x3e2723, em: 0.25, rough: 0.85, metal: 0.1 });
      const magma = glowMat(0xff5722, 1.4);
      const flame = glowMat(0xffab00, 1.8);
      add(bodyG, new THREE.CapsuleGeometry(0.34, 0.65, 10, 16), rock, 0, 1.15 * s, 0, s, s, s);
      // Magma veins
      add(bodyG, new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), magma, -0.12, 1.2 * s, 0.28);
      add(bodyG, new THREE.CapsuleGeometry(0.05, 0.4, 4, 8), magma, 0.16, 1.1 * s, 0.26);
      add(bodyG, new THREE.CapsuleGeometry(0.04, 0.35, 4, 8), magma, 0, 1.35 * s, 0.3);
      head = new THREE.Group();
      head.position.set(0, 1.95 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.34, 16, 14), rock, 0, 0, 0);
      const el = add(head, new THREE.SphereGeometry(0.065, 10, 10), glowMat(0xffee55, 2), -0.11, 0.04, 0.28);
      const er = add(head, new THREE.SphereGeometry(0.065, 10, 10), glowMat(0xffee55, 2), 0.11, 0.04, 0.28);
      glowBits.push(el, er);
      // Flame crown
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const f = add(
          head,
          new THREE.ConeGeometry(0.1, 0.4 + (i % 3) * 0.12, 7),
          i % 2 === 0 ? flame : magma,
          Math.cos(a) * 0.14,
          0.4,
          Math.sin(a) * 0.14,
        );
        glowBits.push(f);
        animParts.push(f);
      }
      glowBits.push(add(head, new THREE.ConeGeometry(0.16, 0.55, 8), glowMat(0xfff176, 2.2), 0, 0.48, 0));
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.11, 14), glowMat(0x7cff6b, 1.3), 0, 1.25 * s, 0.4));

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.48 * s, 1.4 * s, 0);
      rightArm.position.set(0.48 * s, 1.4 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.12, 0.5, 6, 10), rock, -0.1, -0.28, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.12, 0.5, 6, 10), rock, 0.1, -0.28, 0);
      glowBits.push(add(leftArm, new THREE.SphereGeometry(0.14, 12, 10), magma, -0.12, -0.6, 0));
      glowBits.push(add(rightArm, new THREE.SphereGeometry(0.14, 12, 10), magma, 0.12, -0.6, 0));
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.18 * s, 0.6 * s, 0);
      rightLeg.position.set(0.18 * s, 0.6 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.12, 0.45, 6, 10), rock, 0, -0.28, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.12, 0.45, 6, 10), rock, 0, -0.28, 0);
      break;
    }
    case 'ghost': {
      const gmat = pbr(0xc8d6e0, { emissive: 0x4a3060, em: 0.55, rough: 0.35, metal: 0.05, opacity: 0.82 });
      const skinPeel = pbr(0x8e8e9a, { emissive: 0x3a3060, em: 0.25, rough: 0.6, opacity: 0.9 });
      add(bodyG, new THREE.SphereGeometry(0.42, 18, 16), gmat, 0, 1.55 * s, 0, s, s * 1.15, s);
      add(bodyG, new THREE.ConeGeometry(0.4, 1.05, 14, 1, true), gmat, 0, 0.82 * s, 0, s, s, s, Math.PI, 0, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const chain = add(bodyG, new THREE.CapsuleGeometry(0.035, 0.55, 4, 6), skinPeel, Math.cos(a) * 0.35, 1.0 * s, Math.sin(a) * 0.35);
        animParts.push(chain);
      }
      head = bodyG;
      const eye = add(bodyG, new THREE.SphereGeometry(0.15, 14, 12), glowMat(0x7cff6b, 1.8), 0, 1.6 * s, 0.36 * s);
      glowBits.push(eye);
      add(bodyG, new THREE.SphereGeometry(0.06, 10, 10), dark, 0, 1.6 * s, 0.48 * s);
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.42 * s, 1.4 * s, 0);
      rightArm.position.set(0.42 * s, 1.4 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.09, 0.5, 6, 10), gmat, -0.1, -0.22, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.09, 0.5, 6, 10), gmat, 0.1, -0.22, 0);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(0, 0.5, 0);
      rightLeg.position.set(0, 0.5, 0);
      bodyG.add(leftLeg, rightLeg);
      break;
    }
    case 'tech': {
      const body = pbr(0x121214, { emissive: 0x0a1a0a, em: 0.3, metal: 0.85, rough: 0.25 });
      const circuit = glowMat(0x33ff66, 1.5);
      add(bodyG, new THREE.CapsuleGeometry(0.32, 0.6, 10, 16), body, 0, 1.2 * s, 0, s, s, s);
      // Circuit traces
      add(bodyG, new THREE.BoxGeometry(0.06, 0.65, 0.36), circuit, 0, 1.2 * s, 0.08);
      add(bodyG, new THREE.BoxGeometry(0.48, 0.05, 0.36), circuit, 0, 1.4 * s, 0.08);
      add(bodyG, new THREE.BoxGeometry(0.48, 0.05, 0.36), circuit, 0, 1.05 * s, 0.08);
      add(bodyG, new THREE.BoxGeometry(0.05, 0.3, 0.3), circuit, -0.2, 1.25 * s, 0.1);
      head = new THREE.Group();
      head.position.set(0, 1.95 * s, 0);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.3, 16, 14), body, 0, 0, 0);
      const eye = add(head, new THREE.SphereGeometry(0.13, 14, 12), circuit, 0, 0.02, 0.26);
      glowBits.push(eye);
      glowBits.push(add(bodyG, new THREE.RingGeometry(0.09, 0.15, 16), circuit, 0, 1.3 * s, 0.4));

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.42 * s, 1.4 * s, 0);
      rightArm.position.set(0.42 * s, 1.4 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.1, 0.48, 6, 10), body, -0.1, -0.25, 0);
      add(rightArm, new THREE.CapsuleGeometry(0.1, 0.48, 6, 10), body, 0.1, -0.25, 0);
      glowBits.push(add(rightArm, new THREE.BoxGeometry(0.16, 0.12, 0.22), circuit, 0.14, -0.55, 0.08));
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.16 * s, 0.6 * s, 0);
      rightLeg.position.set(0.16 * s, 0.6 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.1, 0.45, 6, 10), body, 0, -0.28, 0);
      add(rightLeg, new THREE.CapsuleGeometry(0.1, 0.45, 6, 10), body, 0, -0.28, 0);
      animParts = [head];
      break;
    }
    case 'flyer': {
      const green = pbr(0x27ae60, { emissive: 0x0a4a20, em: 0.4, rough: 0.45, metal: 0.15 });
      const yellow = pbr(0xf4d03f, { emissive: 0x6a5a10, em: 0.35, rough: 0.4 });
      add(bodyG, new THREE.SphereGeometry(0.4, 16, 14), green, 0, 1.25 * s, 0, s * 1.15, s * 0.8, s);
      head = new THREE.Group();
      head.position.set(0, 1.75 * s, 0.12);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.28, 14, 12), green, 0, 0, 0);
      for (const [x, y] of [
        [-0.1, 0.06],
        [0.1, 0.06],
        [-0.16, -0.06],
        [0.16, -0.06],
      ]) {
        glowBits.push(add(head, new THREE.SphereGeometry(0.065, 10, 10), glowMat(0x7cff6b, 1.4), x!, y!, 0.22));
      }
      add(head, new THREE.ConeGeometry(0.05, 0.18, 6), yellow, -0.08, -0.15, 0.2, 1, 1, 1, Math.PI / 2, 0, 0.3);
      add(head, new THREE.ConeGeometry(0.05, 0.18, 6), yellow, 0.08, -0.15, 0.2, 1, 1, 1, Math.PI / 2, 0, -0.3);

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.38 * s, 1.25 * s, 0);
      rightArm.position.set(0.38 * s, 1.25 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.065, 0.38, 4, 8), green, -0.08, -0.15, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.065, 0.38, 4, 8), green, 0.08, -0.15, 0.08);
      const lw = new THREE.Group();
      const rw = new THREE.Group();
      lw.position.set(-0.32 * s, 1.4 * s, -0.05);
      rw.position.set(0.32 * s, 1.4 * s, -0.05);
      bodyG.add(lw, rw);
      const wingMat = pbr(0xa8e6a0, { emissive: 0x4a8a30, em: 0.45, opacity: 0.72, rough: 0.3, metal: 0.05 });
      wingMat.side = THREE.DoubleSide;
      add(lw, new THREE.PlaneGeometry(1.05, 0.58), wingMat, -0.45, 0.1, 0, 1, 1, 1, 0.25, 0.35, 0.4);
      add(rw, new THREE.PlaneGeometry(1.05, 0.58), wingMat, 0.45, 0.1, 0, 1, 1, 1, 0.25, -0.35, -0.4);
      // secondary wings
      add(lw, new THREE.PlaneGeometry(0.7, 0.35), wingMat, -0.3, -0.15, 0.05, 1, 1, 1, 0.4, 0.3, 0.3);
      add(rw, new THREE.PlaneGeometry(0.7, 0.35), wingMat, 0.3, -0.15, 0.05, 1, 1, 1, 0.4, -0.3, -0.3);
      wings = [lw, rw];
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.14 * s, 0.9 * s, 0);
      rightLeg.position.set(0.14 * s, 0.9 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.055, 0.32, 4, 8), yellow, 0, -0.18, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.055, 0.32, 4, 8), yellow, 0, -0.18, 0.04);
      animParts = [head];
      break;
    }
    case 'diamond': {
      const crystal = pbr(0x5dade2, { emissive: 0x1a6a9a, em: 0.65, metal: 0.55, rough: 0.18 });
      const shard = glowMat(0xa0e0ff, 1.3);
      add(bodyG, new THREE.OctahedronGeometry(0.52, 0), crystal, 0, 1.3 * s, 0, s * 0.9, s * 1.2, s * 0.9);
      head = new THREE.Group();
      head.position.set(0, 2.0 * s, 0);
      bodyG.add(head);
      add(head, new THREE.OctahedronGeometry(0.32, 0), crystal, 0, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(bodyG, new THREE.OctahedronGeometry(0.12, 0), crystal, Math.cos(a) * 0.48, 1.4 * s, Math.sin(a) * 0.48, 0.55, 1.3, 0.55);
      }
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.11, 12), glowMat(0x7cff6b, 1.2), 0, 1.35 * s, 0.42));
      glowBits.push(add(head, new THREE.SphereGeometry(0.055, 8, 8), shard, -0.1, 0.05, 0.22));
      glowBits.push(add(head, new THREE.SphereGeometry(0.055, 8, 8), shard, 0.1, 0.05, 0.22));

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.48 * s, 1.45 * s, 0);
      rightArm.position.set(0.48 * s, 1.45 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.OctahedronGeometry(0.18, 0), crystal, -0.12, -0.3, 0, 0.65, 1.5, 0.65);
      add(rightArm, new THREE.OctahedronGeometry(0.18, 0), crystal, 0.12, -0.3, 0, 0.65, 1.5, 0.65);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.18 * s, 0.7 * s, 0);
      rightLeg.position.set(0.18 * s, 0.7 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.OctahedronGeometry(0.16, 0), crystal, 0, -0.28, 0, 0.65, 1.35, 0.65);
      add(rightLeg, new THREE.OctahedronGeometry(0.16, 0), crystal, 0, -0.28, 0, 0.65, 1.35, 0.65);
      animParts = [head];
      break;
    }
    case 'beast': {
      const fur = pbr(0xe67e22, { emissive: 0x6a3010, em: 0.3, rough: 0.9, metal: 0.02 });
      const darkFur = pbr(0xa04000, { rough: 0.92, metal: 0.02 });
      add(bodyG, new THREE.SphereGeometry(0.48, 16, 14), fur, 0, 1.0 * s, 0, s * 1.2, s * 0.9, s * 1.1);
      head = new THREE.Group();
      head.position.set(0, 1.55 * s, 0.22);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.36, 14, 12), fur, 0, 0, 0);
      for (let i = 0; i < 4; i++) {
        add(head, new THREE.BoxGeometry(0.05, 0.16, 0.04), darkFur, -0.3, -0.05 + i * 0.07, 0.1);
        add(head, new THREE.BoxGeometry(0.05, 0.16, 0.04), darkFur, 0.3, -0.05 + i * 0.07, 0.1);
      }
      add(head, new THREE.BoxGeometry(0.32, 0.14, 0.22), darkFur, 0, -0.18, 0.22);
      // teeth
      add(head, new THREE.ConeGeometry(0.03, 0.08, 5), white, -0.08, -0.22, 0.3, 1, 1, 1, Math.PI, 0, 0);
      add(head, new THREE.ConeGeometry(0.03, 0.08, 5), white, 0.08, -0.22, 0.3, 1, 1, 1, Math.PI, 0, 0);
      for (let i = 0; i < 6; i++) {
        add(bodyG, new THREE.ConeGeometry(0.05, 0.28, 5), darkFur, (i - 2.5) * 0.1, 1.35 * s, -0.42 * s, 1, 1, 1, -0.9, 0, 0);
      }
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.45 * s, 1.1 * s, 0.12);
      rightArm.position.set(0.45 * s, 1.1 * s, 0.12);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, -0.08, -0.18, 0.08);
      add(rightArm, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, 0.08, -0.18, 0.08);
      add(leftArm, new THREE.SphereGeometry(0.13, 10, 10), darkFur, -0.12, -0.45, 0.1);
      add(rightArm, new THREE.SphereGeometry(0.13, 10, 10), darkFur, 0.12, -0.45, 0.1);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.2 * s, 0.55 * s, 0);
      rightLeg.position.set(0.2 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, 0, -0.2, 0.04);
      add(rightLeg, new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), fur, 0, -0.2, 0.04);
      animParts = [head];
      break;
    }
    case 'bolt': {
      const plate = pbr(0xf4d03f, { emissive: 0x6a5a10, em: 0.35, metal: 0.45, rough: 0.35 });
      const body = pbr(0xf5f5dc, { rough: 0.55, metal: 0.1 });
      add(bodyG, new THREE.SphereGeometry(0.52, 18, 16), body, 0, 1.1 * s, 0, s, s * 0.95, s);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        add(bodyG, new THREE.BoxGeometry(0.32, 0.48, 0.1), plate, Math.cos(a) * 0.42, 1.15 * s, Math.sin(a) * 0.42);
      }
      head = new THREE.Group();
      head.position.set(0, 1.75 * s, 0.12);
      bodyG.add(head);
      add(head, new THREE.SphereGeometry(0.3, 14, 12), body, 0, 0, 0);
      add(head, new THREE.SphereGeometry(0.06, 10, 10), dark, -0.09, 0.04, 0.25);
      add(head, new THREE.SphereGeometry(0.06, 10, 10), dark, 0.09, 0.04, 0.25);
      glowBits.push(add(bodyG, new THREE.CircleGeometry(0.1, 14), glowMat(0x7cff6b, 1.2), 0, 1.2 * s, 0.55));

      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftArm.position.set(-0.48 * s, 1.2 * s, 0);
      rightArm.position.set(0.48 * s, 1.2 * s, 0);
      bodyG.add(leftArm, rightArm);
      add(leftArm, new THREE.SphereGeometry(0.18, 12, 10), body, -0.08, -0.18, 0);
      add(rightArm, new THREE.SphereGeometry(0.18, 12, 10), body, 0.08, -0.18, 0);
      add(leftArm, new THREE.BoxGeometry(0.2, 0.24, 0.14), plate, -0.12, -0.18, 0.1);
      add(rightArm, new THREE.BoxGeometry(0.2, 0.24, 0.14), plate, 0.12, -0.18, 0.1);
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      leftLeg.position.set(-0.2 * s, 0.55 * s, 0);
      rightLeg.position.set(0.2 * s, 0.55 * s, 0);
      bodyG.add(leftLeg, rightLeg);
      add(leftLeg, new THREE.SphereGeometry(0.16, 12, 10), body, 0, -0.18, 0);
      add(rightLeg, new THREE.SphereGeometry(0.16, 12, 10), body, 0, -0.18, 0);
      animParts = [head];
      break;
    }
    default: {
      leftArm = new THREE.Group();
      rightArm = new THREE.Group();
      leftLeg = new THREE.Group();
      rightLeg = new THREE.Group();
      bodyG.add(leftArm, rightArm, leftLeg, rightLeg);
      add(bodyG, new THREE.CapsuleGeometry(0.3, 0.6, 8, 12), mat, 0, 1.1, 0);
    }
  }

  // Ground ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.58 * form.scale, 0.022, 8, 40),
    new THREE.MeshStandardMaterial({
      color: 0x7cff6b,
      emissive: 0x7cff6b,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.55,
      metalness: 0.4,
      roughness: 0.3,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);
  glowBits.push(ring);

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55 * form.scale, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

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

export type EnemyKind = 'drone' | 'turret' | 'elite' | 'boss' | 'vilgax';

export function buildEnemyMesh(kind: EnemyKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'drone') {
    const mat = pbr(0x6c3483, { emissive: 0x2a0a40, em: 0.45, metal: 0.55, rough: 0.35 });
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), mat);
    body.castShadow = true;
    g.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), glowMat(0xff3355, 1.6));
    eye.position.z = 0.38;
    g.add(eye);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.35, 4, 6), pbr(0x4a235a, { metal: 0.6, rough: 0.3 }));
      arm.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
      g.add(arm);
    }
  } else if (kind === 'turret') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.38, 14), pbr(0x34495e, { metal: 0.7, rough: 0.35 }));
    base.position.y = 0.2;
    base.castShadow = true;
    g.add(base);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), pbr(0x5d6d7e, { metal: 0.65, rough: 0.3 }));
    head.position.y = 0.62;
    g.add(head);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 10), pbr(0x1a1a1a, { metal: 0.8, rough: 0.25 }));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.62, 0.5);
    g.add(barrel);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), glowMat(0xffaa00, 1.5));
    lens.position.set(0, 0.62, 0.35);
    g.add(lens);
  } else if (kind === 'elite') {
    const body = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.68, 0),
      pbr(0x1a5276, { emissive: 0x0a2040, em: 0.5, metal: 0.6, rough: 0.3 }),
    );
    body.position.y = 0.9;
    body.castShadow = true;
    g.add(body);
    const shield = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.055, 8, 32),
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.7,
        metalness: 0.4,
        roughness: 0.2,
      }),
    );
    shield.position.y = 0.9;
    shield.name = 'shield';
    g.add(shield);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glowMat(0x00e5ff, 1.6));
    eye.position.set(0, 0.95, 0.55);
    g.add(eye);
  } else if (kind === 'vilgax') {
    const skin = pbr(0x4a148c, { emissive: 0x1a0530, em: 0.4, rough: 0.55, metal: 0.15 });
    const armor = pbr(0x1a1a2e, { metal: 0.7, rough: 0.3 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.1, 8, 16), skin);
    body.position.y = 1.55;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), skin);
    head.position.y = 2.65;
    g.add(head);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.42, 4, 6), skin);
      t.position.set((i - 2) * 0.1, 2.3, 0.35);
      t.rotation.x = 0.55;
      g.add(t);
    }
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), glowMat(0xff2244, 1.8));
    eye.position.set(0, 2.7, 0.38);
    g.add(eye);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.48), armor);
    chest.position.y = 1.65;
    g.add(chest);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.09, 10, 36),
      glowMat(0xff2244, 1.4),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    ring.name = 'bossRing';
    g.add(ring);
  } else {
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 1),
      pbr(0x1a1a2e, { emissive: 0x0a2040, em: 0.45, metal: 0.55, rough: 0.3 }),
    );
    core.position.y = 1.5;
    core.castShadow = true;
    g.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.1, 10, 40), glowMat(0xff3355, 1.3));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.5;
    ring.name = 'bossRing';
    g.add(ring);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), glowMat(0xff2244, 1.7));
    eye.position.set(0, 1.55, 0.9);
    g.add(eye);
  }
  return g;
}

export function buildArena(scene: THREE.Scene, tint = 0x050a12): THREE.Group {
  const arena = new THREE.Group();
  scene.background = new THREE.Color(tint);
  scene.fog = new THREE.FogExp2(tint, 0.014);

  // Multi-layer floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshStandardMaterial({
      color: 0x0c1c28,
      metalness: 0.55,
      roughness: 0.42,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arena.add(floor);

  // Inner metal plate
  const plate = new THREE.Mesh(
    new THREE.CircleGeometry(12, 48),
    new THREE.MeshStandardMaterial({
      color: 0x152830,
      metalness: 0.7,
      roughness: 0.3,
      emissive: 0x0a2018,
      emissiveIntensity: 0.2,
    }),
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.015;
  plate.receiveShadow = true;
  arena.add(plate);

  const gridHelper = new THREE.GridHelper(50, 50, 0x1a5a40, 0x0a281f);
  gridHelper.position.y = 0.025;
  const gridMat = gridHelper.material as THREE.Material | THREE.Material[];
  if (Array.isArray(gridMat)) gridMat.forEach((m) => { m.transparent = true; m.opacity = 0.35; });
  else {
    gridMat.transparent = true;
    gridMat.opacity = 0.35;
  }
  arena.add(gridHelper);

  // Neon borders
  const mkRing = (r: number, color: number, tube: number, y: number, opacity = 1) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(r, tube, 10, 80),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.3,
        transparent: opacity < 1,
        opacity,
        metalness: 0.4,
        roughness: 0.25,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    arena.add(m);
  };
  mkRing(26, 0x7cff6b, 0.14, 0.14);
  mkRing(22, 0x00e5ff, 0.06, 0.1, 0.7);
  mkRing(16, 0x7cff6b, 0.04, 0.08, 0.35);

  // Pillars with light shafts
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 5.5, 1.15),
      pbr(0x1a3040, { emissive: 0x0a1820, em: 0.25, metal: 0.55, rough: 0.4 }),
    );
    shaft.position.y = 2.75;
    shaft.castShadow = true;
    p.add(shaft);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.28, 1.45), glowMat(0x7cff6b, 1.2));
    cap.position.y = 5.5;
    p.add(cap);
    // vertical neon strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.5, 0.08), glowMat(0x00e5ff, 1.0));
    strip.position.set(0.55, 2.5, 0.55);
    p.add(strip);
    p.position.set(Math.cos(a) * 20, 0, Math.sin(a) * 20);
    arena.add(p);

    // Point lights on pillars
    const pl = new THREE.PointLight(0x7cff6b, 0.35, 14);
    pl.position.set(Math.cos(a) * 19, 5, Math.sin(a) * 19);
    arena.add(pl);
  }

  // Center pad with hourglass
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 40),
    new THREE.MeshStandardMaterial({
      color: 0x123528,
      emissive: 0x1a5a30,
      emissiveIntensity: 0.55,
      metalness: 0.55,
      roughness: 0.35,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.03;
  arena.add(pad);

  const hx = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.9, 0),
    new THREE.MeshStandardMaterial({
      color: 0x7cff6b,
      emissive: 0x7cff6b,
      emissiveIntensity: 0.8,
      transparent: true,
      opacity: 0.28,
      metalness: 0.5,
      roughness: 0.2,
    }),
  );
  hx.position.y = 0.2;
  hx.rotation.y = Math.PI / 4;
  hx.name = 'centerCrystal';
  arena.add(hx);

  // Cover crates
  const crateMat = pbr(0x8b6914, { emissive: 0x2a1a05, em: 0.15, rough: 0.7, metal: 0.15 });
  const metalCrate = pbr(0x4a5560, { metal: 0.7, rough: 0.35 });
  const spots = [
    [8, 6],
    [-7, 9],
    [10, -5],
    [-9, -8],
    [5, -12],
    [-12, 3],
    [14, 2],
    [-4, -14],
    [0, 11],
    [11, 11],
  ];
  spots.forEach(([x, z], i) => {
    const c = new THREE.Mesh(
      new THREE.BoxGeometry(1.5 + (i % 3) * 0.2, 1.2 + (i % 2) * 0.4, 1.5),
      i % 2 === 0 ? crateMat : metalCrate,
    );
    c.position.set(x!, 0.65, z!);
    c.rotation.y = (i * 0.7) % Math.PI;
    c.castShadow = true;
    c.receiveShadow = true;
    arena.add(c);
  });

  // Floating energy motes
  const moteGeo = new THREE.BufferGeometry();
  const moteCount = 120;
  const positions = new Float32Array(moteCount * 3);
  const colors = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 42;
    positions[i * 3 + 1] = Math.random() * 10 + 0.4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 42;
    const green = Math.random() > 0.4;
    colors[i * 3] = green ? 0.45 : 0.1;
    colors[i * 3 + 1] = green ? 1 : 0.9;
    colors[i * 3 + 2] = green ? 0.4 : 1;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.1,
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  motes.name = 'motes';
  arena.add(motes);

  scene.add(arena);
  return arena;
}
