import { Howl } from 'howler';

/**
 * High-quality synthesized SFX inspired by classic hero-watch cartoons.
 * All audio is original procedural synthesis — no copyrighted show audio is used.
 */

let unlocked = false;

function encodeWav(samples: Float32Array, sr = 44100): string {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, n * 2, true);
  const out = new Int16Array(buf, 44);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]!));
    out[i] = (s < 0 ? s * 0x8000 : s * 0x7fff) | 0;
  }
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return 'data:audio/wav;base64,' + btoa(binary);
}

function synth(duration: number, fn: (t: number, i: number, sr: number) => number, sr = 44100): string {
  const n = Math.floor(duration * sr);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = fn(i / sr, i, sr);
  }
  return encodeWav(samples, sr);
}

const clamp = (x: number, a = -1, b = 1) => Math.max(a, Math.min(b, x));

/** Omnitrix-style activation: rising digital chirps + green energy hum */
function makeWatchActivate(): string {
  return synth(0.85, (t) => {
    const env = Math.min(1, t * 12) * Math.min(1, (0.85 - t) * 4);
    // Dial ticks
    const tickRate = 18 + t * 40;
    const tick = Math.sin(t * tickRate * Math.PI * 2) > 0.7 ? 0.25 : 0;
    // Rising carrier (classic “watch powering up”)
    const f1 = 420 + t * 980;
    const f2 = 840 + t * 1400;
    const tone =
      Math.sin(t * f1 * Math.PI * 2) * 0.35 +
      Math.sin(t * f2 * Math.PI * 2) * 0.22 +
      Math.sin(t * (f1 * 1.5) * Math.PI * 2) * 0.12;
    // Soft noise grit
    const noise = (Math.random() * 2 - 1) * 0.04 * (1 - t);
    // Final “lock” ping
    const lock = t > 0.62 ? Math.sin((t - 0.62) * 1800 * Math.PI * 2) * Math.exp(-(t - 0.62) * 18) * 0.55 : 0;
    return clamp((tone + tick * Math.sin(t * 2000 * Math.PI * 2) + noise + lock) * env * 0.7);
  });
}

/** Transformation flash — dramatic whoosh + harmonic swell */
function makeTransform(): string {
  return synth(1.15, (t) => {
    const env = Math.min(1, t * 20) * Math.exp(-t * 1.6);
    const sweep = 90 * Math.pow(2, t * 4.2);
    const whoosh = Math.sin(t * sweep * Math.PI * 2) * 0.4;
    const saw = ((t * sweep * 0.5) % 1) * 2 - 1;
    const bass = Math.sin(t * 55 * Math.PI * 2) * Math.exp(-t * 3) * 0.5;
    const shimmer =
      Math.sin(t * 2200 * Math.PI * 2) * 0.08 * Math.sin(t * 30) +
      Math.sin(t * 3300 * Math.PI * 2) * 0.05;
    const noise = (Math.random() * 2 - 1) * 0.12 * Math.exp(-t * 4);
    const hit = t < 0.08 ? Math.sin(t * 80 * Math.PI * 2) * (1 - t / 0.08) * 0.6 : 0;
    return clamp((whoosh * 0.5 + saw * 0.2 + bass + shimmer + noise + hit) * env * 0.85);
  });
}

/** Timeout / revert beep sequence */
function makeTimeout(): string {
  return synth(0.7, (t) => {
    const beep = (start: number, freq: number) => {
      const lt = t - start;
      if (lt < 0 || lt > 0.12) return 0;
      return Math.sin(lt * freq * Math.PI * 2) * Math.exp(-lt * 20) * 0.5;
    };
    return clamp(
      beep(0.0, 880) + beep(0.14, 660) + beep(0.28, 440) + beep(0.45, 220) +
        Math.sin(t * 120 * Math.PI * 2) * Math.exp(-t * 4) * 0.2,
    );
  });
}

