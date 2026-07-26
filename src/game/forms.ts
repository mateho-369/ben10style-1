export type FormId =
  | 'human'
  | 'brute'
  | 'raptor'
  | 'fire'
  | 'ghost'
  | 'tech'
  | 'flyer'
  | 'diamond'
  | 'beast'
  | 'bolt'
  | 'waybig'
  | 'upchuck'
  | 'echo'
  | 'humungousaur'
  | 'bigchill'
  | 'herox';

export type MapId =
  | 'woods'
  | 'quarry'
  | 'scrapyard'
  | 'rushmore'
  | 'orbit'
  | 'bellwood'
  | 'castle'
  | 'nullvoid'
  | 'galvan'
  | 'flagship'
  | 'arena';

export interface SkillDef {
  id: string;
  name: string;
  short: string;
  desc: string;
  cd: number;
  energyCost: number;
  color: string;
  /** Attack range preview meters */
  range: number;
  /** Shape for range indicator */
  shape: 'circle' | 'cone' | 'line' | 'ring';
  coneAngle?: number;
}

export interface AlienForm {
  id: FormId;
  name: string;
  species: string;
  role: string;
  color: number;
  emissive: number;
  icon: string;
  speed: number;
  lightDmg: number;
  heavyDmg: number;
  range: number;
  energyDrain: number;
  dodgeCd: number;
  scale: number;
  height: number;
  radius: number;
  unlockChapter: number;
  description: string;
  lore: string;
  skill1: SkillDef;
  skill2: SkillDef;
  ult: SkillDef;
  passive: string;
  voiceLine: string;
  basicShape: 'circle' | 'cone' | 'line';
  basicRange: number;
}

function sk(
  id: string, name: string, short: string, desc: string, cd: number, energyCost: number, color: string,
  range: number, shape: SkillDef['shape'] = 'circle', coneAngle = 50,
): SkillDef {
  return { id, name, short, desc, cd, energyCost, color, range, shape, coneAngle };
}

