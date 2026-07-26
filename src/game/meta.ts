import { ALL_PLAYABLE, FORM_ORDER, FORMS, type FormId } from './forms';

export const META_KEY = 'omniform.meta.v3';

export type SeriesVersion = 'classic' | 'alienforce' | 'ultimate' | 'omniverse';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface ControlLayout {
  joystickX: number; // % from left
  joystickY: number; // % from bottom
  joystickSize: number;
  basicX: number;
  basicY: number;
  s1X: number;
  s1Y: number;
  s2X: number;
  s2Y: number;
  ultX: number;
  ultY: number;
  dodgeX: number;
  dodgeY: number;
  transformX: number;
  transformY: number;
}

export interface HeroProgress {
  owned: boolean;
  level: number; // 1-20
  skill1Lv: number;
  skill2Lv: number;
  ultLv: number;
  exp: number;
}

export interface AccountProfile {
  id: string;
  name: string;
  email: string;
  provider: 'guest' | 'google' | 'apple' | 'play';
  avatar: string;
  createdAt: number;
}

export interface MetaSave {
  account: AccountProfile | null;
  crystals: number;
  coins: number;
  diamonds: number;
  highScore: number;
  bestChapter: number;
  chapterStars: Record<number, number>;
  unlockedChapters: number[];
  heroes: Partial<Record<FormId, HeroProgress>>;
  watchSkin: 'classic' | 'gold' | 'dark';
  clothesSkin: 'classic' | 'hoodie' | 'plumber';
  series: SeriesVersion;
  settings: {
    master: number;
    music: number;
    sfx: number;
    voice: number;
    graphics: GraphicsQuality;
    showRange: boolean;
    showDamage: boolean;
    cameraShake: boolean;
    autoAim: boolean;
    language: string;
  };
  controls: ControlLayout;
  purchases: string[];
  onlineRating: number;
  coopAssists: number;
  lastLogin: number;
}

/** Classic Mobile Legends–style skill cluster (right-hand arc) */
export const DEFAULT_CONTROLS: ControlLayout = {
  joystickX: 14,
  joystickY: 20,
  joystickSize: 118,
  basicX: 4,
  basicY: 5,
  s1X: 26,
  s1Y: 7,
  s2X: 20,
  s2Y: 24,
  ultX: 5,
  ultY: 30,
  dodgeX: 38,
  dodgeY: 20,
  transformX: 39,
  transformY: 36,
};

function defaultHero(id: FormId): HeroProgress {
  const free = id === 'human' || id === 'brute' || id === 'fire' || id === 'raptor';
  return {
    owned: free,
    level: free ? 1 : 0,
    skill1Lv: 1,
    skill2Lv: 1,
    ultLv: 1,
    exp: 0,
  };
}

export function defaultMeta(): MetaSave {
  const heroes: Partial<Record<FormId, HeroProgress>> = {};
  for (const id of ALL_PLAYABLE) heroes[id] = defaultHero(id);
  return {
    account: null,
    crystals: 500,
    coins: 2500,
    diamonds: 50,
    highScore: 0,
    bestChapter: 0,
    chapterStars: {},
    unlockedChapters: [0],
    heroes,
    watchSkin: 'classic',
    clothesSkin: 'classic',
    series: 'classic',
    settings: {
      master: 0.85,
      music: 0.55,
      sfx: 0.8,
      voice: 0.9,
      graphics: 'high',
      showRange: true,
      showDamage: true,
      cameraShake: true,
      autoAim: true,
      language: 'en',
    },
    controls: { ...DEFAULT_CONTROLS },
    purchases: [],
    onlineRating: 1000,
    coopAssists: 0,
    lastLogin: Date.now(),
  };
}