function makePunch(): string {
  return synth(0.16, (t) => {
    const env = Math.exp(-t * 28);
    const thump = Math.sin(t * (90 + t * 40) * Math.PI * 2) * 0.7;
    const click = Math.sin(t * 900 * Math.PI * 2) * Math.exp(-t * 60) * 0.35;
    const noise = (Math.random() * 2 - 1) * Math.exp(-t * 40) * 0.25;
    return clamp((thump + click + noise) * env);
  });
}

function makeHeavy(): string {
  return synth(0.35, (t) => {
    const env = Math.exp(-t * 10);
    const body = Math.sin(t * (60 - t * 30) * Math.PI * 2) * 0.8;
    const crack = (Math.random() * 2 - 1) * Math.exp(-t * 25) * 0.45;
    const ring = Math.sin(t * 340 * Math.PI * 2) * Math.exp(-t * 8) * 0.25;
    return clamp((body + crack + ring) * env);
  });
}

function makeWhoosh(): string {
  return synth(0.28, (t) => {
    const env = Math.sin(Math.min(1, t / 0.05) * Math.PI * 0.5) * Math.exp(-t * 6);
    const f = 400 - t * 280;
    const noise = (Math.random() * 2 - 1) * 0.7;
    const tone = Math.sin(t * f * Math.PI * 2) * 0.3;
    return clamp((noise + tone) * env * 0.55);
  });
}

function makeFireball(): string {
  return synth(0.55, (t) => {
    const env = Math.min(1, t * 25) * Math.exp(-t * 3.5);
    const roar = (Math.random() * 2 - 1) * 0.45;
    const flame = Math.sin(t * (180 + Math.random() * 40) * Math.PI * 2) * 0.25;
    const crackle = Math.random() > 0.92 ? (Math.random() * 2 - 1) * 0.5 : 0;
    const whoosh = Math.sin(t * (600 - t * 400) * Math.PI * 2) * 0.2;
    return clamp((roar + flame + crackle + whoosh) * env * 0.75);
  });
}

function makeLaser(): string {
  return synth(0.4, (t) => {
    const env = Math.min(1, t * 40) * Math.exp(-t * 5);
    const beam = Math.sin(t * 1400 * Math.PI * 2) * 0.35 + Math.sin(t * 2100 * Math.PI * 2) * 0.2;
    const mod = Math.sin(t * 40 * Math.PI * 2) * 0.5 + 0.5;
    const noise = (Math.random() * 2 - 1) * 0.08;
    return clamp((beam * mod + noise) * env * 0.7);
  });
}

function makeEmp(): string {
  return synth(0.65, (t) => {
    const env = Math.min(1, t * 15) * Math.exp(-t * 2.8);
    const buzz = Math.sin(t * 55 * Math.PI * 2) * 0.4;
    const zap = Math.sin(t * (900 + t * 2000) * Math.PI * 2) * Math.exp(-t * 6) * 0.4;
    const noise = (Math.random() * 2 - 1) * 0.2 * Math.exp(-t * 3);
    return clamp((buzz + zap + noise) * env);
  });
}

function makeClap(): string {
  return synth(0.4, (t) => {
    const env = Math.exp(-t * 12);
    const boom = Math.sin(t * (50 + t * 20) * Math.PI * 2) * 0.7;
    const slap = (Math.random() * 2 - 1) * Math.exp(-t * 30) * 0.6;
    const air = Math.sin(t * 200 * Math.PI * 2) * Math.exp(-t * 10) * 0.3;
    return clamp((boom + slap + air) * env);
  });
}

function makeSpeed(): string {
  return synth(0.35, (t) => {
    const env = Math.min(1, t * 30) * Math.exp(-t * 5);
    const doppler = 300 * Math.pow(2, t * 3);
    const tone = Math.sin(t * doppler * Math.PI * 2) * 0.35;
    const noise = (Math.random() * 2 - 1) * 0.4;
    return clamp((tone + noise) * env * 0.65);
  });
}