export const FORMS: Record<FormId, AlienForm> = {
  human: {
    id: 'human', name: 'Ben', species: 'Human', role: 'Hero',
    color: 0x2d8f3c, emissive: 0x0a3a14, icon: '/sprites/form-human.png',
    speed: 9.2, lightDmg: 10, heavyDmg: 16, range: 1.8, energyDrain: 0, dodgeCd: 0.65,
    scale: 1, height: 1.65, radius: 0.38, unlockChapter: 0,
    description: 'Ben Tennyson — Omnitrix bearer. Recharges alien energy.',
    lore: 'A kid who found a mysterious alien watch on a summer road trip with Grandpa Max and cousin Gwen.',
    skill1: sk('scan', 'Omni Scan', 'SCAN', 'Mark foes and restore energy.', 6, 0, '#7CFF6B', 4, 'circle'),
    skill2: sk('watchpulse', 'Watch Pulse', 'PULSE', 'Omnitrix shockwave.', 8, 0, '#00e5ff', 5.5, 'circle'),
    ult: sk('heroism', 'Hero Time', 'ULT', 'Full energy + speed buff.', 18, 0, '#ffe066', 4, 'ring'),
    passive: 'Alien Energy recharges only in human form.',
    voiceLine: "It's hero time!",
    basicShape: 'cone', basicRange: 2.2,
  },
  brute: {
    id: 'brute', name: 'Four Arms', species: 'Tetramand', role: 'Fighter',
    color: 0xc0392b, emissive: 0x5a1008, icon: '/sprites/form-brute.png',
    speed: 5.8, lightDmg: 24, heavyDmg: 42, range: 2.6, energyDrain: 6.5, dodgeCd: 1.0,
    scale: 1.4, height: 2.35, radius: 0.7, unlockChapter: 0,
    description: 'Four-armed powerhouse. Claps shockwaves.',
    lore: 'Red-skinned tetramand warrior with super strength and a double-clap sonic boom.',
    skill1: sk('clap', 'Sonic Clap', 'CLAP', 'Shockwave stun cone.', 5, 8, '#ff6655', 6.5, 'cone', 70),
    skill2: sk('grab', 'Titan Throw', 'GRAB', 'Grapple and hurl nearest foe.', 7, 10, '#ff9944', 4.5, 'circle'),
    ult: sk('quake', 'Seismic Slam', 'ULT', 'Leap smash ground AoE.', 14, 18, '#ff2244', 7.5, 'circle'),
    passive: 'Takes 35% less damage.',
    voiceLine: 'Four Arms smash!',
    basicShape: 'cone', basicRange: 2.8,
  },
  raptor: {
    id: 'raptor', name: 'XLR8', species: 'Kineceleran', role: 'Assassin',
    color: 0x2c6fbb, emissive: 0x0a2858, icon: '/sprites/form-raptor.png',
    speed: 14.5, lightDmg: 13, heavyDmg: 22, range: 2.0, energyDrain: 8.5, dodgeCd: 0.4,
    scale: 0.95, height: 1.55, radius: 0.36, unlockChapter: 1,
    description: 'Living blue blur. Dash and whirlwind.',
    lore: 'Kineceleran speedster with sphere feet and black aero-helm.',
    skill1: sk('dash', 'Sonic Rush', 'DASH', 'Dash through enemies.', 3.5, 6, '#44aaff', 8, 'line'),
    skill2: sk('whirl', 'Tornado Spin', 'SPIN', 'Pull and shred nearby.', 6, 10, '#88ccff', 5.5, 'circle'),
    ult: sk('overdrive', 'Overdrive', 'ULT', 'Max speed trail damage.', 16, 15, '#00ccff', 3, 'ring'),
    passive: 'Faster attacks and better dodge.',
    voiceLine: 'Gotta go fast!',
    basicShape: 'cone', basicRange: 2.4,
  },
  fire: {
    id: 'fire', name: 'Heatblast', species: 'Pyronite', role: 'Mage',
    color: 0xe67e22, emissive: 0xaa3300, icon: '/sprites/form-fire.png',
    speed: 7.2, lightDmg: 12, heavyDmg: 20, range: 9, energyDrain: 7.5, dodgeCd: 0.85,
    scale: 1.12, height: 1.95, radius: 0.46, unlockChapter: 1,
    description: 'Living magma. Fireballs, flame push, nova.',
    lore: 'Pyronite from Pyros — first form Ben ever used.',
    skill1: sk('fireball', 'Fireball', 'BALL', 'Homing burning meteors.', 3, 5, '#ff6622', 12, 'line'),
    skill2: sk('firepush', 'Flame Push', 'PUSH', 'Cone of fire knockback.', 5.5, 10, '#ff4400', 9, 'cone', 75),
    ult: sk('supernova', 'Supernova', 'ULT', 'Ring of fire burn zones.', 15, 20, '#ffaa00', 8.5, 'circle'),
    passive: 'Basics shoot fire. Burns linger.',
    voiceLine: 'Feel the heat!',
    basicShape: 'line', basicRange: 10,
  },
  ghost: {
    id: 'ghost', name: 'Ghostfreak', species: 'Ectonurite', role: 'Support',
    color: 0xc8d6e0, emissive: 0x4a3060, icon: '/sprites/form-ghost.png',
    speed: 8.2, lightDmg: 9, heavyDmg: 14, range: 2.0, energyDrain: 9, dodgeCd: 0.55,
    scale: 1.05, height: 1.9, radius: 0.4, unlockChapter: 2,
    description: 'Intangible horror. Possess and scare.',
    lore: 'Ectonurite sealed in second skin — can phase and possess.',
    skill1: sk('phase', 'Intangible', 'PHASE', 'Untouchable briefly.', 7, 8, '#aaccff', 2, 'circle'),
    skill2: sk('scare', 'Terror Howl', 'SCARE', 'Fear nearby enemies.', 8, 10, '#8866cc', 7.5, 'circle'),
    ult: sk('possess', 'Possess', 'ULT', 'Heavy damage + long stun.', 16, 16, '#cc66ff', 12, 'circle'),
    passive: 'Damage reduction while phased.',
    voiceLine: 'Boo... got you.',
    basicShape: 'circle', basicRange: 2.4,
  },
  tech: {
    id: 'tech', name: 'Upgrade', species: 'Galvanic Mechamorph', role: 'Support',
    color: 0x1a1a1a, emissive: 0x1a8a3a, icon: '/sprites/form-tech.png',
    speed: 7.8, lightDmg: 12, heavyDmg: 18, range: 6, energyDrain: 7.5, dodgeCd: 0.8,
    scale: 1.08, height: 1.8, radius: 0.44, unlockChapter: 2,
    description: 'Living nanotech. EMP, laser, overclock.',
    lore: 'Galvanic Mechamorph liquid metal — merges with machines.',
    skill1: sk('laser', 'Optic Beam', 'BEAM', 'Green plasma laser.', 4, 6, '#33ff66', 16, 'line'),
    skill2: sk('emp', 'EMP Surge', 'EMP', 'Stun bots, break shields.', 8, 12, '#00ff99', 10, 'circle'),
    ult: sk('overclock', 'Overclock', 'ULT', 'Haste and damage buff.', 18, 14, '#7CFF6B', 4, 'ring'),
    passive: 'Bonus vs shields.',
    voiceLine: 'System upgraded!',
    basicShape: 'line', basicRange: 8,
  },
  flyer: {
    id: 'flyer', name: 'Stinkfly', species: 'Lepidopterran', role: 'Marksman',
    color: 0x27ae60, emissive: 0x0a4a20, icon: '/sprites/form-flyer.png',
    speed: 10.5, lightDmg: 12, heavyDmg: 18, range: 7, energyDrain: 8, dodgeCd: 0.6,
    scale: 1.05, height: 1.5, radius: 0.42, unlockChapter: 3,
    description: 'Winged insectoid. Goo spit and dive.',
    lore: 'Lepidopterran with toxic slime and agile flight.',
    skill1: sk('goo', 'Goo Spit', 'GOO', 'Slowing slime shot.', 3.5, 5, '#88ff44', 11, 'line'),
    skill2: sk('hover', 'Sky Hover', 'FLY', 'Rise and rain goo.', 7, 10, '#aaff66', 12, 'circle'),
    ult: sk('dive', 'Toxic Dive', 'ULT', 'Dive-bomb poison splash.', 14, 15, '#ccff00', 6.5, 'circle'),
    passive: 'Can hover after skills.',
    voiceLine: 'Buzz off!',
    basicShape: 'line', basicRange: 8,
  },
  diamond: {
    id: 'diamond', name: 'Diamondhead', species: 'Petrosapien', role: 'Tank',
    color: 0x5dade2, emissive: 0x1a4a6a, icon: '/sprites/form-diamond.png',
    speed: 6.5, lightDmg: 18, heavyDmg: 30, range: 2.4, energyDrain: 7, dodgeCd: 0.9,
    scale: 1.2, height: 2.05, radius: 0.55, unlockChapter: 3,
    description: 'Living crystal. Shards and prism storms.',
    lore: 'Petrosapien body of living diamond — nearly indestructible.',
    skill1: sk('shards', 'Crystal Volley', 'SHARD', 'Fan of crystal shards.', 4, 7, '#66ccff', 14, 'cone', 55),
    skill2: sk('wall', 'Crystal Wall', 'WALL', 'Raise damaging crystals.', 9, 12, '#99ddff', 8, 'cone', 60),
    ult: sk('prism', 'Prism Storm', 'ULT', 'Spikes in all directions.', 15, 18, '#00aaff', 8, 'circle'),
    passive: '25% damage reduction.',
    voiceLine: 'Crystal clear!',
    basicShape: 'cone', basicRange: 2.6,
  },
  beast: {
    id: 'beast', name: 'Wildmutt', species: 'Vulpimancer', role: 'Fighter',
    color: 0xe67e22, emissive: 0x6a3010, icon: '/sprites/form-beast.png',
    speed: 11, lightDmg: 16, heavyDmg: 28, range: 2.2, energyDrain: 8, dodgeCd: 0.5,
    scale: 1.15, height: 1.4, radius: 0.55, unlockChapter: 4,
    description: 'Blind hunter. Track, pounce, howl.',
    lore: 'Vulpimancer predator with scent gills instead of eyes.',
    skill1: sk('pounce', 'Predator Pounce', 'JUMP', 'Leap to target and maul.', 4.5, 6, '#ff8833', 14, 'circle'),
    skill2: sk('howl', 'Savage Howl', 'HOWL', 'Fear + speed buff.', 8, 10, '#ffaa55', 7, 'circle'),
    ult: sk('frenzy', 'Feral Frenzy', 'ULT', 'Rapid multi-swipes.', 14, 16, '#ff5500', 4.2, 'circle'),
    passive: 'Prioritizes wounded targets.',
    voiceLine: 'Grrraaah!',
    basicShape: 'cone', basicRange: 2.5,
  },
  bolt: {
    id: 'bolt', name: 'Cannonbolt', species: 'Arburian Pelarota', role: 'Fighter',
    color: 0xf4d03f, emissive: 0x6a5a10, icon: '/sprites/form-bolt.png',
    speed: 6.8, lightDmg: 17, heavyDmg: 32, range: 2.2, energyDrain: 7, dodgeCd: 0.75,
    scale: 1.25, height: 1.7, radius: 0.65, unlockChapter: 4,
    description: 'Armored sphere. Roll and ricochet.',
    lore: 'Arburian Pelarota yellow plates curl into a bowling ball of doom.',
    skill1: sk('roll', 'Sphere Roll', 'ROLL', 'Ball charge with i-frames.', 5, 8, '#ffdd44', 10, 'line'),
    skill2: sk('bounce', 'Ricochet', 'BOUNCE', 'Bounce between enemies.', 7, 11, '#ffe888', 12, 'circle'),
    ult: sk('meteor', 'Meteor Ball', 'ULT', 'Sky drop sphere slam.', 15, 18, '#ffcc00', 7, 'circle'),
    passive: 'Reduced damage while rolling.',
    voiceLine: 'Cannonbolt, coming through!',
    basicShape: 'cone', basicRange: 2.5,
  },
  waybig: {
    id: 'waybig', name: 'Way Big', species: "To'kustar", role: 'Titan',
    color: 0xd5d8dc, emissive: 0x5dade2, icon: '/sprites/form-bolt.png',
    speed: 5.2, lightDmg: 32, heavyDmg: 58, range: 3.8, energyDrain: 11, dodgeCd: 1.2,
    scale: 1.9, height: 3.5, radius: 1.05, unlockChapter: 7,
    description: 'Cosmic giant. Cosmic rays and titan stomps.',
    lore: "To'kustar born in cosmic storms — planet-scale power.",
    skill1: sk('ray', 'Cosmic Ray', 'RAY', 'Long-range cosmic beam.', 5, 12, '#66ccff', 18, 'line'),
    skill2: sk('stomp', 'Titan Stomp', 'STOMP', 'Quake shockwave.', 8, 16, '#ddeeff', 9, 'circle'),
    ult: sk('cosmic', 'Cosmic Destruction', 'ULT', 'Massive beam sweep.', 18, 28, '#ffffff', 20, 'line'),
    passive: 'Huge knockback resistance.',
    voiceLine: 'WAY BIG!',
    basicShape: 'cone', basicRange: 3.8,
  },
  upchuck: {
    id: 'upchuck', name: 'Upchuck', species: 'Gourmand', role: 'Specialist',
    color: 0x58d68d, emissive: 0x1a5a30, icon: '/sprites/form-flyer.png',
    speed: 7.5, lightDmg: 14, heavyDmg: 24, range: 2.4, energyDrain: 8, dodgeCd: 0.7,
    scale: 0.9, height: 1.2, radius: 0.45, unlockChapter: 2,
    description: 'Eats matter, spits explosive loogies.',
    lore: 'Gourmand digestion turns junk into plasma spitballs.',
    skill1: sk('spit', 'Plasma Spit', 'SPIT', 'Explosive loogie.', 3.5, 6, '#88ff66', 11, 'line'),
    skill2: sk('gulp', 'Gulp Slam', 'GULP', 'Swallow hit then blast.', 7, 12, '#44cc66', 4, 'circle'),
    ult: sk('barrage', 'Spit Barrage', 'ULT', 'Rain of explosive spit.', 15, 18, '#aaff44', 10, 'circle'),
    passive: 'Skills leave sticky slow zones.',
    voiceLine: 'Tastes like victory!',
    basicShape: 'cone', basicRange: 2.4,
  },
  echo: {
    id: 'echo', name: 'Echo Echo', species: 'Sonorosian', role: 'Marksman',
    color: 0xf4f6f7, emissive: 0x5dade2, icon: '/sprites/form-tech.png',
    speed: 8.5, lightDmg: 13, heavyDmg: 20, range: 7, energyDrain: 8, dodgeCd: 0.55,
    scale: 0.85, height: 1.1, radius: 0.35, unlockChapter: 5,
    description: 'Sonic clones and scream walls.',
    lore: 'Sonorosian sound-wave body that duplicates.',
    skill1: sk('scream', 'Sonic Scream', 'SONIC', 'Cone scream damage.', 4, 7, '#aaddff', 9, 'cone', 65),
    skill2: sk('clone', 'Echo Clone', 'CLONE', 'Clone burst nearby.', 8, 12, '#ffffff', 5, 'circle'),
    ult: sk('wall', 'Sound Wall', 'ULT', 'Omni sonic shockwave.', 16, 18, '#66aaff', 8, 'circle'),
    passive: 'Basics pierce lightly.',
    voiceLine: 'Echo... Echo... Echo!',
    basicShape: 'cone', basicRange: 3.5,
  },
  humungousaur: {
    id: 'humungousaur', name: 'Humungousaur', species: 'Vaxasaurian', role: 'Tank',
    color: 0x1e8449, emissive: 0x0a3a20, icon: '/sprites/form-brute.png',
    speed: 5.8, lightDmg: 26, heavyDmg: 48, range: 2.9, energyDrain: 9, dodgeCd: 1.0,
    scale: 1.55, height: 2.6, radius: 0.8, unlockChapter: 8,
    description: 'Dinosaur powerhouse. Size-shift smash.',
    lore: 'Vaxasaurian tank from Terradino.',
    skill1: sk('smash', 'Dino Smash', 'SMASH', 'Heavy frontal smash.', 4.5, 8, '#33aa55', 5, 'cone', 60),
    skill2: sk('grow', 'Size Up', 'GROW', 'Grow — more dmg & range.', 10, 14, '#88ffaa', 3, 'ring'),
    ult: sk('rampage', 'Jurassic Rampage', 'ULT', 'Charge slam path.', 16, 20, '#226633', 12, 'line'),
    passive: 'High damage reduction.',
    voiceLine: 'Humungousaur smash!',
    basicShape: 'cone', basicRange: 3.0,
  },
  bigchill: {
    id: 'bigchill', name: 'Big Chill', species: 'Necrofriggian', role: 'Mage',
    color: 0x5dade2, emissive: 0x1a3a6a, icon: '/sprites/form-ghost.png',
    speed: 9.5, lightDmg: 14, heavyDmg: 22, range: 7.5, energyDrain: 8.5, dodgeCd: 0.6,
    scale: 1.1, height: 1.9, radius: 0.48, unlockChapter: 6,
    description: 'Ice breath, phase, freeze traps.',
    lore: 'Necrofriggian moth of ice and ghost-phase flight.',
    skill1: sk('ice', 'Ice Breath', 'ICE', 'Freeze cone.', 4, 8, '#88ddff', 9, 'cone', 70),
    skill2: sk('phaseice', 'Frost Phase', 'PHASE', 'Intangible + chill aura.', 8, 12, '#cceeff', 4, 'circle'),
    ult: sk('blizzard', 'Absolute Zero', 'ULT', 'Arena freeze burst.', 16, 20, '#aeefff', 9, 'circle'),
    passive: 'Basics slow enemies.',
    voiceLine: 'Chill out...',
    basicShape: 'line', basicRange: 8,
  },
  herox: {
    id: 'herox', name: 'Atomix', species: 'Unknown', role: 'Mythic',
    color: 0xf7dc6f, emissive: 0xffaa00, icon: '/sprites/form-fire.png',
    speed: 8.0, lightDmg: 28, heavyDmg: 50, range: 6.5, energyDrain: 12, dodgeCd: 0.7,
    scale: 1.25, height: 2.1, radius: 0.55, unlockChapter: 9,
    description: 'Nuclear hero. Fusion cores and atom blasts.',
    lore: "One of the Omnitrix's highest-tier energy forms.",
    skill1: sk('atom', 'Atom Blast', 'ATOM', 'Nuclear bolt.', 3.5, 10, '#ffe066', 14, 'line'),
    skill2: sk('core', 'Fusion Core', 'CORE', 'Plant exploding core.', 8, 16, '#ffcc00', 10, 'circle'),
    ult: sk('meltdown', 'Meltdown', 'ULT', 'Nuclear meltdown AoE.', 20, 30, '#ffffff', 10, 'circle'),
    passive: 'Skills leave burn zones.',
    voiceLine: 'Haha! Atomix!',
    basicShape: 'line', basicRange: 9,
  },
};

