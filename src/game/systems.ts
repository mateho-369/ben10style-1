import * as THREE from 'three';
import type { SkillDef } from './forms';

/** Ground range indicator for hold-to-aim skills */
export class RangeIndicator {
  group: THREE.Group;
  private circle: THREE.Mesh;
  private cone: THREE.Mesh;
  private line: THREE.Mesh;
  private ring: THREE.Mesh;
  visible = false;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    const mk = (geo: THREE.BufferGeometry, color: number, opacity = 0.35) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.group.add(m);
      return m;
    };

    this.circle = mk(new THREE.CircleGeometry(1, 48), 0xd4af5a, 0.32);
    this.ring = mk(new THREE.RingGeometry(0.85, 1, 48), 0xf0d78c, 0.42);
    // cone as triangle fan approx via circle scaled - use plane wedge
    this.cone = mk(new THREE.CircleGeometry(1, 48, 0, Math.PI * 0.45), 0x6aa8e8, 0.34);
    this.line = mk(new THREE.PlaneGeometry(0.45, 1), 0xc97a4a, 0.36);
    this.line.rotation.x = -Math.PI / 2;
  }

  show(
    origin: THREE.Vector3,
    facing: THREE.Vector3,
    skill: Pick<SkillDef, 'range' | 'shape' | 'coneAngle' | 'color'>,
    colorHex?: string,
  ) {
    this.visible = true;
    this.group.visible = true;
    this.group.position.set(origin.x, 0.08, origin.z);
    const yaw = Math.atan2(facing.x, facing.z);
    this.group.rotation.y = yaw;
    const range = Math.max(1.2, skill.range);
    const col = new THREE.Color(colorHex || skill.color || '#d4af5a');

    this.circle.visible = false;
    this.cone.visible = false;
    this.line.visible = false;
    this.ring.visible = false;

    const paint = (m: THREE.Mesh) => {
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.copy(col);
    };

    if (skill.shape === 'circle') {
      this.circle.visible = true;
      this.circle.scale.setScalar(range);
      paint(this.circle);
    } else if (skill.shape === 'ring') {
      this.ring.visible = true;
      this.ring.scale.setScalar(range);
      paint(this.ring);
    } else if (skill.shape === 'cone') {
      this.cone.visible = true;
      const ang = ((skill.coneAngle || 50) * Math.PI) / 180;
      this.cone.geometry.dispose();
      this.cone.geometry = new THREE.CircleGeometry(1, 32, -ang / 2, ang);
      this.cone.rotation.x = -Math.PI / 2;
      this.cone.scale.setScalar(range);
      paint(this.cone);
    } else {
      // line
      this.line.visible = true;
      this.line.scale.set(1, range, 1);
      this.line.position.set(0, 0, range / 2);
      paint(this.line);
    }
  }

  hide() {
    this.visible = false;
    this.group.visible = false;
  }
}

export interface BurnZone {
  mesh: THREE.Mesh;
  life: number;
  dmgPerSec: number;
  radius: number;
  kind: 'burn' | 'ice' | 'goo' | 'nuke';
}

export function createBurnZone(
  scene: THREE.Scene,
  pos: THREE.Vector3,
  radius: number,
  life: number,
  dmgPerSec: number,
  kind: BurnZone['kind'],
): BurnZone {
  const colors = { burn: 0xff4400, ice: 0x88ddff, goo: 0x88ff44, nuke: 0xffe066 };
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 28),
    new THREE.MeshBasicMaterial({
      color: colors[kind],
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(pos.x, 0.07, pos.z);
  scene.add(mesh);
  // outer ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.85, radius, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  mesh.add(ring);
  return { mesh, life, dmgPerSec, radius, kind };
}

export interface BreakableRock {
  mesh: THREE.Object3D;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export function wrapBreakables(objs: THREE.Object3D[]): BreakableRock[] {
  return objs.map((mesh) => ({
    mesh,
    hp: (mesh.userData.hp as number) || 40,
    maxHp: (mesh.userData.hp as number) || 40,
    alive: true,
  }));
}

/** Simple speech synthesis voice for hero lines (browser TTS) */
export function speakLine(text: string, rate = 1.05, pitch = 1, volume = 0.9) {
  try {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate;
    u.pitch = pitch;
    u.volume = volume;
    // Prefer English voice
    const voices = window.speechSynthesis.getVoices();
    const en = voices.find((v) => /en(-|_|$)/i.test(v.lang));
    if (en) u.voice = en;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export type OnlineMode = 'none' | 'coop' | 'pvp5';

export interface OnlinePlayer {
  id: string;
  name: string;
  formId: string;
  ready: boolean;
  rating: number;
  isBot: boolean;
}

export function matchmakeCoop(localName: string): OnlinePlayer[] {
  const bots = ['Gwen_Plumber', 'Kevin_OS', 'Max_RV', 'Julie_Team'];
  return [
    { id: 'local', name: localName, formId: 'fire', ready: true, rating: 1000, isBot: false },
    ...bots.slice(0, 1 + Math.floor(Math.random() * 3)).map((n, i) => ({
      id: 'bot' + i,
      name: n,
      formId: ['brute', 'raptor', 'diamond', 'tech'][i % 4]!,
      ready: true,
      rating: 900 + Math.floor(Math.random() * 200),
      isBot: true,
    })),
  ];
}

export function matchmakePvp(localName: string): { teamA: OnlinePlayer[]; teamB: OnlinePlayer[] } {
  const pool = [
    'Heatwave_X', 'XLR8or', 'DiamondKing', 'GhostOP', 'UpgradeMain',
    'CannonGod', 'WayBigMain', 'ChillLord', 'EchoSpam', 'DinoTank',
  ];
  const shuffle = [...pool].sort(() => Math.random() - 0.5);
  const mk = (name: string, i: number, bot: boolean): OnlinePlayer => ({
    id: bot ? 'b' + i : 'local',
    name,
    formId: ['fire', 'brute', 'raptor', 'diamond', 'tech', 'bolt', 'ghost', 'flyer', 'beast', 'humungousaur'][i % 10]!,
    ready: true,
    rating: 1000 + Math.floor(Math.random() * 400),
    isBot: bot,
  });
  const teamA = [mk(localName, 0, false), ...shuffle.slice(0, 4).map((n, i) => mk(n, i + 1, true))];
  const teamB = shuffle.slice(4, 9).map((n, i) => mk(n, i + 5, true));
  return { teamA, teamB };
}