function makeGhost(): string {
  return synth(0.7, (t) => {
    const env = Math.min(1, t * 8) * Math.exp(-t * 2);
    const wail = Math.sin(t * (220 + Math.sin(t * 5) * 40) * Math.PI * 2) * 0.35;
    const air = (Math.random() * 2 - 1) * 0.15 * Math.sin(t * 3);
    const high = Math.sin(t * 880 * Math.PI * 2) * 0.1 * Math.sin(t * 7);
    return clamp((wail + air + high) * env * 0.7);
  });
}

function makeCrystal(): string {
  return synth(0.4, (t) => {
    const env = Math.exp(-t * 8);
    const chime =
      Math.sin(t * 1200 * Math.PI * 2) * 0.3 +
      Math.sin(t * 1800 * Math.PI * 2) * 0.2 +
      Math.sin(t * 2400 * Math.PI * 2) * 0.12;
    const hit = Math.sin(t * 180 * Math.PI * 2) * Math.exp(-t * 20) * 0.4;
    return clamp((chime * Math.exp(-t * 4) + hit) * env);
  });
}

function makeBeast(): string {
  return synth(0.45, (t) => {
    const env = Math.min(1, t * 20) * Math.exp(-t * 4);
    const growl = Math.sin(t * (90 + Math.sin(t * 20) * 20) * Math.PI * 2) * 0.5;
    const noise = (Math.random() * 2 - 1) * 0.3;
    return clamp((growl + noise) * env * 0.7);
  });
}

function makeRoll(): string {
  return synth(0.5, (t) => {
    const env = Math.min(1, t * 15) * (1 - t / 0.5);
    const rumble = Math.sin(t * 40 * Math.PI * 2) * 0.4;
    const scrape = (Math.random() * 2 - 1) * 0.35;
    const spin = Math.sin(t * 12 * Math.PI * 2) * 0.2;
    return clamp((rumble + scrape + spin) * env * 0.7);
  });
}

function makeGoo(): string {
  return synth(0.4, (t) => {
    const env = Math.min(1, t * 20) * Math.exp(-t * 5);
    const squish = Math.sin(t * (120 - t * 80) * Math.PI * 2) * 0.4;
    const bubble = Math.random() > 0.9 ? Math.sin(t * 600 * Math.PI * 2) * 0.3 : 0;
    const noise = (Math.random() * 2 - 1) * 0.2;
    return clamp((squish + bubble + noise) * env);
  });
}

function makeHurt(): string {
  return synth(0.28, (t) => {
    const env = Math.exp(-t * 12);
    const body = Math.sin(t * 70 * Math.PI * 2) * 0.5;
    const noise = (Math.random() * 2 - 1) * 0.35;
    return clamp((body + noise) * env);
  });
}

function makeKill(): string {
  return synth(0.4, (t) => {
    const env = Math.exp(-t * 6);
    const down = Math.sin(t * (400 - t * 500) * Math.PI * 2) * 0.4;
    const spark = Math.sin(t * 1600 * Math.PI * 2) * Math.exp(-t * 15) * 0.25;
    return clamp((down + spark + (Math.random() * 2 - 1) * 0.15 * Math.exp(-t * 10)) * env);
  });
}

function makeWave(): string {
  return synth(0.9, (t) => {
    const env = Math.min(1, t * 6) * Math.min(1, (0.9 - t) * 3);
    const fanfare =
      Math.sin(t * 523 * Math.PI * 2) * 0.25 +
      Math.sin(t * 659 * Math.PI * 2) * 0.2 +
      Math.sin(t * 784 * Math.PI * 2) * 0.18;
    const watch = Math.sin(t * 1100 * Math.PI * 2) * 0.1 * Math.sin(t * 8);
    return clamp((fanfare + watch) * env * 0.65);
  });
}

function makeUiClick(): string {
  return synth(0.06, (t) => {
    const env = Math.exp(-t * 50);
    return clamp(Math.sin(t * 1400 * Math.PI * 2) * env * 0.4);
  });
}