export function loadMeta(): MetaSave {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return defaultMeta();
    const d = JSON.parse(raw) as MetaSave;
    const base = defaultMeta();
    const merged: MetaSave = {
      ...base,
      ...d,
      settings: { ...base.settings, ...(d.settings || {}) },
      // Prefer fresh MLBB defaults if save had legacy neon layout (basicX===8)
      controls: (() => {
        const c = { ...base.controls, ...(d.controls || {}) };
        if ((d.controls as ControlLayout | undefined)?.basicX === 8 && (d.controls as ControlLayout | undefined)?.basicY === 10) {
          return { ...DEFAULT_CONTROLS };
        }
        return c;
      })(),
      heroes: { ...base.heroes, ...(d.heroes || {}) },
      unlockedChapters: d.unlockedChapters?.length ? d.unlockedChapters : [0],
      chapterStars: d.chapterStars || {},
      purchases: d.purchases || [],
    };
    for (const id of ALL_PLAYABLE) {
      if (!merged.heroes[id]) merged.heroes[id] = defaultHero(id);
    }
    return merged;
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(m: MetaSave) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

export function heroOwned(m: MetaSave, id: FormId): boolean {
  return !!m.heroes[id]?.owned;
}

export function heroLevel(m: MetaSave, id: FormId): number {
  return m.heroes[id]?.level || 1;
}

export function skillLevel(m: MetaSave, id: FormId, slot: 1 | 2 | 3): number {
  const h = m.heroes[id];
  if (!h) return 1;
  return slot === 1 ? h.skill1Lv : slot === 2 ? h.skill2Lv : h.ultLv;
}

/** Damage multiplier from hero + skill upgrades */
export function dmgScale(m: MetaSave, id: FormId, slot: 0 | 1 | 2 | 3): number {
  const lv = heroLevel(m, id);
  const base = 1 + (lv - 1) * 0.06;
  if (slot === 0) return base;
  const sl = skillLevel(m, id, slot);
  return base * (1 + (sl - 1) * 0.12);
}

export function rangeScale(m: MetaSave, id: FormId, slot: 1 | 2 | 3): number {
  return 1 + (skillLevel(m, id, slot) - 1) * 0.08;
}

export interface ShopHeroOffer {
  id: FormId;
  name: string;
  costCoins: number;
  costCrystals: number;
  tier: 'starter' | 'rare' | 'epic' | 'legend' | 'mythic';
}

export function shopHeroes(): ShopHeroOffer[] {
  const tierOf = (id: FormId): ShopHeroOffer['tier'] => {
    if (id === 'human' || id === 'brute' || id === 'fire' || id === 'raptor') return 'starter';
    if (id === 'ghost' || id === 'tech' || id === 'flyer') return 'rare';
    if (id === 'diamond' || id === 'beast' || id === 'bolt') return 'epic';
    if (id === 'waybig' || id === 'upchuck' || id === 'echo') return 'legend';
    return 'mythic';
  };
  return ALL_PLAYABLE.filter((id) => id !== 'human').map((id) => {
    const t = tierOf(id);
    const costs: Record<string, [number, number]> = {
      starter: [0, 0],
      rare: [1200, 40],
      epic: [2800, 90],
      legend: [5000, 180],
      mythic: [9000, 350],
    };
    const [coins, crystals] = costs[t]!;
    return {
      id,
      name: FORMS[id].name,
      costCoins: coins,
      costCrystals: crystals,
      tier: t,
    };
  });
}

export function upgradeHeroCost(level: number): number {
  return Math.floor(200 * Math.pow(1.35, level - 1));
}

export function upgradeSkillCost(level: number): number {
  return Math.floor(150 * Math.pow(1.4, level - 1));
}

export function chapterUnlockCost(chapterIdx: number): { coins: number; crystals: number } {
  return {
    coins: 800 + chapterIdx * 600,
    crystals: chapterIdx * 25,
  };
}

export interface IapPack {
  id: string;
  name: string;
  crystals: number;
  diamonds: number;
  coins: number;
  priceLabel: string;
  tag?: string;
}

export const IAP_PACKS: IapPack[] = [
  { id: 'starter', name: 'Rookie Omnitrix Pack', crystals: 300, diamonds: 20, coins: 1000, priceLabel: '$0.99', tag: 'BEST VALUE' },
  { id: 'hero', name: 'Hero Crystal Pack', crystals: 1200, diamonds: 80, coins: 4000, priceLabel: '$4.99' },
  { id: 'legend', name: 'Legend Bundle', crystals: 3500, diamonds: 250, coins: 12000, priceLabel: '$9.99', tag: 'POPULAR' },
  { id: 'vilgax', name: 'Warlord Vault', crystals: 9000, diamonds: 800, coins: 40000, priceLabel: '$19.99', tag: 'MEGA' },
  { id: 'vip', name: 'Omni VIP Pass', crystals: 2000, diamonds: 150, coins: 8000, priceLabel: '$7.99', tag: 'BATTLE PASS' },
];

/** Simulated store purchase (local grant — demo IAP) */
export function purchaseIap(m: MetaSave, packId: string): MetaSave {
  const pack = IAP_PACKS.find((p) => p.id === packId);
  if (!pack || m.purchases.includes(packId + '_once') && packId === 'vip') return m;
  m.crystals += pack.crystals;
  m.diamonds += pack.diamonds;
  m.coins += pack.coins;
  if (!m.purchases.includes(packId)) m.purchases.push(packId);
  if (packId === 'vip' && !m.purchases.includes('vip_once')) m.purchases.push('vip_once');
  saveMeta(m);
  return m;
}

export function buyHero(m: MetaSave, id: FormId, pay: 'coins' | 'crystals'): { ok: boolean; msg: string } {
  const offer = shopHeroes().find((h) => h.id === id);
  if (!offer) return { ok: false, msg: 'Unknown hero' };
  if (m.heroes[id]?.owned) return { ok: false, msg: 'Already owned' };
  if (pay === 'coins') {
    if (m.coins < offer.costCoins) return { ok: false, msg: 'Not enough coins' };
    m.coins -= offer.costCoins;
  } else {
    if (m.crystals < offer.costCrystals) return { ok: false, msg: 'Not enough crystals' };
    m.crystals -= offer.costCrystals;
  }
  m.heroes[id] = {
    owned: true,
    level: 1,
    skill1Lv: 1,
    skill2Lv: 1,
    ultLv: 1,
    exp: 0,
  };
  saveMeta(m);
  return { ok: true, msg: `${FORMS[id].name} unlocked!` };
}

export function upgradeHero(m: MetaSave, id: FormId): { ok: boolean; msg: string } {
  const h = m.heroes[id];
  if (!h?.owned) return { ok: false, msg: 'Hero not owned' };
  if (h.level >= 20) return { ok: false, msg: 'MAX level' };
  const cost = upgradeHeroCost(h.level);
  if (m.coins < cost) return { ok: false, msg: `Need ${cost} coins` };
  m.coins -= cost;
  h.level += 1;
  saveMeta(m);
  return { ok: true, msg: `${FORMS[id].name} → Lv.${h.level}` };
}

export function upgradeSkill(
  m: MetaSave,
  id: FormId,
  slot: 1 | 2 | 3,
): { ok: boolean; msg: string } {
  const h = m.heroes[id];
  if (!h?.owned) return { ok: false, msg: 'Hero not owned' };
  const key = slot === 1 ? 'skill1Lv' : slot === 2 ? 'skill2Lv' : 'ultLv';
  if (h[key] >= 10) return { ok: false, msg: 'Skill MAX' };
  const cost = upgradeSkillCost(h[key]);
  const payCrystals = slot === 3;
  if (payCrystals) {
    if (m.crystals < Math.ceil(cost / 8)) return { ok: false, msg: 'Need crystals' };
    m.crystals -= Math.ceil(cost / 8);
  } else {
    if (m.coins < cost) return { ok: false, msg: `Need ${cost} coins` };
    m.coins -= cost;
  }
  h[key] += 1;
  saveMeta(m);
  return { ok: true, msg: `Skill ${slot} → Lv.${h[key]}` };
}

export function loginGuest(m: MetaSave): MetaSave {
  m.account = {
    id: 'guest_' + Math.random().toString(36).slice(2, 9),
    name: 'Plumber_' + Math.floor(Math.random() * 9000 + 1000),
    email: '',
    provider: 'guest',
    avatar: '/sprites/form-human.png',
    createdAt: Date.now(),
  };
  m.lastLogin = Date.now();
  saveMeta(m);
  return m;
}

/** Simulated Google / Apple / Play login (local profile — no real OAuth server in static build) */
export function loginProvider(
  m: MetaSave,
  provider: 'google' | 'apple' | 'play',
  name?: string,
): MetaSave {
  const labels = { google: 'Gamer', apple: 'iHero', play: 'Android' };
  const id = provider + '_' + Math.random().toString(36).slice(2, 10);
  m.account = {
    id,
    name: name || `${labels[provider]}${Math.floor(Math.random() * 900 + 100)}`,
    email:
      provider === 'google'
        ? `${id.slice(0, 8)}@gmail.com`
        : provider === 'apple'
          ? `${id.slice(0, 8)}@icloud.com`
          : `${id.slice(0, 8)}@play.google.com`,
    provider,
    avatar: '/sprites/form-human.png',
    createdAt: Date.now(),
  };
  // Cloud-sync simulation bonus
  m.crystals += 50;
  m.coins += 200;
  m.lastLogin = Date.now();
  saveMeta(m);
  return m;
}

export function ownedFormList(m: MetaSave): FormId[] {
  return ALL_PLAYABLE.filter((id) => m.heroes[id]?.owned);
}

export function seriesLabel(s: SeriesVersion): string {
  return (
    {
      classic: 'Classic Series',
      alienforce: 'Alien Force',
      ultimate: 'Ultimate Alien',
      omniverse: 'Omniverse',
    } as const
  )[s];
}

export { FORM_ORDER, FORMS, ALL_PLAYABLE };