export const FORM_ORDER: FormId[] = [
  'brute', 'raptor', 'fire', 'ghost', 'tech', 'flyer', 'diamond', 'beast', 'bolt',
  'upchuck', 'echo', 'bigchill', 'humungousaur', 'waybig', 'herox',
];

export const ALL_PLAYABLE: FormId[] = ['human', ...FORM_ORDER];

export interface ChapterDef {
  id: number;
  title: string;
  subtitle: string;
  story: string[];
  waves: number;
  unlockForm?: FormId;
  bossName?: string;
  arenaTint: number;
  mapId: MapId;
  buyCostCoins?: number;
  buyCostCrystals?: number;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1, title: 'Chapter 1 — It Came from the Sky', subtitle: 'Bellwood Woods · Night of the crash',
    story: [
      "Summer vacation. Grandpa Max's rusty RV rolls into the woods outside Bellwood.",
      'A shooting star tears the sky — not a star. A pod. Inside: a strange green watch.',
      "It latches onto Ben's wrist. The Omnitrix is online. And something dark is hunting it...",
      "Vilgax's probe drones drop from orbit. First transformation — survive the night!",
    ],
    waves: 4, unlockForm: 'brute', bossName: 'Probe Alpha', arenaTint: 0x0a1a12, mapId: 'woods',
  },
  {
    id: 2, title: 'Chapter 2 — Heat of the Moment', subtitle: 'Abandoned quarry · Dawn',
    story: [
      'Gwen teases Ben about the "toy watch" — until drones open fire on the RV.',
      'The Omnitrix unlocks a living blaze: Heatblast, and the blue blur XLR8.',
      'Max recognizes the tech. "That\'s Plumber business, kids. Stay sharp."',
      "Clear the quarry. Don't let the drones report back to Vilgax.",
    ],
    waves: 5, unlockForm: 'fire', bossName: 'Magma Drone', arenaTint: 0x1a1208, mapId: 'quarry',
  },
  {
    id: 3, title: 'Chapter 3 — Ghost in the Machine', subtitle: 'Rusty scrapyard · Storm night',
    story: [
      'A haunted scrapyard. Circuits whisper. Something cold slips into the Omnitrix.',
      'Ghostfreak and Upgrade answer the call — phase and hack your way out.',
      'Shielded elites guard a signal beacon. Only tech-form EMP can crack them.',
      "Shut down the beacon before Vilgax locks onto Earth's coordinates.",
    ],
    waves: 5, unlockForm: 'ghost', bossName: 'Null Guardian', arenaTint: 0x0a0a18, mapId: 'scrapyard',
  },
  {
    id: 4, title: 'Chapter 4 — Wings & Crystal', subtitle: 'Mt. Rushmore secret base · Infiltration',
    story: [
      'Grandpa Max reveals a secret: he was a Plumber — galactic peacekeeper.',
      'Under Rushmore, Stinkfly and Diamondhead join the playlist.',
      'Forever Knight mechs and Vilgax hybrids clash in the hangar.',
      'Hold the line. The Omnitrix must not fall.',
    ],
    waves: 6, unlockForm: 'diamond', bossName: 'Knight-Commander', arenaTint: 0x101820, mapId: 'rushmore',
  },
  {
    id: 5, title: 'Chapter 5 — Vilgax Rising', subtitle: 'Orbit dry-dock · Final stand',
    story: [
      'Vilgax descends — warlord of the galaxy, hungry for the Omnitrix.',
      "Wildmutt's senses and Cannonbolt's armor unlock for the endgame.",
      'Switch forms. Counter every phase. This is what heroes are made of.',
      'Ben Tennyson. Hero time.',
    ],
    waves: 7, unlockForm: 'bolt', bossName: 'VILGAX', arenaTint: 0x1a0510, mapId: 'orbit',
  },
  {
    id: 6, title: 'Chapter 6 — Bellwood Under Siege', subtitle: 'Downtown Bellwood · Day',
    story: [
      "Vilgax's drones pour into downtown Bellwood. Civilians run. Sirens wail.",
      'Ben races across rooftops as Four Arms and XLR8 clear the streets.',
      'Gwen and Grandpa Max coordinate Plumber evac points.',
      'Hold Main Street. Do not let the city fall.',
    ],
    waves: 6, unlockForm: 'echo', bossName: 'Streetbreaker Mech', arenaTint: 0x152030, mapId: 'bellwood',
    buyCostCoins: 1500, buyCostCrystals: 30,
  },
  {
    id: 7, title: 'Chapter 7 — Forever Knights', subtitle: 'Castle stronghold · Midnight',
    story: [
      'The Forever Knights have stolen an Omnitrix fragment.',
      'Infiltrate the gothic fortress. Diamondhead and Big Chill are ideal counters.',
      'Knight commanders wear energy shields — Upgrade EMP recommended.',
      'Recover the fragment before they reverse-engineer it.',
    ],
    waves: 6, unlockForm: 'bigchill', bossName: 'Sir Driscoll', arenaTint: 0x120a18, mapId: 'castle',
    buyCostCoins: 2200, buyCostCrystals: 50,
  },
  {
    id: 8, title: 'Chapter 8 — Null Void Breach', subtitle: 'Null Void pocket · Timeless',
    story: [
      'A tear opens into the Null Void — prison dimension of the universe.',
      'Ghostfreak feels at home. Way Big may be needed if titans stir.',
      'Reality glitches. Gravity shifts. Stay mobile.',
      'Seal the breach from the inside.',
    ],
    waves: 7, unlockForm: 'waybig', bossName: 'Null Guardian Prime', arenaTint: 0x1a0530, mapId: 'nullvoid',
    buyCostCoins: 3200, buyCostCrystals: 80,
  },
  {
    id: 9, title: 'Chapter 9 — Galvan Prime', subtitle: "Azmuth's world · Orbit labs",
    story: [
      'Azmuth summons Ben to Galvan Prime. The Omnitrix needs a recalibration.',
      'High-tech spires and hover platforms. Upgrade thrives here.',
      "Albedo's clones attack the lab mid-upgrade.",
      'Protect Azmuth. Finish the recalibration.',
    ],
    waves: 7, unlockForm: 'humungousaur', bossName: 'Albedo Clone', arenaTint: 0x0a2030, mapId: 'galvan',
    buyCostCoins: 4500, buyCostCrystals: 120,
  },
  {
    id: 10, title: 'Chapter 10 — Final War: Vilgaxia', subtitle: "Vilgax's flagship · Deep space",
    story: [
      "The warlord's worldship blots out the stars.",
      'Every alien. Every skill. One last Hero Time.',
      'Atomix-class power unlocks under extreme Omnitrix stress.',
      'Defeat Vilgax. Save the universe.',
    ],
    waves: 8, unlockForm: 'herox', bossName: 'VILGAX SUPREME', arenaTint: 0x100018, mapId: 'flagship',
    buyCostCoins: 6000, buyCostCrystals: 180,
  },
];