function makeDial(): string {
  return synth(0.12, (t) => {
    const env = Math.exp(-t * 30);
    const tick = Math.sin(t * 2400 * Math.PI * 2) * 0.35 + Math.sin(t * 900 * Math.PI * 2) * 0.2;
    return clamp(tick * env);
  });
}

function makeIdleBeep(): string {
  return synth(0.15, (t) => {
    const env = Math.exp(-t * 22);
    return clamp(Math.sin(t * 980 * Math.PI * 2) * env * 0.25 + Math.sin(t * 1960 * Math.PI * 2) * env * 0.1);
  });
}

const sounds: Record<string, Howl> = {};

function ensure() {
  if (Object.keys(sounds).length) return;

  const mk = (src: string, volume: number, extra?: Partial<ConstructorParameters<typeof Howl>[0]>) =>
    new Howl({ src: [src], volume, ...extra });

  // Prefer file assets if present, fall back to rich synth
  sounds.click = mk('/sfx/ui-click.wav', 0.35);
  sounds.switch = mk(makeDial(), 0.5);
  sounds.hit = mk('/sfx/impact-light.ogg', 0.5);
  sounds.heavy = mk(makeHeavy(), 0.6);
  sounds.punch = mk(makePunch(), 0.55);
  sounds.whoosh = mk(makeWhoosh(), 0.45);
  sounds.hurt = mk(makeHurt(), 0.5);
  sounds.kill = mk(makeKill(), 0.5);
  sounds.wave = mk(makeWave(), 0.45);
  sounds.pickup = mk(makeIdleBeep(), 0.35);

  // Omnitrix identity
  sounds.watch = mk(makeWatchActivate(), 0.7);
  sounds.transform = mk(makeTransform(), 0.75);
  sounds.timeout = mk(makeTimeout(), 0.65);
  sounds.dial = mk(makeDial(), 0.45);
  sounds.omniBeep = mk(makeIdleBeep(), 0.3);

  // Combat / form skills
  sounds.special = mk(makeWatchActivate(), 0.45);
  sounds.fireball = mk(makeFireball(), 0.65);
  sounds.laser = mk(makeLaser(), 0.55);
  sounds.emp = mk(makeEmp(), 0.6);
  sounds.clap = mk(makeClap(), 0.65);
  sounds.speed = mk(makeSpeed(), 0.55);
  sounds.ghost = mk(makeGhost(), 0.55);
  sounds.crystal = mk(makeCrystal(), 0.55);
  sounds.beast = mk(makeBeast(), 0.55);
  sounds.roll = mk(makeRoll(), 0.55);
  sounds.goo = mk(makeGoo(), 0.5);
  sounds.uiSoft = mk(makeUiClick(), 0.35);
}

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  ensure();
}

export function playSfx(name: string, rate = 1) {
  if (!unlocked) return;
  ensure();
  const s = sounds[name];
  if (!s) return;
  const id = s.play();
  if (rate !== 1) s.rate(rate, id);
  return id;
}

/** Form-aware skill stinger */
export function playFormSkill(formId: string, slot: 1 | 2 | 3) {
  const map: Record<string, [string, string, string]> = {
    human: ['watch', 'watch', 'transform'],
    brute: ['clap', 'heavy', 'clap'],
    raptor: ['speed', 'speed', 'speed'],
    fire: ['fireball', 'fireball', 'fireball'],
    ghost: ['ghost', 'ghost', 'ghost'],
    tech: ['laser', 'emp', 'watch'],
    flyer: ['goo', 'goo', 'whoosh'],
    diamond: ['crystal', 'crystal', 'crystal'],
    beast: ['beast', 'beast', 'beast'],
    bolt: ['roll', 'roll', 'heavy'],
  };
  const trio = map[formId] || ['special', 'special', 'special'];
  playSfx(trio[slot - 1]!, slot === 3 ? 0.92 : 1);
}

export function playTransformSfx() {
  playSfx('watch');
  window.setTimeout(() => playSfx('transform'), 180);
}
