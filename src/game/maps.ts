import * as THREE from 'three';
import type { MapId } from './forms';

function toon(c: number, e = 0x000000, i = 0.35) {
  return new THREE.MeshToonMaterial({ color: c, emissive: e, emissiveIntensity: i });
}
function basic(c: number, o = 1) {
  return new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });
}

export interface ArenaBuilt {
  root: THREE.Group;
  breakables: THREE.Object3D[];
  hazards: { mesh: THREE.Object3D; type: 'lava' | 'void' | 'ice' }[];
}

function addBox(
  parent: THREE.Object3D,
  w: number, h: number, d: number,
  mat: THREE.Material,
  x: number, y: number, z: number,
  rx = 0, ry = 0, rz = 0,
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildMap(scene: THREE.Scene, mapId: MapId, tint: number): ArenaBuilt {
  // clear previous fog/bg
  scene.background = new THREE.Color(tint);
  scene.fog = new THREE.FogExp2(tint, mapId === 'nullvoid' ? 0.022 : mapId === 'flagship' ? 0.012 : 0.015);

  const root = new THREE.Group();
  root.name = 'arena';
  const breakables: THREE.Object3D[] = [];
  const hazards: ArenaBuilt['hazards'] = [];

  const floorColor =
    mapId === 'quarry' ? 0x5d4037 :
    mapId === 'bellwood' ? 0x333840 :
    mapId === 'castle' ? 0x2c2c34 :
    mapId === 'nullvoid' ? 0x2a1040 :
    mapId === 'galvan' ? 0x1a3040 :
    mapId === 'flagship' ? 0x1a1020 :
    mapId === 'orbit' ? 0x121820 :
    mapId === 'scrapyard' ? 0x3e2723 :
    mapId === 'rushmore' ? 0x37474f :
    0x1b4332;

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(32, 64),
    new THREE.MeshStandardMaterial({ color: floorColor, metalness: 0.35, roughness: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  // ring border
  const borderCol =
    mapId === 'nullvoid' ? 0xbb66ff :
    mapId === 'flagship' ? 0xff3355 :
    mapId === 'bellwood' ? 0x44aaff :
    0xd4af5a;
  const border = new THREE.Mesh(
    new THREE.TorusGeometry(30, 0.18, 8, 72),
    basic(borderCol),
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.12;
  root.add(border);

  const grid = new THREE.GridHelper(56, 28, borderCol, 0x0a1a14);
  grid.position.y = 0.03;
  root.add(grid);

  // Map-specific scenery
  if (mapId === 'woods') {
    const trunk = toon(0x4e342e, 0x1a1008, 0.2);
    const leaf = toon(0x2e7d32, 0x0a3a14, 0.35);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
      const r = 16 + Math.random() * 10;
      const g = new THREE.Group();
      addBox(g, 0.7, 3.2, 0.7, trunk, 0, 1.6, 0);
      const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.6 + Math.random() * 0.5, 10, 10), leaf);
      canopy.position.y = 3.6;
      g.add(canopy);
      g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      root.add(g);
    }
    // RV prop
    const rv = addBox(root, 4.2, 2.2, 2.2, toon(0xc0392b, 0x3a1008, 0.2), -8, 1.1, -10);
    breakables.push(rv);
  } else if (mapId === 'quarry') {
    const rock = toon(0x6d4c41, 0x2a1a10, 0.25);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 8 + Math.random() * 16;
      const b = addBox(root, 1.5 + Math.random(), 1 + Math.random() * 2, 1.5 + Math.random(), rock,
        Math.cos(a) * r, 0.8, Math.sin(a) * r, 0, Math.random(), 0);
      b.userData.breakable = true;
      b.userData.hp = 40;
      breakables.push(b);
    }
    // lava pits
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const lava = new THREE.Mesh(
        new THREE.CircleGeometry(2.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 1.2 }),
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.set(Math.cos(a) * 11, 0.05, Math.sin(a) * 11);
      root.add(lava);
      hazards.push({ mesh: lava, type: 'lava' });
    }
  } else if (mapId === 'scrapyard') {
    const metal = toon(0x607d8b, 0x1a2228, 0.3);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 7 + Math.random() * 15;
      const pile = addBox(root, 1.8, 1.2 + Math.random(), 1.8, metal, Math.cos(a) * r, 0.8, Math.sin(a) * r);
      pile.userData.breakable = true;
      pile.userData.hp = 35;
      breakables.push(pile);
    }
    const crane = addBox(root, 1, 8, 1, toon(0xffc107, 0x4a3a00, 0.3), 12, 4, -8);
    root.add(crane);
  } else if (mapId === 'rushmore') {
    const stone = toon(0x78909c, 0x263238, 0.25);
    // Hangar walls
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addBox(root, 3, 5, 1.2, stone, Math.cos(a) * 22, 2.5, Math.sin(a) * 22, 0, -a, 0);
    }
    addBox(root, 8, 0.4, 8, toon(0x455a64, 0x1a2a30, 0.3), 0, 0.2, 0);
  } else if (mapId === 'orbit' || mapId === 'flagship') {
    const hull = toon(0x37474f, 0x102028, 0.4);
    const neon = basic(mapId === 'flagship' ? 0xff2244 : 0x00e5ff);
    // platform panels
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(root, 4, 0.4, 2, hull, Math.cos(a) * 14, 0.2, Math.sin(a) * 14, 0, -a, 0);
      const light = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 0.2), neon);
      light.position.set(Math.cos(a) * 14, 0.45, Math.sin(a) * 14);
      light.rotation.y = -a;
      root.add(light);
    }
    // stars
    const starGeo = new THREE.BufferGeometry();
    const n = 200;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 1] = Math.random() * 30 + 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 })));
  } else if (mapId === 'bellwood') {
    const building = toon(0x546e7a, 0x1a2830, 0.25);
    const windowM = basic(0xffe082, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 20;
      const h = 4 + (i % 4) * 2.5;
      const b = addBox(root, 3.5, h, 3.5, building, Math.cos(a) * r, h / 2, Math.sin(a) * r);
      for (let wy = 1; wy < h - 0.5; wy += 1.2) {
        addBox(root, 0.6, 0.5, 0.1, windowM, Math.cos(a) * (r - 1.8), wy, Math.sin(a) * (r - 1.8));
      }
      if (i % 3 === 0) {
        b.userData.breakable = true;
        b.userData.hp = 80;
        breakables.push(b);
      }
    }
    // road lines
    for (let i = -10; i <= 10; i++) {
      addBox(root, 1.2, 0.04, 0.25, basic(0xffee88), i * 2.2, 0.06, 0);
    }
  } else if (mapId === 'castle') {
    const stone = toon(0x4a4a55, 0x1a1a22, 0.25);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(root, 2.5, 7, 2.5, stone, Math.cos(a) * 18, 3.5, Math.sin(a) * 18);
      addBox(root, 3, 1.2, 3, stone, Math.cos(a) * 18, 7.2, Math.sin(a) * 18);
    }
    // banners
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      addBox(root, 0.15, 3, 1.2, toon(0x6a1b9a, 0x2a0840, 0.4), Math.cos(a) * 12, 2.5, Math.sin(a) * 12);
    }
  } else if (mapId === 'nullvoid') {
    const crystal = toon(0x8e44ad, 0x4a148c, 0.7);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 18;
      const h = 1 + Math.random() * 4;
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + Math.random() * 0.5, 0), crystal);
      c.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      c.rotation.set(Math.random(), Math.random(), Math.random());
      root.add(c);
      if (Math.random() > 0.5) {
        c.userData.breakable = true;
        c.userData.hp = 25;
        breakables.push(c);
      }
    }
    const voidPit = new THREE.Mesh(
      new THREE.CircleGeometry(4, 24),
      new THREE.MeshStandardMaterial({ color: 0x12001a, emissive: 0x6600aa, emissiveIntensity: 0.8 }),
    );
    voidPit.rotation.x = -Math.PI / 2;
    voidPit.position.y = 0.04;
    root.add(voidPit);
    hazards.push({ mesh: voidPit, type: 'void' });
  } else if (mapId === 'galvan') {
    const tech = toon(0x1abc9c, 0x0a4a40, 0.45);
    const metal = toon(0x2c3e50, 0x0a1520, 0.3);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addBox(root, 1.5, 6 + (i % 3), 1.5, metal, Math.cos(a) * 17, 3, Math.sin(a) * 17);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 10), basic(0x00ffcc));
      orb.position.set(Math.cos(a) * 17, 6.5 + (i % 3), Math.sin(a) * 17);
      root.add(orb);
    }
    addBox(root, 6, 0.5, 6, tech, 0, 0.25, 0);
  } else {
    // default arena pillars
    const pillar = toon(0x1a3040, 0x0a1820, 0.3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addBox(root, 1.3, 5, 1.3, pillar, Math.cos(a) * 20, 2.5, Math.sin(a) * 20);
      addBox(root, 1.6, 0.3, 1.6, basic(0xd4af5a), Math.cos(a) * 20, 5.2, Math.sin(a) * 20);
    }
  }

  // center pad
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 32),
    new THREE.MeshStandardMaterial({
      color: 0x123528, emissive: 0x1a5a30, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.4,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.04;
  root.add(pad);

  // floating motes
  const moteGeo = new THREE.BufferGeometry();
  const mc = 70;
  const mp = new Float32Array(mc * 3);
  for (let i = 0; i < mc; i++) {
    mp[i * 3] = (Math.random() - 0.5) * 40;
    mp[i * 3 + 1] = Math.random() * 9 + 0.4;
    mp[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: borderCol, size: 0.09, transparent: true, opacity: 0.55 }),
  );
  motes.name = 'motes';
  root.add(motes);

  scene.add(root);
  return { root, breakables, hazards };
}