export const SAVE_KEY = 'omniform.save.v2';

export interface SaveData {
  highScore: number;
  bestWave: number;
  bestChapter: number;
  unlocked: FormId[];
  currency: number;
  watchSkin: 'classic' | 'gold' | 'dark';
  clothesSkin: 'classic' | 'hoodie' | 'plumber';
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const d = JSON.parse(raw) as SaveData;
      if (!d.unlocked) d.unlocked = ['human', 'brute'];
      if (!d.unlocked.includes('human')) d.unlocked.unshift('human');
      if (!d.unlocked.includes('brute')) d.unlocked.push('brute');
      if (!d.watchSkin) d.watchSkin = 'classic';
      if (!d.clothesSkin) d.clothesSkin = 'classic';
      if (d.bestChapter == null) d.bestChapter = 0;
      return d;
    }
  } catch { /* ignore */ }
  return {
    highScore: 0, bestWave: 0, bestChapter: 0,
    unlocked: ['human', 'brute', 'fire', 'raptor'],
    currency: 0, watchSkin: 'classic', clothesSkin: 'classic',
  };
}

export function writeSave(data: SaveData) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

export function formsForChapter(chapter: number): FormId[] {
  const list: FormId[] = ['human', 'brute', 'raptor', 'fire'];
  if (chapter >= 1) list.push('ghost', 'tech', 'upchuck');
  if (chapter >= 2) list.push('flyer', 'diamond');
  if (chapter >= 3) list.push('beast', 'bolt');
  if (chapter >= 5) list.push('echo');
  if (chapter >= 6) list.push('bigchill');
  if (chapter >= 7) list.push('waybig');
  if (chapter >= 8) list.push('humungousaur');
  if (chapter >= 9) list.push('herox');
  return list;
}
