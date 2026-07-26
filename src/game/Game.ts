import * as THREE from 'three';
import { Body, Box, Sphere, Vec3, World, ContactMaterial, Material } from 'cannon-es';
import { Tween, Easing, Group as TweenGroup } from '@tweenjs/tween.js';
import nipplejs from 'nipplejs';
import {
  BloomEffect, EffectComposer, EffectPass, RenderPass,
  HueSaturationEffect, BrightnessContrastEffect,
} from 'postprocessing';
import {
  FORMS, FORM_ORDER, CHAPTERS, formsForChapter,
  type FormId, type AlienForm, type ChapterDef, type MapId,
} from './forms';
import { buildHeroMesh, buildEnemyMesh, type HeroRig, type EnemyKind } from './meshes';
import { buildMap, type ArenaBuilt } from './maps';
import { playSfx, unlockAudio } from './audio';
import {
  loadMeta, saveMeta, buyHero, upgradeHero, upgradeSkill, purchaseIap,
  loginGuest, loginProvider, ownedFormList, dmgScale, skillLevel, heroLevel,
  shopHeroes, IAP_PACKS, upgradeHeroCost, upgradeSkillCost, seriesLabel,
  DEFAULT_CONTROLS, type MetaSave, type SeriesVersion, type GraphicsQuality,
} from './meta';
import {
  RangeIndicator, createBurnZone, wrapBreakables, speakLine,
  matchmakeCoop, matchmakePvp,
  type BurnZone, type BreakableRock, type OnlinePlayer,
} from './systems';

type GameState =
  | 'title' | 'login' | 'hub' | 'chapters' | 'story' | 'playing' | 'wheel'
  | 'gameover' | 'victory' | 'shop' | 'heroes' | 'settings' | 'controls'
  | 'skins' | 'online' | 'pvp' | 'iap';

interface Enemy {
  id: number; kind: EnemyKind; mesh: THREE.Group; body: Body;
  hp: number; maxHp: number; speed: number; baseSpeed: number; dmg: number;
  atkCd: number; atkTimer: number; stunned: number; fear: number; freeze: number;
  shield: number; alive: boolean; hitFlash: number; name: string;
}

interface Projectile {
  mesh: THREE.Mesh; vel: THREE.Vector3; life: number; dmg: number;
  fromPlayer: boolean; aoe?: number; slow?: number; trail?: boolean;
  home?: boolean; radius: number; pierce?: number; burn?: BurnZone['kind'];
}

interface Particle {
  mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number;
}

interface BeamFx { mesh: THREE.Mesh; life: number; }

export class OmniformGame {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private bloom!: BloomEffect;
  private world: World;
  private tweens = new TweenGroup();
  private state: GameState = 'title';
  private meta: MetaSave = loadMeta();

  private heroRig: HeroRig | null = null;
  private heroBody!: Body;
  private form: AlienForm = FORMS.human;
  private formId: FormId = 'human';

  private hp = 100; private maxHp = 100;
  private energy = 100; private maxEnergy = 100;
  private score = 0; private wave = 0; private combo = 0; private comboTimer = 0;
  private currency = 0; private chapterIdx = 0; private chapter!: ChapterDef;
  private storyLine = 0; private maxWaves = 4;

  private moveX = 0; private moveZ = 0;
  private keys = new Set<string>();
  private joystick: ReturnType<typeof nipplejs.create> | null = null;
  private joyZone!: HTMLElement;

  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private beams: BeamFx[] = [];
  private burns: BurnZone[] = [];
  private rocks: BreakableRock[] = [];
  private nextEnemyId = 1;
  private waveSpawnLeft = 0; private waveSpawnTimer = 0; private waveClearDelay = 0;

  private atkTimer = 0; private s1Timer = 0; private s2Timer = 0; private ultTimer = 0;
  private dodgeTimer = 0; private iFrames = 0; private phasing = 0; private hitstop = 0;
  private attackBuffer = 0; private comboStep = 0; private comboWindow = 0;
  private facing = new THREE.Vector3(0, 0, 1);
  private transformFx = 0; private camShake = 0; private hoverY = 0;
  private buffSpeed = 0; private buffDmg = 0; private overdrive = 0; private rolling = 0;
  private dmgMult = 1; private growBuff = 0;

  private holdingSkill: 0 | 1 | 2 | 3 = 0;
  private rangeFx!: RangeIndicator;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private arena!: ArenaBuilt;
  private lockedTarget: Enemy | null = null;
  private coopAllies: OnlinePlayer[] = [];
  private pvpTeams: { teamA: OnlinePlayer[]; teamB: OnlinePlayer[] } | null = null;
  private onlineBonus = 1;

  private ui!: Record<string, HTMLElement>;
  private container: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelCap()));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = this.meta.settings.graphics !== 'low';
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 140);
    this.camera.position.set(0, 12, 14);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new BloomEffect({
      intensity: 0.88,
      luminanceThreshold: 0.2,
      luminanceSmoothing: 0.3,
      mipmapBlur: true,
    });
    this.composer.addPass(new EffectPass(
      this.camera, this.bloom,
      new HueSaturationEffect({ saturation: 0.18 }),
      new BrightnessContrastEffect({ contrast: 0.08 }),
    ));
    this.applyGraphics();

    // Cinematic multi-light rig — studio-quality character read
    this.scene.add(new THREE.AmbientLight(0x243044, 0.35));
    this.scene.add(new THREE.HemisphereLight(0xc5ddff, 0x1a1218, 0.85));
    const key = new THREE.DirectionalLight(0xfff4e8, 1.55);
    key.position.set(10, 22, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.04;
    key.shadow.camera.left = -28; key.shadow.camera.right = 28;
    key.shadow.camera.top = 28; key.shadow.camera.bottom = -28;
    key.shadow.camera.far = 60;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x55eeff, 0.95);
    rim.position.set(-14, 9, -12);
    this.scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0xff88aa, 0.35);
    rim2.position.set(6, 4, -14);
    this.scene.add(rim2);
    const fill = new THREE.PointLight(0x7cff9a, 0.85, 52, 1.4);
    fill.position.set(0, 7.5, 2);
    this.scene.add(fill);
    const kick = new THREE.PointLight(0xffb070, 0.5, 36, 1.8);
    kick.position.set(-5, 2.8, 7);
    this.scene.add(kick);
    // Omnitrix accent light that follows hero slightly
    const omniLight = new THREE.PointLight(0x7cff6b, 0.55, 10, 2);
    omniLight.position.set(0, 1.5, 0);
    omniLight.name = 'omniLight';
    this.scene.add(omniLight);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMappingExposure = 1.28;
    // PMREM studio environment for realistic PBR reflections on metal/crystal
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.add(new THREE.HemisphereLight(0xb0d0ff, 0x204030, 1.2));
      const c1 = new THREE.Mesh(
        new THREE.SphereGeometry(8, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x88aacc, side: THREE.BackSide }),
      );
      envScene.add(c1);
      const c2 = new THREE.Mesh(
        new THREE.SphereGeometry(3, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x7cff6b }),
      );
      c2.position.set(4, 5, -3);
      envScene.add(c2);
      const c3 = new THREE.Mesh(
        new THREE.SphereGeometry(2.5, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xffaa66 }),
      );
      c3.position.set(-5, 2, 4);
      envScene.add(c3);
      const envTex = pmrem.fromScene(envScene, 0.04).texture;
      this.scene.environment = envTex;
      pmrem.dispose();
    } catch {
      /* env optional */
    }

    this.world = new World({ gravity: new Vec3(0, -28, 0) });
    const gMat = new Material('ground');
    const pMat = new Material('player');
    this.world.addContactMaterial(new ContactMaterial(gMat, pMat, { friction: 0.1, restitution: 0 }));
    const ground = new Body({ mass: 0, shape: new Box(new Vec3(40, 0.5, 40)), material: gMat });
    ground.position.set(0, -0.5, 0);
    this.world.addBody(ground);

    this.arena = buildMap(this.scene, 'woods', 0x050a12);
    this.rocks = wrapBreakables(this.arena.breakables);
    this.rangeFx = new RangeIndicator(this.scene);

    this.heroBody = new Body({
      mass: 5, shape: new Sphere(0.4), position: new Vec3(0, 1, 0),
      fixedRotation: true, linearDamping: 0.35, material: pMat,
    });
    this.world.addBody(this.heroBody);

    this.ui = this.buildUI(container);
    this.swapForm('human', true);
    this.bindInput();
    this.bindUI();
    this.applyControlLayout();
    this.refreshAllMenus();
    window.addEventListener('resize', () => this.onResize());
    this.clock.start();
    this.loop();
  }

  private pixelCap() {
    const g = this.meta.settings.graphics;
    return g === 'low' ? 1 : g === 'medium' ? 1.5 : g === 'high' ? 2 : 2.5;
  }

  private applyGraphics() {
    const g = this.meta.settings.graphics;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelCap()));
    this.renderer.shadowMap.enabled = g !== 'low';
    this.bloom.intensity = g === 'low' ? 0.25 : g === 'medium' ? 0.45 : g === 'high' ? 0.65 : 0.9;
  }

  private buildUI(container: HTMLElement) {
    const root = document.createElement('div');
    root.id = 'ui-root';
    root.innerHTML = `
      <div id="title-screen" class="menu-screen open panel">
        <h1>OMNIFORM</h1>
        <div class="tagline">HERO TIME · PRODUCTION BUILD</div>
        <p class="sub">Transform. Upgrade. Team up. 10 story maps · 16 aliens · MOBA skills · Online co-op & 5v5.</p>
        <div class="currency-bar" id="title-currency"></div>
        <div class="high-score" id="title-high">BEST 0</div>
        <button class="menu-btn primary" id="btn-enter">ENTER HOME</button>
        <button class="menu-btn secondary" id="btn-login-open">ACCOUNT LOGIN</button>
        <p class="sub tiny">Demo store IAP · Cloud save via account (local secure profile)</p>
      </div>

      <div id="login-screen" class="menu-screen panel">
        <h1 class="h2">ACCOUNT</h1>
        <p class="sub" id="login-status">Play as guest or link a store account to sync progress.</p>
        <button class="menu-btn" id="btn-google">G Continue with Google</button>
        <button class="menu-btn secondary" id="btn-playgames">▶ Google Play Games</button>
        <button class="menu-btn secondary" id="btn-apple"> Apple Game Center / iCloud</button>
        <button class="menu-btn secondary" id="btn-guest">Continue as Guest</button>
        <button class="menu-btn secondary" id="btn-login-back">BACK</button>
      </div>

      <div id="hub-screen" class="menu-screen panel">
        <div class="hub-top">
          <div class="hub-profile">
            <img class="hub-avatar" id="hub-avatar" src="/sprites/form-human.png" alt="" />
            <div>
              <div class="name" id="hub-account">Commander</div>
              <div class="meta" id="hub-account-meta">Guest · HQ</div>
            </div>
          </div>
          <div class="hub-currency" id="hub-currency"></div>
        </div>
        <div class="hub-center">
          <div class="hub-hero-preview"><img id="hub-hero-img" src="/sprites/form-human.png" alt="" /></div>
          <div class="hub-title-block">
            <h2>OMNIFORM</h2>
            <p id="hub-tagline">Pick a mode · build your roster · go hero time</p>
          </div>
          <button class="menu-btn primary" id="hub-story">PLAY STORY</button>
          <button class="menu-btn secondary" id="hub-quick">QUICK BRAWL</button>
        </div>
        <div class="hub-dock">
          <button class="hub-dock-btn" id="hub-heroes"><span class="ico">🦸</span>Heroes</button>
          <button class="hub-dock-btn" id="hub-shop"><span class="ico">🛒</span>Shop</button>
          <button class="hub-dock-btn main" id="hub-play-main"><span class="ico">▶</span>Battle</button>
          <button class="hub-dock-btn" id="hub-online"><span class="ico">🌐</span>Online</button>
          <button class="hub-dock-btn" id="hub-settings"><span class="ico">⚙️</span>More</button>
        </div>
      </div>

      <div id="chapter-screen" class="menu-screen panel">
        <h1 class="h2">STORY MODE</h1>
        <div class="chapter-list" id="chapter-list"></div>
        <button class="menu-btn secondary" id="btn-ch-back">BACK</button>
      </div>

      <div id="hero-screen" class="menu-screen panel">
        <h1 class="h2">HERO LAB</h1>
        <div class="currency-bar" id="hero-currency"></div>
        <div class="hero-grid" id="hero-grid"></div>
        <div class="hero-detail" id="hero-detail">Select a hero</div>
        <div class="row-btns">
          <button class="menu-btn secondary" id="btn-up-hero">UPGRADE HERO</button>
          <button class="menu-btn secondary" id="btn-up-s1">UP S1</button>
          <button class="menu-btn secondary" id="btn-up-s2">UP S2</button>
          <button class="menu-btn secondary" id="btn-up-ult">UP ULT</button>
        </div>
        <button class="menu-btn secondary" id="btn-hero-back">BACK</button>
      </div>

      <div id="shop-screen" class="menu-screen panel">
        <h1 class="h2">OMNI SHOP</h1>
        <div class="currency-bar" id="shop-currency"></div>
        <div class="tagline">HEROES</div>
        <div class="shop-grid" id="shop-heroes"></div>
        <div class="tagline">CRYSTAL PACKS (Demo IAP)</div>
        <div class="shop-grid" id="shop-iap"></div>
        <button class="menu-btn secondary" id="btn-shop-back">BACK</button>
      </div>

      <div id="online-screen" class="menu-screen panel">
        <h1 class="h2">ONLINE</h1>
        <p class="sub">Matchmaking (simulated online session with bot allies/rivals — ready for real backend).</p>
        <button class="menu-btn" id="btn-coop">CO-OP STORY ASSIST</button>
        <button class="menu-btn" id="btn-pvp">5v5 ALIEN RUMBLE</button>
        <div class="online-log" id="online-log"></div>
        <button class="menu-btn secondary" id="btn-online-back">BACK</button>
      </div>

      <div id="settings-screen" class="menu-screen panel">
        <h1 class="h2">SETTINGS</h1>
        <div class="settings-list">
          <label>Master <input type="range" id="set-master" min="0" max="100" /></label>
          <label>Music <input type="range" id="set-music" min="0" max="100" /></label>
          <label>SFX <input type="range" id="set-sfx" min="0" max="100" /></label>
          <label>Voice <input type="range" id="set-voice" min="0" max="100" /></label>
          <label>Graphics
            <select id="set-gfx"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="ultra">Ultra</option></select>
          </label>
          <label class="chk"><input type="checkbox" id="set-range" /> Show skill range on hold</label>
          <label class="chk"><input type="checkbox" id="set-dmg" /> Damage numbers</label>
          <label class="chk"><input type="checkbox" id="set-shake" /> Camera shake</label>
          <label class="chk"><input type="checkbox" id="set-aim" /> Auto aim</label>
        </div>
        <button class="menu-btn" id="btn-ctrl-edit">EDIT CONTROLS LAYOUT</button>
        <button class="menu-btn secondary" id="btn-set-back">BACK</button>
      </div>

      <div id="controls-screen" class="menu-screen panel">
        <h1 class="h2">CONTROL LAYOUT</h1>
        <p class="sub">Drag sliders to place joystick & skills (saved per account).</p>
        <div class="settings-list" id="ctrl-sliders"></div>
        <button class="menu-btn" id="btn-ctrl-reset">RESET DEFAULT</button>
        <button class="menu-btn secondary" id="btn-ctrl-back">DONE</button>
      </div>

      <div id="skin-screen" class="menu-screen panel">
        <h1 class="h2">STYLE</h1>
        <div class="tagline">Ben Clothes</div>
        <div class="skin-row" id="clothes-row">
          <button class="skin-chip" data-clothes="classic">CLASSIC</button>
          <button class="skin-chip" data-clothes="hoodie">HOODIE</button>
          <button class="skin-chip" data-clothes="plumber">PLUMBER</button>
        </div>
        <div class="tagline">Omnitrix Watch</div>
        <div class="skin-row" id="watch-row">
          <button class="skin-chip" data-watch="classic">CLASSIC</button>
          <button class="skin-chip" data-watch="gold">GOLD</button>
          <button class="skin-chip" data-watch="dark">RECAL</button>
        </div>
        <div class="tagline">Series Version</div>
        <div class="skin-row" id="series-row">
          <button class="skin-chip" data-series="classic">CLASSIC</button>
          <button class="skin-chip" data-series="alienforce">ALIEN FORCE</button>
          <button class="skin-chip" data-series="ultimate">ULTIMATE</button>
          <button class="skin-chip" data-series="omniverse">OMNIVERSE</button>
        </div>
        <p class="sub" id="series-label">Classic Series</p>
        <button class="menu-btn" id="btn-skin-done">DONE</button>
      </div>

      <div id="story-panel">
        <div class="story-box">
          <h2 id="story-title">Chapter</h2>
          <p id="story-text">...</p>
          <div class="story-nav">
            <button class="menu-btn secondary" id="btn-story-skip">SKIP</button>
            <button class="menu-btn" id="btn-story-next">NEXT</button>
          </div>
        </div>
      </div>

      <div id="hud">
        <div class="top-bar">
          <div class="bars">
            <div><div class="bar-label">Vitality</div><div class="bar-track"><div class="bar-fill" id="hp-fill"></div></div></div>
            <div><div class="bar-label">Omnitrix Energy</div><div class="bar-track"><div class="bar-fill" id="energy-fill"></div></div></div>
          </div>
          <div class="hud-right">
            <div class="hud-stat" id="score-el">SCORE 0</div>
            <div class="hud-stat" id="wave-el">WAVE 0</div>
            <div class="hud-stat" id="online-tag"></div>
            <div class="combo-pop" id="combo-el">x2</div>
          </div>
        </div>
        <div class="form-badge" id="form-badge">
          <img id="form-icon" src="/sprites/form-human.png" alt="" />
          <div><div id="form-name">BEN</div><div class="role" id="form-role">HUMAN</div></div>
        </div>
        <div class="chapter-tag" id="chapter-tag">CHAPTER 1</div>
        <div class="wave-banner" id="wave-banner">WAVE 1</div>
        <div class="skill-toast" id="skill-toast">FIREBALL</div>
        <div class="kill-feed" id="kill-feed"></div>
        <div class="range-hint" id="range-hint">HOLD skill to preview range</div>
      </div>

      <div id="controls">
        <div id="joystick-zone"></div>
        <div id="skill-cluster">
          <button class="skill-btn" id="btn-basic" type="button">
            <img class="sk-icon" id="ico-basic" src="/sprites/ui/icon-attack.svg" alt="Attack" />
            <span class="sk-name">ATK</span>
          </button>
          <button class="skill-btn" id="btn-s1" type="button">
            <img class="sk-icon" id="ico-s1" src="/sprites/ui/icon-skill-generic.svg" alt="Skill 1" />
            <span class="sk-name">S1</span>
          </button>
          <button class="skill-btn" id="btn-s2" type="button">
            <img class="sk-icon" id="ico-s2" src="/sprites/ui/icon-skill-generic.svg" alt="Skill 2" />
            <span class="sk-name">S2</span>
          </button>
          <button class="skill-btn" id="btn-ult" type="button">
            <img class="sk-icon" id="ico-ult" src="/sprites/ui/icon-ult.svg" alt="Ultimate" />
            <span class="sk-name">ULT</span>
          </button>
          <button class="skill-btn" id="btn-dodge" type="button">
            <img class="sk-icon" id="ico-dodge" src="/sprites/ui/icon-dodge.svg" alt="Dodge" />
            <span class="sk-name">DASH</span>
          </button>
          <button class="skill-btn" id="btn-transform" type="button">
            <img class="sk-icon" id="ico-omni" src="/sprites/ui/icon-omnitrix.svg" alt="Omnitrix" />
            <span class="sk-name">OMNI</span>
          </button>
        </div>
        <div id="atk-range-hint">Hold skill · range shown on ground</div>
      </div>

      <div id="wheel-overlay">
        <div id="wheel">
          <div class="wheel-center" id="wheel-human">
            <img src="/sprites/form-human.png" alt="" /><strong>BEN</strong><span>REVERT</span>
          </div>
          <div id="wheel-slots"></div>
        </div>
        <div class="wheel-hint">OWNED ALIENS ONLY · HOLD SKILLS IN FIGHT TO SEE RANGE</div>
      </div>

      <div id="gameover-screen" class="menu-screen panel">
        <h1 class="h2">OMNITRIX OFFLINE</h1>
        <div class="sub" id="go-score">Score 0</div>
        <div class="high-score" id="go-high">Best 0</div>
        <button class="menu-btn" id="btn-retry">RETRY</button>
        <button class="menu-btn secondary" id="btn-menu">HQ</button>
      </div>
      <div id="victory-screen" class="menu-screen panel">
        <h1 class="h2">HERO TIME!</h1>
        <div class="sub" id="vic-text">Cleared</div>
        <div class="high-score" id="vic-score">Score 0</div>
        <button class="menu-btn" id="btn-next-ch">NEXT</button>
        <button class="menu-btn secondary" id="btn-vic-menu">HQ</button>
      </div>
    `;
    container.appendChild(root);
    const pick = (id: string) => root.querySelector('#' + id) as HTMLElement;
    const map: Record<string, HTMLElement> = { root };
    root.querySelectorAll('[id]').forEach((el) => { map[(el as HTMLElement).id] = el as HTMLElement; });
    // aliases used in code
    map.hud = pick('hud');
    map.hpFill = pick('hp-fill');
    map.energyFill = pick('energy-fill');
    map.scoreEl = pick('score-el');
    map.waveEl = pick('wave-el');
    map.comboEl = pick('combo-el');
    map.formBadge = pick('form-badge');
    map.formIcon = pick('form-icon');
    map.formName = pick('form-name');
    map.formRole = pick('form-role');
    map.chapterTag = pick('chapter-tag');
    map.title = pick('title-screen');
    map.login = pick('login-screen');
    map.hub = pick('hub-screen');
    map.chapters = pick('chapter-screen');
    map.chapterList = pick('chapter-list');
    map.heroes = pick('hero-screen');
    map.shop = pick('shop-screen');
    map.online = pick('online-screen');
    map.settings = pick('settings-screen');
    map.controlsEdit = pick('controls-screen');
    map.skins = pick('skin-screen');
    map.story = pick('story-panel');
    map.storyTitle = pick('story-title');
    map.storyText = pick('story-text');
    map.gameover = pick('gameover-screen');
    map.victory = pick('victory-screen');
    map.wheel = pick('wheel-overlay');
    map.wheelSlots = pick('wheel-slots');
    map.waveBanner = pick('wave-banner');
    map.skillToast = pick('skill-toast');
    map.goScore = pick('go-score');
    map.goHigh = pick('go-high');
    map.killFeed = pick('kill-feed');
    map.btnBasic = pick('btn-basic');
    map.btnS1 = pick('btn-s1');
    map.btnS2 = pick('btn-s2');
    map.btnUlt = pick('btn-ult');
    map.btnDodge = pick('btn-dodge');
    map.btnTransform = pick('btn-transform');
    map.joystickZone = pick('joystick-zone');
    map.skillCluster = pick('skill-cluster');
    map.onlineTag = pick('online-tag');
    return map;
  }


  private selectedHero: FormId = 'human';

  private bindUI() {
    const on = (id: string, fn: () => void) => {
      const el = this.ui[id] || this.ui.root.querySelector('#' + id);
      el?.addEventListener('click', () => { unlockAudio(); playSfx('click'); fn(); });
    };
    on('btn-enter', () => this.showHub());
    on('btn-login-open', () => this.showState('login'));
    on('btn-login-back', () => this.showState('title'));
    on('btn-guest', () => { this.meta = loginGuest(this.meta); this.showHub(); });
    on('btn-google', () => { this.meta = loginProvider(this.meta, 'google'); this.toast('Google linked (+50 crystals)'); this.showHub(); });
    on('btn-playgames', () => { this.meta = loginProvider(this.meta, 'play'); this.toast('Play Games linked'); this.showHub(); });
    on('btn-apple', () => { this.meta = loginProvider(this.meta, 'apple'); this.toast('Apple / Game Center linked'); this.showHub(); });

    on('hub-story', () => this.showChapters());
    on('hub-play-main', () => this.showChapters());
    on('hub-quick', () => { this.chapterIdx = Math.min(9, this.meta.bestChapter); this.chapter = CHAPTERS[this.chapterIdx]!; this.beginRun(true); });
    on('hub-heroes', () => this.showHeroes());
    on('hub-shop', () => this.showShop());
    on('hub-online', () => this.showState('online'));
    on('hub-settings', () => this.showSettings());

    on('btn-ch-back', () => this.showHub());
    on('btn-hero-back', () => this.showHub());
    on('btn-shop-back', () => this.showHub());
    on('btn-online-back', () => this.showHub());
    on('btn-set-back', () => { this.saveSettingsFromUI(); this.showHub(); });
    on('btn-ctrl-edit', () => this.showControlsEdit());
    on('btn-ctrl-back', () => { this.applyControlLayout(); this.showSettings(); });
    on('btn-ctrl-reset', () => { this.meta.controls = { ...DEFAULT_CONTROLS }; saveMeta(this.meta); this.buildCtrlSliders(); this.applyControlLayout(); });
    on('btn-skin-done', () => { this.swapForm('human', true); this.showHub(); });

    on('btn-story-next', () => this.advanceStory());
    on('btn-story-skip', () => this.beginRun(false));
    on('btn-retry', () => this.startStoryChapter(this.chapterIdx));
    on('btn-menu', () => this.showHub());
    on('btn-vic-menu', () => this.showHub());
    on('btn-next-ch', () => {
      if (this.chapterIdx < CHAPTERS.length - 1) this.startStoryChapter(this.chapterIdx + 1);
      else this.showHub();
    });
    on('wheel-human', () => { playSfx('switch'); this.swapForm('human'); this.closeWheel(); });

    on('btn-up-hero', () => { const r = upgradeHero(this.meta, this.selectedHero); this.toast(r.msg); this.refreshHeroDetail(); this.refreshCurrency(); });
    on('btn-up-s1', () => { const r = upgradeSkill(this.meta, this.selectedHero, 1); this.toast(r.msg); this.refreshHeroDetail(); this.refreshCurrency(); });
    on('btn-up-s2', () => { const r = upgradeSkill(this.meta, this.selectedHero, 2); this.toast(r.msg); this.refreshHeroDetail(); this.refreshCurrency(); });
    on('btn-up-ult', () => { const r = upgradeSkill(this.meta, this.selectedHero, 3); this.toast(r.msg); this.refreshHeroDetail(); this.refreshCurrency(); });

    on('btn-coop', () => this.startCoop());
    on('btn-pvp', () => this.startPvp());

    // skins
    this.ui.root.querySelectorAll('[data-clothes]').forEach((el) => {
      el.addEventListener('click', () => {
        this.meta.clothesSkin = (el as HTMLElement).dataset.clothes as MetaSave['clothesSkin'];
        saveMeta(this.meta); this.refreshSkinUI(); this.swapForm('human', true); playSfx('click');
      });
    });
    this.ui.root.querySelectorAll('[data-watch]').forEach((el) => {
      el.addEventListener('click', () => {
        this.meta.watchSkin = (el as HTMLElement).dataset.watch as MetaSave['watchSkin'];
        saveMeta(this.meta); this.refreshSkinUI(); this.swapForm('human', true); playSfx('click');
      });
    });
    this.ui.root.querySelectorAll('[data-series]').forEach((el) => {
      el.addEventListener('click', () => {
        this.meta.series = (el as HTMLElement).dataset.series as SeriesVersion;
        saveMeta(this.meta); this.refreshSkinUI(); playSfx('click');
        this.toast(seriesLabel(this.meta.series));
      });
    });

    // Skill buttons with HOLD range preview
    this.bindSkillHold(this.ui.btnBasic, 0, () => this.bufferAttack());
    this.bindSkillHold(this.ui.btnS1, 1, () => this.castSkill(1));
    this.bindSkillHold(this.ui.btnS2, 2, () => this.castSkill(2));
    this.bindSkillHold(this.ui.btnUlt, 3, () => this.castSkill(3));
    this.bindTap(this.ui.btnDodge, () => this.tryDodge());
    this.bindTap(this.ui.btnTransform, () => this.openWheel());

    this.buildWheelSlots();
    this.buildCtrlSliders();
  }

  private bindTap(el: HTMLElement, fn: () => void) {
    const down = (e: Event) => { e.preventDefault(); e.stopPropagation(); unlockAudio(); el.classList.add('pressed'); fn(); };
    const up = () => el.classList.remove('pressed');
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }

  private bindSkillHold(el: HTMLElement, slot: 0 | 1 | 2 | 3, releaseFn: () => void) {
    let holding = false;
    const down = (e: Event) => {
      e.preventDefault(); e.stopPropagation(); unlockAudio();
      el.classList.add('pressed');
      holding = true;
      this.holdingSkill = slot;
      if (slot > 0 && this.meta.settings.showRange && this.state === 'playing') {
        this.updateRangePreview(slot as 1 | 2 | 3);
      }
    };
    const up = (e: Event) => {
      e.preventDefault();
      el.classList.remove('pressed');
      if (!holding) return;
      holding = false;
      this.holdingSkill = 0;
      this.rangeFx.hide();
      releaseFn();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', (e) => e.preventDefault());
  }

  private updateRangePreview(slot: 1 | 2 | 3) {
    const sk = slot === 1 ? this.form.skill1 : slot === 2 ? this.form.skill2 : this.form.ult;
    const bonus = 1 + (skillLevel(this.meta, this.formId, slot) - 1) * 0.08;
    this.rangeFx.show(this.heroPos(), this.aimDir(), {
      range: sk.range * bonus,
      shape: sk.shape,
      coneAngle: sk.coneAngle,
      color: sk.color,
    }, sk.color);
  }

  private bindInput() {
    window.addEventListener('keydown', (e) => {
      unlockAudio();
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'escape') {
        if (this.state === 'wheel') this.closeWheel();
        else if (this.state === 'playing') this.openWheel();
      }
      if (this.state !== 'playing' && this.state !== 'wheel') return;
      if (k === 't') this.openWheel();
      if (k === 'j' || k === 'z') this.bufferAttack();
      if (k === 'q') this.castSkill(1);
      if (k === 'e') this.castSkill(2);
      if (k === 'r') this.castSkill(3);
      if (k === ' ' || k === 'shift') { e.preventDefault(); this.tryDodge(); }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    this.joyZone = this.ui.joystickZone;
    this.joystick = nipplejs.create({
      zone: this.joyZone, mode: 'dynamic', color: '#d4af5a',
      size: this.meta.controls.joystickSize, restOpacity: 0.5, fadeTime: 80,
    });
    this.joystick.on('move', (evt) => {
      const d = evt.data;
      if (!d?.vector) return;
      this.moveX = d.vector.x;
      this.moveZ = -d.vector.y;
    });
    this.joystick.on('end', () => { this.moveX = 0; this.moveZ = 0; });
  }

  private applyControlLayout() {
    const c = this.meta.controls;
    const zone = this.ui.joystickZone;
    zone.style.left = '0';
    zone.style.bottom = '0';
    zone.style.width = Math.max(30, c.joystickX + 30) + '%';
    zone.style.height = Math.max(30, c.joystickY + 30) + '%';
    const place = (el: HTMLElement, x: number, y: number, size = 58) => {
      el.style.right = x + '%';
      el.style.bottom = y + '%';
      el.style.left = 'auto';
      el.style.top = 'auto';
      if (el.id === 'btn-basic') {
        el.style.width = '84px'; el.style.height = '84px';
      } else if (el.id === 'btn-ult') {
        el.style.width = '70px'; el.style.height = '70px';
      } else {
        el.style.width = size + 'px'; el.style.height = size + 'px';
      }
    };
    // MLBB default arc — values from DEFAULT_CONTROLS (editable in Settings → Controls)
    place(this.ui.btnBasic, c.basicX, c.basicY, 84);
    place(this.ui.btnS1, c.s1X, c.s1Y, 62);
    place(this.ui.btnS2, c.s2X, c.s2Y, 62);
    place(this.ui.btnUlt, c.ultX, c.ultY, 70);
    place(this.ui.btnDodge, c.dodgeX, c.dodgeY, 50);
    place(this.ui.btnTransform, c.transformX, c.transformY, 58);
    // recreate joystick with size
    if (this.joystick) {
      this.joystick.destroy();
      this.joystick = nipplejs.create({
        zone: this.joyZone, mode: 'dynamic', color: '#d4af5a',
        size: c.joystickSize, restOpacity: 0.5, fadeTime: 80,
      });
      this.joystick.on('move', (evt) => {
        const d = evt.data;
        if (!d?.vector) return;
        this.moveX = d.vector.x; this.moveZ = -d.vector.y;
      });
      this.joystick.on('end', () => { this.moveX = 0; this.moveZ = 0; });
    }
  }

  private buildCtrlSliders() {
    const box = this.ui.root.querySelector('#ctrl-sliders') as HTMLElement;
    if (!box) return;
    const fields: [keyof typeof this.meta.controls, string, number, number][] = [
      ['joystickX', 'Joystick zone width %', 20, 55],
      ['joystickY', 'Joystick zone height %', 25, 60],
      ['joystickSize', 'Joystick size px', 80, 160],
      ['basicX', 'ATK right %', 2, 40],
      ['basicY', 'ATK bottom %', 2, 40],
      ['s1X', 'S1 right %', 5, 50],
      ['s1Y', 'S1 bottom %', 5, 50],
      ['s2X', 'S2 right %', 5, 50],
      ['s2Y', 'S2 bottom %', 5, 50],
      ['ultX', 'ULT right %', 2, 40],
      ['ultY', 'ULT bottom %', 10, 55],
      ['dodgeX', 'Dodge right %', 10, 55],
      ['dodgeY', 'Dodge bottom %', 5, 50],
      ['transformX', 'Omnitrix right %', 10, 55],
      ['transformY', 'Omnitrix bottom %', 15, 60],
    ];
    box.innerHTML = '';
    for (const [key, label, min, max] of fields) {
      const row = document.createElement('label');
      const val = this.meta.controls[key];
      row.innerHTML = `${label} <input type="range" min="${min}" max="${max}" value="${val}" data-ctrl="${key}" /> <span>${val}</span>`;
      const input = row.querySelector('input')!;
      const span = row.querySelector('span')!;
      input.addEventListener('input', () => {
        const v = Number(input.value);
        (this.meta.controls as unknown as Record<string, number>)[key] = v;
        span.textContent = String(v);
        saveMeta(this.meta);
        this.applyControlLayout();
      });
      box.appendChild(row);
    }
  }

  private hideAll() {
    ['title','login','hub','chapters','heroes','shop','online','settings','controlsEdit','skins','story','gameover','victory'].forEach((k) => {
      this.ui[k]?.classList.remove('open');
    });
    this.ui.hud?.classList.remove('visible');
    this.ui.wheel?.classList.remove('open');
  }

  private showState(s: GameState) {
    this.state = s;
    this.hideAll();
    const map: Partial<Record<GameState, string>> = {
      title: 'title', login: 'login', hub: 'hub', chapters: 'chapters', heroes: 'heroes',
      shop: 'shop', online: 'online', settings: 'settings', controls: 'controlsEdit',
      skins: 'skins', story: 'story', gameover: 'gameover', victory: 'victory',
    };
    const key = map[s];
    if (key) this.ui[key]?.classList.add('open');
    this.refreshCurrency();
  }

  private showHub() {
    this.showState('hub');
    const acc = this.meta.account;
    const chip = this.ui.root.querySelector('#hub-account') as HTMLElement;
    if (chip) chip.textContent = acc ? acc.name : 'Guest';
    const metaEl = this.ui.root.querySelector('#hub-account-meta') as HTMLElement | null;
    if (metaEl) {
      metaEl.textContent = acc
        ? `${acc.provider.toUpperCase()} · Ch ${Math.max(1, this.meta.bestChapter || 1)} · Best ${this.meta.highScore}`
        : 'Sign in · build your roster';
    }
    const av = this.ui.root.querySelector('#hub-avatar') as HTMLImageElement | null;
    const hero = this.ui.root.querySelector('#hub-hero-img') as HTMLImageElement | null;
    if (av) av.src = FORMS.human.icon;
    if (hero) hero.src = (FORMS[this.formId] || FORMS.human).icon;
    this.refreshCurrency();
  }

  private showChapters() {
    this.showState('chapters');
    const list = this.ui.chapterList;
    list.innerHTML = '';
    CHAPTERS.forEach((ch, i) => {
      const unlocked = this.meta.unlockedChapters.includes(i) || i === 0 || i <= this.meta.bestChapter;
      const card = document.createElement('div');
      card.className = 'chapter-card' + (unlocked ? '' : ' locked');
      const stars = this.meta.chapterStars[i] || 0;
      const cost = ch.buyCostCoins ? ` · Buy ${ch.buyCostCoins}c / ${ch.buyCostCrystals}💎` : '';
      card.innerHTML = `<h3>${ch.title}</h3><p>${ch.subtitle}</p><p class="map-tag">MAP: ${ch.mapId.toUpperCase()} · ${ch.waves} waves · Boss: ${ch.bossName || '-'}${cost}</p><p class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p>`;
      card.addEventListener('click', () => {
        playSfx('click');
        if (!unlocked) {
          // try buy chapter
          if (ch.buyCostCoins && ch.buyCostCrystals != null) {
            if (this.meta.coins >= ch.buyCostCoins && this.meta.crystals >= (ch.buyCostCrystals || 0)) {
              this.meta.coins -= ch.buyCostCoins;
              this.meta.crystals -= ch.buyCostCrystals || 0;
              if (!this.meta.unlockedChapters.includes(i)) this.meta.unlockedChapters.push(i);
              saveMeta(this.meta);
              this.toast('Chapter unlocked!');
              this.showChapters();
            } else this.toast('Need coins/crystals to unlock');
          } else this.toast('Clear previous chapters first');
          return;
        }
        this.startStoryChapter(i);
      });
      list.appendChild(card);
    });
  }

  private showHeroes() {
    this.showState('heroes');
    const grid = this.ui.root.querySelector('#hero-grid') as HTMLElement;
    if (!grid) return;
    grid.className = 'hero-grid';
    grid.innerHTML = '';
    for (const id of ['human', ...FORM_ORDER] as FormId[]) {
      const f = FORMS[id];
      const h = this.meta.heroes[id];
      const el = document.createElement('div');
      el.className = 'hero-card' + (h?.owned ? ' owned' : ' locked') + (this.selectedHero === id ? ' active' : '');
      el.innerHTML = `
        <img src="${f.icon}" alt="" />
        <h3>${f.name}</h3>
        <p>${f.role} · ${f.species}</p>
        <span class="price">${h?.owned ? 'OWNED · Lv ' + h.level : 'LOCKED · Buy in Shop'}</span>`;
      el.addEventListener('click', () => {
        this.selectedHero = id;
        this.refreshHeroDetail();
        this.showHeroes();
      });
      grid.appendChild(el);
    }
    this.refreshHeroDetail();
  }

  private refreshHeroDetail() {
    const id = this.selectedHero;
    const f = FORMS[id];
    const h = this.meta.heroes[id];
    const box = this.ui.root.querySelector('#hero-detail') as HTMLElement;
    if (!box) return;
    if (!h?.owned) {
      box.innerHTML = `<div class="hero-card owned" style="max-width:100%">
        <img src="${f.icon}" alt="" />
        <h3>${f.name}</h3>
        <p>${f.lore}</p>
        <p style="margin-top:8px;color:var(--gold)">Open Shop to unlock with coins or crystals — one tap.</p>
      </div>`;
      return;
    }
    box.innerHTML = `<div style="text-align:left;background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:14px;max-width:440px;margin:0 auto">
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
        <img src="${f.icon}" style="width:64px;height:64px;border-radius:50%;border:2px solid var(--gold)" />
        <div><b style="color:var(--gold-bright)">${f.name}</b> · Lv.${h.level}<br/><span style="color:var(--muted);font-size:12px">${f.role} · ${f.species}</span></div>
      </div>
      <p style="font-size:12px;color:var(--muted);margin-bottom:8px">S1 ${f.skill1.name} (Lv${h.skill1Lv}) · S2 ${f.skill2.name} (Lv${h.skill2Lv}) · Ult ${f.ult.name} (Lv${h.ultLv})</p>
      <p style="font-size:12px;font-style:italic;margin-bottom:10px">"${f.voiceLine}"</p>
      <p style="font-size:11px;color:var(--gold)">Upgrade hero ${upgradeHeroCost(h.level)} coins · Skill ${upgradeSkillCost(h.skill1Lv)} coins</p>
    </div>`;
  }

  private showShop() {
    this.showState('shop');
    const hg = this.ui.root.querySelector('#shop-heroes') as HTMLElement;
    if (!hg) return;
    hg.className = 'shop-grid';
    hg.innerHTML = '';
    for (const offer of shopHeroes()) {
      const owned = !!this.meta.heroes[offer.id]?.owned;
      const f = FORMS[offer.id];
      const el = document.createElement('div');
      el.className = 'shop-card' + (owned ? ' owned' : '');
      el.innerHTML = `
        <img src="${f.icon}" alt="" />
        <h3>${offer.name}</h3>
        <p>${offer.tier} · ${f.role}</p>
        <span class="price">${owned ? '✓ OWNED' : offer.costCoins + ' coins'}</span>
        ${owned ? '' : `<div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap">
          <button class="menu-btn primary" data-pay="coins" style="padding:8px 12px;font-size:11px">Buy coins</button>
          <button class="menu-btn secondary" data-pay="crystals" style="padding:8px 12px;font-size:11px">${offer.costCrystals} 💎</button>
        </div>`}`;
      el.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const pay = (b as HTMLElement).dataset.pay as 'coins' | 'crystals';
          const r = buyHero(this.meta, offer.id, pay);
          this.toast(r.msg);
          this.refreshCurrency();
          this.showShop();
        });
      });
      hg.appendChild(el);
    }
    const ig = this.ui.root.querySelector('#shop-iap') as HTMLElement;
    if (!ig) return;
    ig.className = 'shop-grid';
    ig.innerHTML = '';
    for (const pack of IAP_PACKS) {
      const el = document.createElement('div');
      el.className = 'shop-card';
      el.innerHTML = `
        <h3>${pack.name}</h3>
        <p>${pack.tag || 'PACK'}</p>
        <p>+${pack.crystals} crystals · +${pack.diamonds} 💎 · +${pack.coins} coins</p>
        <button class="menu-btn primary buy" style="margin-top:8px;padding:10px 16px;font-size:12px">${pack.priceLabel}</button>`;
      el.querySelector('button')!.addEventListener('click', () => {
        this.meta = purchaseIap(this.meta, pack.id);
        this.toast('Purchased ' + pack.name);
        this.refreshCurrency();
      });
      ig.appendChild(el);
    }
  }

  private showSettings() {
    this.showState('settings');
    const s = this.meta.settings;
    const set = (id: string, v: number | string | boolean) => {
      const el = this.ui.root.querySelector('#' + id) as HTMLInputElement;
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = String(v);
    };
    set('set-master', s.master * 100);
    set('set-music', s.music * 100);
    set('set-sfx', s.sfx * 100);
    set('set-voice', s.voice * 100);
    set('set-gfx', s.graphics);
    set('set-range', s.showRange);
    set('set-dmg', s.showDamage);
    set('set-shake', s.cameraShake);
    set('set-aim', s.autoAim);
  }

  private saveSettingsFromUI() {
    const num = (id: string) => Number((this.ui.root.querySelector('#' + id) as HTMLInputElement).value) / 100;
    const chk = (id: string) => (this.ui.root.querySelector('#' + id) as HTMLInputElement).checked;
    const gfx = (this.ui.root.querySelector('#set-gfx') as HTMLSelectElement).value as GraphicsQuality;
    this.meta.settings = {
      ...this.meta.settings,
      master: num('set-master'),
      music: num('set-music'),
      sfx: num('set-sfx'),
      voice: num('set-voice'),
      graphics: gfx,
      showRange: chk('set-range'),
      showDamage: chk('set-dmg'),
      cameraShake: chk('set-shake'),
      autoAim: chk('set-aim'),
    };
    saveMeta(this.meta);
    this.applyGraphics();
    this.toast('Settings saved');
  }

  private showControlsEdit() {
    this.showState('controls');
    this.buildCtrlSliders();
  }

  private showSkins() {
    this.showState('skins');
    this.refreshSkinUI();
  }

  private refreshSkinUI() {
    this.ui.root.querySelectorAll('[data-clothes]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.clothes === this.meta.clothesSkin);
    });
    this.ui.root.querySelectorAll('[data-watch]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.watch === this.meta.watchSkin);
    });
    this.ui.root.querySelectorAll('[data-series]').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.series === this.meta.series);
    });
    const lab = this.ui.root.querySelector('#series-label') as HTMLElement;
    if (lab) lab.textContent = seriesLabel(this.meta.series) + ' voice style';
  }

  private refreshCurrency() {
    const plain = `🪙 ${this.meta.coins} · 💎 ${this.meta.crystals} · ◆ ${this.meta.diamonds}`;
    const chips = `<span class="currency-chip">🪙 ${this.meta.coins}</span><span class="currency-chip">💎 ${this.meta.crystals}</span><span class="currency-chip">◆ ${this.meta.diamonds}</span>`;
    ['title-currency', 'hero-currency', 'shop-currency'].forEach((id) => {
      const el = this.ui.root.querySelector('#' + id);
      if (el) el.textContent = plain;
    });
    const hub = this.ui.root.querySelector('#hub-currency');
    if (hub) hub.innerHTML = chips;
    const th = this.ui.root.querySelector('#title-high');
    if (th) th.textContent = `BEST ${this.meta.highScore} · CH ${Math.max(1, this.meta.bestChapter)} · ${seriesLabel(this.meta.series)}`;
  }

  private refreshAllMenus() {
    this.refreshCurrency();
    this.refreshSkinUI();
  }

  private startCoop() {
    const name = this.meta.account?.name || 'Ben';
    this.coopAllies = matchmakeCoop(name);
    const log = this.ui.root.querySelector('#online-log') as HTMLElement;
    log.innerHTML = '<b>CO-OP LOBBY</b><br/>' + this.coopAllies.map((p) => `${p.name} (${p.formId})`).join('<br/>');
    this.onlineBonus = 1.25 + this.coopAllies.length * 0.1;
    this.toast('Co-op matched! Bonus rewards x' + this.onlineBonus.toFixed(1));
    this.chapterIdx = Math.min(this.meta.bestChapter, CHAPTERS.length - 1);
    this.chapter = CHAPTERS[this.chapterIdx]!;
    setTimeout(() => this.beginRun(false), 600);
  }

  private startPvp() {
    const name = this.meta.account?.name || 'Ben';
    this.pvpTeams = matchmakePvp(name);
    const log = this.ui.root.querySelector('#online-log') as HTMLElement;
    const a = this.pvpTeams.teamA.map((p) => p.name).join(', ');
    const b = this.pvpTeams.teamB.map((p) => p.name).join(', ');
    log.innerHTML = `<b>5v5 RUMBLE</b><br/>TEAM A: ${a}<br/>TEAM B: ${b}<br/>Loading arena...`;
    this.onlineBonus = 1.5;
    this.chapterIdx = 5;
    this.chapter = { ...CHAPTERS[5]!, mapId: 'arena', waves: 5, title: '5v5 Alien Rumble', subtitle: 'Online Arena' };
    setTimeout(() => this.beginRun(true), 700);
  }


  private startStoryChapter(idx: number) {
    this.chapterIdx = idx;
    this.chapter = CHAPTERS[idx]!;
    this.storyLine = 0;
    this.state = 'story';
    this.hideAll();
    this.ui.story.classList.add('open');
    this.ui.storyTitle.textContent = this.chapter.title;
    this.ui.storyText.textContent = this.chapter.story[0] || '';
  }

  private advanceStory() {
    this.storyLine++;
    if (this.storyLine >= this.chapter.story.length) { this.beginRun(false); return; }
    this.ui.storyText.textContent = this.chapter.story[this.storyLine] || '';
  }

  private beginRun(quick: boolean) {
    this.state = 'playing';
    this.hideAll();
    this.ui.hud.classList.add('visible');
    if (!this.chapter) {
      this.chapterIdx = 0;
      this.chapter = CHAPTERS[0]!;
    }
    // rebuild map
    if (this.arena?.root) this.scene.remove(this.arena.root);
    const mapId = (quick && this.pvpTeams ? 'arena' : this.chapter.mapId) as MapId;
    this.arena = buildMap(this.scene, mapId || 'woods', this.chapter.arenaTint);
    this.rocks = wrapBreakables(this.arena.breakables);

    this.maxWaves = quick ? (this.pvpTeams ? 5 : 99) : this.chapter.waves;
    this.hp = this.maxHp; this.energy = this.maxEnergy;
    this.score = 0; this.wave = 0; this.combo = 0; this.currency = 0;
    this.buffSpeed = this.buffDmg = this.overdrive = this.rolling = this.growBuff = 0;
    this.dmgMult = 1;
    this.clearEnemies();
    this.projectiles.forEach((p) => this.scene.remove(p.mesh)); this.projectiles = [];
    this.burns.forEach((b) => this.scene.remove(b.mesh)); this.burns = [];
    this.beams.forEach((b) => this.scene.remove(b.mesh)); this.beams = [];
    this.swapForm('human', true);
    this.heroBody.position.set(0, 1, 0);
    this.heroBody.velocity.setZero();
    this.s1Timer = this.s2Timer = this.ultTimer = this.dodgeTimer = this.atkTimer = 0;
    this.iFrames = this.phasing = 0;
    this.ui.chapterTag.textContent = quick
      ? (this.pvpTeams ? '5v5 ALIEN RUMBLE' : 'QUICK BRAWL')
      : this.chapter.title;
    this.ui.onlineTag.textContent = this.coopAllies.length
      ? `CO-OP x${this.onlineBonus.toFixed(1)}`
      : this.pvpTeams ? '5v5 ONLINE' : '';
    this.updateSkillLabels();
    this.nextWave();
    this.updateHUD();
  }

  private gameOver() {
    this.state = 'gameover';
    playSfx('hurt');
    this.persistProgress(false);
    this.hideAll();
    this.ui.gameover.classList.add('open');
    this.ui.goScore.textContent = `Score ${this.score} · Wave ${this.wave} · +${this.currency} loot`;
    this.ui.goHigh.textContent = `Best ${this.meta.highScore}`;
    this.coopAllies = []; this.pvpTeams = null; this.onlineBonus = 1;
  }

  private victory() {
    this.state = 'victory';
    playSfx('wave');
    this.persistProgress(true);
    this.hideAll();
    this.ui.victory.classList.add('open');
    (this.ui.root.querySelector('#vic-text') as HTMLElement).textContent =
      `${this.chapter.title} cleared!`;
    (this.ui.root.querySelector('#vic-score') as HTMLElement).textContent =
      `Score ${this.score} · +${Math.floor(this.currency * this.onlineBonus)} rewards`;
    this.coopAllies = []; this.pvpTeams = null; this.onlineBonus = 1;
  }

  private persistProgress(won: boolean) {
    const gain = Math.floor(this.currency * this.onlineBonus);
    this.meta.coins += gain * 3;
    this.meta.crystals += Math.floor(gain / 5);
    if (this.coopAllies.length) {
      this.meta.diamonds += 5;
      this.meta.coopAssists += 1;
    }
    this.meta.highScore = Math.max(this.meta.highScore, this.score);
    this.meta.bestChapter = Math.max(this.meta.bestChapter, won ? this.chapterIdx + 1 : this.meta.bestChapter);
    if (won) {
      const next = this.chapterIdx + 1;
      if (!this.meta.unlockedChapters.includes(this.chapterIdx)) this.meta.unlockedChapters.push(this.chapterIdx);
      if (next < CHAPTERS.length && !this.meta.unlockedChapters.includes(next)) {
        // auto unlock next if no buy cost
        if (!CHAPTERS[next]!.buyCostCoins) this.meta.unlockedChapters.push(next);
      }
      this.meta.chapterStars[this.chapterIdx] = Math.max(
        this.meta.chapterStars[this.chapterIdx] || 0,
        this.hp > 60 ? 3 : this.hp > 30 ? 2 : 1,
      );
      const uf = this.chapter.unlockForm;
      if (uf && this.meta.heroes[uf] && !this.meta.heroes[uf]!.owned) {
        this.meta.heroes[uf] = { owned: true, level: 1, skill1Lv: 1, skill2Lv: 1, ultLv: 1, exp: 0 };
      }
    }
    // unlock chapter roster
    for (const id of formsForChapter(this.chapterIdx)) {
      const h = this.meta.heroes[id];
      if (h && !h.owned && (id === 'human' || id === 'brute' || id === 'fire' || id === 'raptor')) {
        h.owned = true; h.level = Math.max(1, h.level);
      }
    }
    saveMeta(this.meta);
  }

  private openWheel() {
    if (this.state !== 'playing' && this.state !== 'wheel') return;
    this.state = 'wheel';
    playSfx('click');
    this.ui.wheel.classList.add('open');
    this.buildWheelSlots();
    this.refreshWheelLocks();
  }
  private closeWheel() {
    if (this.state !== 'wheel') return;
    this.state = 'playing';
    this.ui.wheel.classList.remove('open');
  }

  private buildWheelSlots() {
    const container = this.ui.wheelSlots;
    container.innerHTML = '';
    const aliens = FORM_ORDER;
    const n = aliens.length;
    const radius = Math.min(150, window.innerWidth * 0.22);
    aliens.forEach((id, i) => {
      const form = FORMS[id];
      const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
      const slot = document.createElement('div');
      slot.className = 'wheel-slot';
      slot.dataset.form = id;
      slot.style.left = `calc(50% + ${Math.cos(angle) * radius}px)`;
      slot.style.top = `calc(50% + ${Math.sin(angle) * radius}px)`;
      slot.innerHTML = `<img src="${form.icon}" alt=""/><div class="name">${form.name}</div>`;
      slot.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!this.isUnlocked(id)) { playSfx('click', 0.7); this.toast('Locked / not owned'); return; }
        playSfx('switch');
        this.swapForm(id);
        this.closeWheel();
      });
      container.appendChild(slot);
    });
  }

  private isUnlocked(id: FormId): boolean {
    if (id === 'human') return true;
    return !!this.meta.heroes[id]?.owned;
  }

  private refreshWheelLocks() {
    this.ui.wheelSlots.querySelectorAll('.wheel-slot').forEach((el) => {
      const id = (el as HTMLElement).dataset.form as FormId;
      el.classList.toggle('locked', !this.isUnlocked(id));
      el.classList.toggle('active-form', id === this.formId);
    });
  }

  /** Real game skill icons (SVG art) — Omnitrix theme, never emoji / app glyphs */
  private skillIconFor(formId: FormId, slot: 'basic' | 1 | 2 | 3): string {
    const skills: Record<FormId, [string, string, string]> = {
      human: [
        '/sprites/ui/icon-skill-scan.svg',
        '/sprites/ui/icon-skill-generic.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      brute: [
        '/sprites/ui/icon-skill-clap.svg',
        '/sprites/ui/icon-skill-clap.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      raptor: [
        '/sprites/ui/icon-skill-dash.svg',
        '/sprites/ui/icon-skill-dash.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      fire: [
        '/sprites/ui/icon-skill-fire.svg',
        '/sprites/ui/icon-skill-fire.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      ghost: [
        '/sprites/ui/icon-skill-ghost.svg',
        '/sprites/ui/icon-skill-ghost.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      tech: [
        '/sprites/ui/icon-skill-tech.svg',
        '/sprites/ui/icon-skill-tech.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      flyer: [
        '/sprites/ui/icon-skill-goo.svg',
        '/sprites/ui/icon-skill-goo.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      diamond: [
        '/sprites/ui/icon-skill-crystal.svg',
        '/sprites/ui/icon-skill-crystal.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      beast: [
        '/sprites/ui/icon-skill-beast.svg',
        '/sprites/ui/icon-skill-beast.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      bolt: [
        '/sprites/ui/icon-skill-bolt.svg',
        '/sprites/ui/icon-skill-bolt.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      waybig: [
        '/sprites/ui/icon-skill-waybig.svg',
        '/sprites/ui/icon-skill-waybig.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      upchuck: [
        '/sprites/ui/icon-skill-upchuck.svg',
        '/sprites/ui/icon-skill-upchuck.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      echo: [
        '/sprites/ui/icon-skill-echo.svg',
        '/sprites/ui/icon-skill-echo.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      humungousaur: [
        '/sprites/ui/icon-skill-saurus.svg',
        '/sprites/ui/icon-skill-saurus.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      bigchill: [
        '/sprites/ui/icon-skill-chill.svg',
        '/sprites/ui/icon-skill-chill.svg',
        '/sprites/ui/icon-ult.svg',
      ],
      herox: [
        '/sprites/ui/icon-skill-atom.svg',
        '/sprites/ui/icon-skill-atom.svg',
        '/sprites/ui/icon-ult.svg',
      ],
    };
    if (slot === 'basic') return '/sprites/ui/icon-attack.svg';
    return (skills[formId] || skills.human)[slot - 1] || '/sprites/ui/icon-skill-generic.svg';
  }

  private updateSkillLabels() {
    const f = this.form;
    const paint = (el: HTMLElement, name: string, color: string, icon: string) => {
      const n = el.querySelector('.sk-name');
      if (n) n.textContent = name;
      el.style.borderColor = color;
      const img = el.querySelector('.sk-icon') as HTMLImageElement | null;
      if (img) {
        img.src = icon;
        img.alt = name;
      }
      // Circular MOBA skill orb — dark plate + neon rim (game HUD, not phone chrome)
      el.style.backgroundImage =
        `radial-gradient(circle at 34% 28%, ${color}55 0%, transparent 50%),` +
        `linear-gradient(160deg, #1c2822 0%, #0a1014 100%)`;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
      el.style.boxShadow =
        `0 4px 0 rgba(0,0,0,0.55), 0 10px 20px rgba(0,0,0,0.4), 0 0 18px ${color}40, inset 0 1px 0 rgba(255,255,255,0.14)`;
    };

    paint(this.ui.btnBasic, 'ATK', f.skill1.color || '#7CFF6B', this.skillIconFor(f.id, 'basic'));
    paint(this.ui.btnS1, f.skill1.short, f.skill1.color, this.skillIconFor(f.id, 1));
    paint(this.ui.btnS2, f.skill2.short, f.skill2.color, this.skillIconFor(f.id, 2));
    paint(this.ui.btnUlt, f.ult.short, f.ult.color, this.skillIconFor(f.id, 3));

    const dodgeImg = this.ui.btnDodge.querySelector('.sk-icon') as HTMLImageElement | null;
    if (dodgeImg) dodgeImg.src = '/sprites/ui/icon-dodge.svg';
    this.ui.btnDodge.style.borderColor = '#44aaff';
    this.ui.btnDodge.style.backgroundImage =
      'radial-gradient(circle at 34% 28%, rgba(68,170,255,0.35), transparent 52%), linear-gradient(160deg,#1a2838,#0a1018)';

    const omni = this.ui.root.querySelector('#ico-omni') as HTMLImageElement | null;
    if (omni) omni.src = '/sprites/ui/icon-omnitrix.svg';
    this.ui.btnTransform.style.borderColor = '#7CFF6B';
    this.ui.btnTransform.style.backgroundImage =
      'radial-gradient(circle at 40% 30%, rgba(124,255,107,0.4), transparent 55%), linear-gradient(160deg,#1a3024,#0a120e)';

    this.ui.btnS1.title = `${f.skill1.name}: ${f.skill1.desc} (${f.skill1.range}m)`;
    this.ui.btnS2.title = `${f.skill2.name}: ${f.skill2.desc} (${f.skill2.range}m)`;
    this.ui.btnUlt.title = `${f.ult.name}: ${f.ult.desc} (${f.ult.range}m)`;
    this.ui.btnBasic.title = `${f.name} Basic · ${f.basicRange}m`;
    this.ui.btnDodge.title = 'Dodge Dash';
    this.ui.btnTransform.title = 'Omnitrix Transform';
    const hint = this.ui.root.querySelector('#atk-range-hint') as HTMLElement | null;
    if (hint) {
      hint.textContent =
        `ATK ${f.basicRange.toFixed(1)}m · S1 ${f.skill1.range}m · S2 ${f.skill2.range}m · ULT ${f.ult.range}m`;
    }
  }

  private swapForm(id: FormId, silent = false) {
    if (!silent && id === this.formId) return;
    if (!silent && id !== 'human' && this.energy < 10) { this.toast('NEED ENERGY'); return; }
    if (!silent && !this.isUnlocked(id)) { this.toast('Not owned'); return; }
    this.formId = id;
    this.form = FORMS[id];
    if (this.heroRig) this.scene.remove(this.heroRig.root);
    this.heroRig = buildHeroMesh(this.form, this.meta.clothesSkin, this.meta.watchSkin);
    this.scene.add(this.heroRig.root);
    while (this.heroBody.shapes.length) this.heroBody.removeShape(this.heroBody.shapes[0]!);
    this.heroBody.addShape(new Sphere(this.form.radius * (this.growBuff > 0 ? 1.3 : 1)));
    this.transformFx = 0.5;
    this.camShake = silent ? 0 : 0.4;
    this.comboStep = 0; this.rolling = 0;
    if (this.ui) {
      (this.ui.formIcon as HTMLImageElement).src = this.form.icon;
      this.ui.formName.textContent = this.form.name.toUpperCase();
      this.ui.formRole.textContent = this.form.species.toUpperCase() + ' · LV' + heroLevel(this.meta, id);
      this.updateSkillLabels();
    }
    if (!silent) {
      playSfx('transform');
      const p = this.heroPos();
      this.burst(p, this.form.color, 44, 9);
      this.burst(p.clone().add(new THREE.Vector3(0, 1.15, 0)), 0xffffff, 16, 6);
      this.ringBurst(p, this.form.color);
      this.ringBurst(p.clone().add(new THREE.Vector3(0, 0.35, 0)), 0x7cff6b);
      this.transformFx = 0.7;
      this.camShake = Math.max(this.camShake, 0.55);
      this.toast(this.form.name.toUpperCase() + '!');
      if (this.meta.settings.voice > 0.05) {
        speakLine(this.form.voiceLine, 1.05, id === 'brute' || id === 'waybig' ? 0.7 : 1.1, this.meta.settings.voice * this.meta.settings.master);
      }
    }
  }

  private heroPos() {
    return new THREE.Vector3(this.heroBody.position.x, this.heroBody.position.y, this.heroBody.position.z);
  }
  private enemyPos(e: Enemy) {
    return new THREE.Vector3(e.body.position.x, e.body.position.y, e.body.position.z);
  }
  private horizDist(a: THREE.Vector3, b: THREE.Vector3) {
    const dx = a.x - b.x, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dz * dz);
  }
  private toast(text: string) {
    this.ui.skillToast.textContent = text;
    this.ui.skillToast.classList.add('show');
    setTimeout(() => this.ui.skillToast.classList.remove('show'), 1000);
  }
  private killFeed(text: string) {
    const el = document.createElement('div');
    el.className = 'kill-feed-item';
    el.textContent = text;
    this.ui.killFeed.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  private bufferAttack() { if (this.state === 'playing') this.attackBuffer = 1; }

  private tryAttack() {
    if (this.state !== 'playing' || this.atkTimer > 0) return;
    const f = this.form;
    this.faceNearest(22);
    this.atkTimer = f.id === 'raptor' || this.overdrive > 0 ? 0.15 : 0.28;
    this.comboStep = (this.comboStep + 1) % 3;
    this.comboWindow = 0.5;
    playSfx('punch', 0.9 + this.comboStep * 0.08);
    this.swingArm(true);
    const scale = dmgScale(this.meta, this.formId, 0) * this.dmgMult * (this.buffDmg > 0 ? 1.25 : 1);
    const dmg = f.lightDmg * (1 + this.comboStep * 0.15) * scale;
    const range = (f.basicRange || f.range) + (this.comboStep === 2 ? 0.5 : 0);

    // voice occasionally
    if (this.comboStep === 2 && Math.random() > 0.6 && this.meta.settings.voice > 0.05) {
      speakLine(f.voiceLine, 1.1, 1, this.meta.settings.voice * this.meta.settings.master * 0.7);
    }

    if (f.basicShape === 'line' || f.id === 'fire' || f.id === 'tech' || f.id === 'flyer' || f.id === 'bigchill' || f.id === 'herox') {
      this.spawnProjectile({
        dmg, speed: 22, color: f.color, home: true, radius: 1.4,
        aoe: f.id === 'fire' || f.id === 'herox' ? 1.5 : 0,
        burn: f.id === 'fire' || f.id === 'herox' ? 'burn' : f.id === 'bigchill' ? 'ice' : f.id === 'flyer' ? 'goo' : undefined,
        slow: f.id === 'bigchill' || f.id === 'flyer' ? 2 : 0,
      });
    } else {
      this.strike(dmg, range, 5 + this.comboStep * 2, this.comboStep === 2, f.basicShape === 'circle');
    }
  }

  private castSkill(slot: 1 | 2 | 3) {
    if (this.state !== 'playing') return;
    const f = this.form;
    const sk = slot === 1 ? f.skill1 : slot === 2 ? f.skill2 : f.ult;
    const timerKey = slot === 1 ? 's1Timer' : slot === 2 ? 's2Timer' : 'ultTimer';
    if (this[timerKey] > 0) return;
    if (f.id !== 'human' && this.energy < sk.energyCost) { this.toast('LOW ENERGY'); return; }
    this.faceNearest(28);
    this[timerKey] = Math.max(1.5, sk.cd * (1 - (skillLevel(this.meta, this.formId, slot) - 1) * 0.04));
    if (f.id !== 'human') this.energy = Math.max(0, this.energy - sk.energyCost);
    playSfx('special');
    this.toast(sk.name.toUpperCase());
    this.camShake = slot === 3 ? 0.45 : 0.22;
    if (this.meta.settings.voice > 0.05) {
      speakLine(sk.name + '! ' + f.voiceLine, 1.08, 1, this.meta.settings.voice * this.meta.settings.master);
    }
    this.executeSkill(f.id, slot);
  }

  private skillDmg(base: number, slot: 1 | 2 | 3) {
    return base * dmgScale(this.meta, this.formId, slot) * this.dmgMult * (this.buffDmg > 0 ? 1.2 : 1);
  }
  private skillRange(base: number, slot: 1 | 2 | 3) {
    return base * (1 + (skillLevel(this.meta, this.formId, slot) - 1) * 0.08);
  }


  private executeSkill(id: FormId, slot: 1 | 2 | 3) {
    const f = FORMS[id];
    const pos = this.heroPos();
    const dir = this.aimDir();
    const R = (base: number) => this.skillRange(base, slot);
    const D = (base: number) => this.skillDmg(base, slot);

    switch (id) {
      case 'human':
        if (slot === 1) { this.energy = Math.min(100, this.energy + 35); this.hitRadius(pos, R(4), D(12), 6, true); this.ringBurst(pos, 0xd4af5a); }
        else if (slot === 2) { this.hitRadius(pos, R(5.5), D(26), 16, true); this.ringBurst(pos, 0x00e5ff); }
        else { this.energy = 100; this.buffSpeed = 5; this.buffDmg = 4; this.dmgMult = 1.25; this.iFrames = 1; this.hitRadius(pos, R(4), D(18), 10, true); }
        break;
      case 'brute':
        if (slot === 1) { this.hitCone(dir, R(6.5), 0.1, D(f.heavyDmg * 1.15), 14, true); this.stunInRange(pos, R(6.5), 1.3); this.ringBurst(pos, 0xc0392b); }
        else if (slot === 2) {
          this.lockNearest(10); const t = this.lockedTarget;
          if (t) { t.body.velocity.set(dir.x * 24, 9, dir.z * 24); this.applyDamage(t, D(f.heavyDmg * 1.45), true); this.breakRocksNear(this.enemyPos(t), 3, 40); }
          else this.hitCone(dir, R(4), -0.2, D(f.heavyDmg), 14, true);
        } else {
          this.heroBody.velocity.y = 11;
          setTimeout(() => { if (this.state !== 'playing') return; this.heroBody.velocity.y = -16; this.hitRadius(this.heroPos(), R(7.5), D(75), 20, true); this.breakRocksNear(this.heroPos(), 8, 80); this.ringBurst(this.heroPos(), 0xff2244); this.camShake = 0.65; }, 260);
        }
        break;
      case 'raptor':
        if (slot === 1) { this.heroBody.velocity.x = dir.x * 34; this.heroBody.velocity.z = dir.z * 34; this.iFrames = 0.35; this.hitCone(dir, R(8), 0, D(f.heavyDmg * 1.2), 10, true); }
        else if (slot === 2) { this.hitRadius(pos, R(5.5), D(f.lightDmg * 1.6), 4, true); this.pullIn(pos, R(5.5), 10); this.ringBurst(pos, 0x88ccff); }
        else { this.overdrive = 4.5; this.buffSpeed = 4.5; this.hitRadius(pos, 3, D(f.lightDmg), 8, true); }
        break;
      case 'fire':
        if (slot === 1) {
          for (const ang of [0, 0.2, -0.2]) {
            this.spawnProjectile({ dmg: D(f.heavyDmg * (ang ? 0.85 : 1.55)), speed: 20, color: ang ? 0xffaa00 : 0xff5500, aoe: 2.4, home: true, radius: 1.55, burn: 'burn',
              dir: dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang) });
          }
        } else if (slot === 2) {
          this.hitCone(dir, R(9), 0.05, D(f.heavyDmg * 1.35), 20, true);
          for (let i = -4; i <= 4; i++) {
            this.spawnProjectile({ dmg: D(f.lightDmg * 0.7), speed: 14, color: 0xff4400, aoe: 1.6, burn: 'burn', radius: 1.3, life: 0.7,
              dir: dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.14) });
          }
          // leave burn zones
          this.addBurn(pos.clone().add(dir.clone().multiplyScalar(4)), 3.5, 3.5, D(8), 'burn');
        } else {
          this.hitRadius(pos, R(8.5), D(70), 18, true);
          this.addBurn(pos, 5, 5, D(12), 'burn');
          this.ringBurst(pos, 0xffaa00);
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * Math.PI * 2;
            this.spawnProjectile({ dmg: D(24), speed: 15, color: 0xff6600, aoe: 1.8, burn: 'burn', radius: 1.3, dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) });
          }
        }
        break;
      case 'ghost':
        if (slot === 1) { this.phasing = 2.6; this.iFrames = 2.6; this.setHeroOpacity(0.28); }
        else if (slot === 2) { this.hitRadius(pos, R(7.5), D(f.lightDmg * 1.2), 4, true); this.fearIn(pos, R(7.5), 2); }
        else { this.lockNearest(12); const t = this.lockedTarget; if (t) { this.applyDamage(t, D(70), true); t.stunned = 3.2; } else this.hitRadius(pos, R(5), D(40), 10, true); }
        break;
      case 'tech':
        if (slot === 1) this.fireBeam(dir, D(32), 0x33ff66, R(16));
        else if (slot === 2) {
          this.enemies.forEach((e) => {
            if (!e.alive || this.horizDist(pos, this.enemyPos(e)) > R(10)) return;
            e.stunned = 2.6; e.shield = 0;
            const sh = e.mesh.getObjectByName('shield'); if (sh) sh.visible = false;
            this.applyDamage(e, D(36), true);
          });
          this.ringBurst(pos, 0x00ff99);
        } else { this.buffSpeed = 5.5; this.buffDmg = 5.5; this.dmgMult = 1.4; this.hitRadius(pos, 4, D(22), 8, true); }
        break;
      case 'flyer':
        if (slot === 1) this.spawnProjectile({ dmg: D(f.heavyDmg * 1.25), speed: 18, color: 0x88ff44, aoe: 1.8, slow: 3, home: true, radius: 1.5, burn: 'goo' });
        else if (slot === 2) {
          // brief hover boost only — stay grounded for mobile clarity
          this.hoverY = 1.1;
          for (let i = 0; i < 4; i++) setTimeout(() => { if (this.state !== 'playing') return; this.faceNearest(28); this.spawnProjectile({ dmg: D(f.lightDmg * 1.3), speed: 20, color: 0xaaff66, aoe: 1.6, slow: 2, home: true, radius: 1.45, burn: 'goo' }); }, i * 130);
        } else {
          this.hoverY = 0.15; this.heroBody.velocity.y = -16;
          setTimeout(() => { if (this.state !== 'playing') return; this.hitRadius(this.heroPos(), R(6.5), D(58), 16, true); this.addBurn(this.heroPos(), 4, 4, D(6), 'goo'); }, 180);
        }
        break;
      case 'diamond':
        if (slot === 1) {
          for (let i = -2; i <= 2; i++) this.spawnProjectile({ dmg: D(f.lightDmg * 1.2), speed: 26, color: 0x66ccff, home: true, radius: 1.3, pierce: 1, dir: dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.18) });
        } else if (slot === 2) {
          this.hitCone(dir, R(8), 0.1, D(f.heavyDmg * 1.2), 12, true);
          this.breakRocksNear(pos.clone().add(dir.clone().multiplyScalar(3)), 5, 50);
        } else {
          this.hitRadius(pos, R(8), D(60), 16, true);
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            this.spawnProjectile({ dmg: D(26), speed: 18, color: 0x00aaff, aoe: 1.5, radius: 1.25, dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) });
          }
        }
        break;
      case 'beast':
        if (slot === 1) {
          this.lockNearest(14); const t = this.lockedTarget;
          if (t) {
            const to = this.enemyPos(t).sub(pos); to.y = 0;
            this.heroBody.velocity.set(to.x * 4, 7, to.z * 4);
            setTimeout(() => { if (this.state !== 'playing' || !t.alive) return; this.applyDamage(t, D(f.heavyDmg * 1.7), true); this.hitRadius(this.enemyPos(t), 2.5, D(f.lightDmg), 8, true); }, 180);
          } else this.hitCone(dir, R(4.5), -0.1, D(f.heavyDmg), 12, true);
        } else if (slot === 2) { this.buffSpeed = 3.5; this.hitRadius(pos, R(7), D(f.lightDmg), 6, true); this.fearIn(pos, R(7), 1.6); }
        else { for (let i = 0; i < 6; i++) setTimeout(() => { if (this.state !== 'playing') return; this.hitRadius(this.heroPos(), R(4.2), D(f.lightDmg * 1.15), 9, true); }, i * 90); }
        break;
      case 'bolt':
        if (slot === 1) { this.rolling = 1.6; this.iFrames = 1.6; this.heroBody.velocity.set(dir.x * 28, 0, dir.z * 28); this.hitCone(dir, R(3.5), -0.5, D(f.heavyDmg * 0.8), 12, true); }
        else if (slot === 2) {
          const targets = [...this.enemies].filter((e) => e.alive).sort((a, b) => this.horizDist(pos, this.enemyPos(a)) - this.horizDist(pos, this.enemyPos(b))).slice(0, 4);
          if (!targets.length) this.hitCone(dir, R(5), -0.2, D(f.heavyDmg), 14, true);
          else targets.forEach((t, i) => setTimeout(() => { if (this.state !== 'playing' || !t.alive) return; this.applyDamage(t, D(f.heavyDmg * 1.05), true); this.heroBody.position.set(t.body.position.x, 1, t.body.position.z); }, i * 110));
        } else {
          this.heroBody.velocity.y = 15;
          setTimeout(() => { if (this.state !== 'playing') return; this.heroBody.velocity.y = -22; this.hitRadius(this.heroPos(), R(7), D(72), 18, true); this.breakRocksNear(this.heroPos(), 7, 90); this.camShake = 0.6; }, 320);
        }
        break;
      case 'waybig':
        if (slot === 1) this.fireBeam(dir, D(45), 0x66ccff, R(18));
        else if (slot === 2) { this.hitRadius(pos, R(9), D(55), 18, true); this.breakRocksNear(pos, 10, 100); this.camShake = 0.7; }
        else { this.fireBeam(dir, D(80), 0xffffff, R(20)); this.hitCone(dir, R(20), 0.4, D(40), 12, true); }
        break;
      case 'upchuck':
        if (slot === 1) this.spawnProjectile({ dmg: D(f.heavyDmg * 1.4), speed: 16, color: 0x88ff66, aoe: 2.5, home: true, radius: 1.5, burn: 'goo' });
        else if (slot === 2) { this.hitRadius(pos, R(4), D(f.heavyDmg), 10, true); this.spawnProjectile({ dmg: D(40), speed: 14, color: 0x44cc66, aoe: 3, home: true, radius: 1.6, burn: 'goo' }); }
        else { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.spawnProjectile({ dmg: D(22), speed: 12, color: 0xaaff44, aoe: 2, dir: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), burn: 'goo', radius: 1.3 }); } }
        break;
      case 'echo':
        if (slot === 1) this.hitCone(dir, R(9), 0.1, D(f.heavyDmg * 1.3), 12, true);
        else if (slot === 2) { this.hitRadius(pos, R(5), D(f.lightDmg * 2), 8, true); this.burst(pos, 0xffffff, 20, 6); }
        else { this.hitRadius(pos, R(8), D(55), 14, true); this.stunInRange(pos, R(8), 1.5); }
        break;
      case 'humungousaur':
        if (slot === 1) this.hitCone(dir, R(5), 0.1, D(f.heavyDmg * 1.3), 16, true);
        else if (slot === 2) { this.growBuff = 6; this.dmgMult = 1.35; this.toast('SIZE UP'); }
        else { this.heroBody.velocity.set(dir.x * 22, 4, dir.z * 22); this.hitCone(dir, R(12), 0, D(70), 18, true); this.breakRocksNear(pos, 6, 70); }
        break;
      case 'bigchill':
        if (slot === 1) { this.hitCone(dir, R(9), 0.1, D(f.heavyDmg * 1.2), 8, true); this.freezeInCone(dir, R(9), 2); this.addBurn(pos.clone().add(dir.clone().multiplyScalar(4)), 3, 3.5, D(5), 'ice'); }
        else if (slot === 2) { this.phasing = 2.2; this.iFrames = 2.2; this.setHeroOpacity(0.35); this.hitRadius(pos, 4, D(15), 4, true); }
        else { this.hitRadius(pos, R(9), D(60), 10, true); this.freezeInRange(pos, R(9), 2.5); this.addBurn(pos, 6, 4, D(8), 'ice'); }
        break;
      case 'herox':
        if (slot === 1) this.spawnProjectile({ dmg: D(f.heavyDmg * 1.5), speed: 24, color: 0xffe066, aoe: 2.2, home: true, radius: 1.5, burn: 'nuke' });
        else if (slot === 2) { this.addBurn(pos.clone().add(dir.clone().multiplyScalar(5)), 3.5, 4, D(18), 'nuke'); this.toast('FUSION CORE'); }
        else { this.hitRadius(pos, R(10), D(90), 20, true); this.addBurn(pos, 7, 5, D(20), 'nuke'); this.breakRocksNear(pos, 12, 120); this.camShake = 0.8; }
        break;
    }
  }

  private stunInRange(pos: THREE.Vector3, r: number, t: number) {
    this.enemies.forEach((e) => { if (e.alive && this.horizDist(pos, this.enemyPos(e)) < r) e.stunned = Math.max(e.stunned, t); });
  }
  private fearIn(pos: THREE.Vector3, r: number, t: number) {
    this.enemies.forEach((e) => { if (e.alive && this.horizDist(pos, this.enemyPos(e)) < r) { e.fear = t; this.floatText(this.enemyPos(e), 'FEAR', '#cc66ff'); } });
  }
  private freezeInRange(pos: THREE.Vector3, r: number, t: number) {
    this.enemies.forEach((e) => { if (e.alive && this.horizDist(pos, this.enemyPos(e)) < r) { e.freeze = t; e.stunned = Math.max(e.stunned, t * 0.5); this.floatText(this.enemyPos(e), 'FREEZE', '#88ddff'); } });
  }
  private freezeInCone(dir: THREE.Vector3, r: number, t: number) {
    const origin = this.heroPos(); const fwd = dir.clone().normalize();
    this.enemies.forEach((e) => {
      if (!e.alive) return;
      const to = this.enemyPos(e).sub(origin); to.y = 0;
      if (to.length() < r && to.normalize().dot(fwd) > 0.2) { e.freeze = t; this.floatText(this.enemyPos(e), 'FREEZE', '#88ddff'); }
    });
  }
  private pullIn(pos: THREE.Vector3, r: number, force: number) {
    this.enemies.forEach((e) => {
      if (!e.alive) return;
      const ep = this.enemyPos(e);
      if (this.horizDist(pos, ep) > r) return;
      const pull = pos.clone().sub(ep).setY(0);
      if (pull.lengthSq() > 0.01) { pull.normalize().multiplyScalar(force); e.body.velocity.x += pull.x; e.body.velocity.z += pull.z; }
    });
  }
  private addBurn(pos: THREE.Vector3, radius: number, life: number, dps: number, kind: BurnZone['kind']) {
    this.burns.push(createBurnZone(this.scene, pos, radius, life, dps, kind));
  }
  private breakRocksNear(pos: THREE.Vector3, r: number, dmg: number) {
    for (const rock of this.rocks) {
      if (!rock.alive) continue;
      const p = rock.mesh.position;
      if (Math.hypot(p.x - pos.x, p.z - pos.z) > r) continue;
      rock.hp -= dmg;
      rock.mesh.scale.multiplyScalar(0.92);
      this.burst(new THREE.Vector3(p.x, p.y, p.z), 0x8d6e63, 8, 4);
      if (rock.hp <= 0) {
        rock.alive = false;
        this.burst(new THREE.Vector3(p.x, p.y, p.z), 0xa1887f, 20, 7);
        this.scene.remove(rock.mesh);
        this.score += 15;
        this.currency += 2;
        this.floatText(new THREE.Vector3(p.x, p.y + 1, p.z), 'BREAK', '#ffcc88');
      }
    }
  }

  private faceNearest(maxDist = 20) {
    if (!this.meta.settings.autoAim) return;
    this.lockNearest(maxDist);
    if (this.lockedTarget) {
      const d = this.enemyPos(this.lockedTarget).sub(this.heroPos()); d.y = 0;
      if (d.lengthSq() > 0.0001) this.facing.copy(d.normalize());
    }
  }
  private aimDir() {
    this.faceNearest(26);
    if (this.facing.lengthSq() < 0.0001) return new THREE.Vector3(0, 0, 1);
    return this.facing.clone().normalize();
  }
  private setHeroOpacity(op: number) {
    if (!this.heroRig) return;
    this.heroRig.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = (o as THREE.Mesh).material as THREE.Material & { opacity?: number; transparent?: boolean };
        if (m && 'opacity' in m) { m.transparent = true; m.opacity = op; }
      }
    });
  }
  private tryDodge() {
    if (this.state !== 'playing' || this.dodgeTimer > 0) return;
    this.dodgeTimer = this.form.dodgeCd;
    this.iFrames = 0.3;
    playSfx('whoosh', 1.3);
    let dir = this.facing.clone();
    if (this.moveX !== 0 || this.moveZ !== 0) dir = this.camRelativeMove().normalize();
    const force = this.form.id === 'raptor' ? 24 : 16;
    this.heroBody.velocity.x = dir.x * force;
    this.heroBody.velocity.z = dir.z * force;
    this.burst(this.heroPos(), 0xffffff, 10, 6);
  }
  private camRelativeMove() {
    let ix = this.moveX, iz = this.moveZ;
    if (this.keys.has('a') || this.keys.has('arrowleft')) ix -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) ix += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) iz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) iz += 1;
    const v = new THREE.Vector3(ix, 0, iz);
    if (v.lengthSq() > 1) v.normalize();
    const yaw = Math.atan2(this.camera.position.x - this.heroBody.position.x, this.camera.position.z - this.heroBody.position.z);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    return new THREE.Vector3(v.x * cos - v.z * sin, 0, v.x * sin + v.z * cos);
  }
  private swingArm(light: boolean) {
    if (!this.heroRig) return;
    const arm = this.heroRig.rightArm;
    const target = { r: light ? -1.7 : -2.2 };
    const from = { r: arm.rotation.x };
    new Tween(from, this.tweens).to(target, 70).easing(Easing.Quadratic.Out)
      .onUpdate(() => { arm.rotation.x = from.r; })
      .chain(new Tween(target, this.tweens).to({ r: 0 }, 130).easing(Easing.Quadratic.In).onUpdate(() => { arm.rotation.x = target.r; }))
      .start();
  }

  private strike(dmg: number, range: number, knock: number, heavy: boolean, aoe = false) {
    this.faceNearest(range + 8);
    if (aoe) this.hitRadius(this.heroPos(), range, dmg, knock, heavy);
    else this.hitCone(this.aimDir(), range, -0.35, dmg, knock, heavy);
    this.breakRocksNear(this.heroPos(), range * 0.8, heavy ? 35 : 18);
  }
  private hitRadius(origin: THREE.Vector3, range: number, dmg: number, knock: number, heavy: boolean) {
    let hitAny = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (this.horizDist(origin, this.enemyPos(e)) > range + 0.9) continue;
      this.landHit(e, dmg, knock, heavy, origin); hitAny = true;
    }
    if (hitAny) { this.hitstop = heavy ? 0.05 : 0.028; if (this.meta.settings.cameraShake) this.camShake = Math.max(this.camShake, heavy ? 0.22 : 0.1); playSfx(heavy ? 'heavy' : 'hit'); }
  }
  private hitCone(forward: THREE.Vector3, range: number, minDot: number, dmg: number, knock: number, heavy: boolean) {
    const origin = this.heroPos(); const fwd = forward.clone().normalize();
    let hitAny = false;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ep = this.enemyPos(e);
      const to = ep.clone().sub(origin); to.y = 0;
      const dist = to.length();
      if (dist > range + 0.9) continue;
      if (dist > 1.6 && to.clone().normalize().dot(fwd) < minDot) continue;
      this.landHit(e, dmg, knock, heavy, origin); hitAny = true;
    }
    if (hitAny) { this.hitstop = heavy ? 0.05 : 0.028; if (this.meta.settings.cameraShake) this.camShake = Math.max(this.camShake, heavy ? 0.22 : 0.1); playSfx(heavy ? 'heavy' : 'hit'); }
    else playSfx('whoosh', 1.1);
  }
  private landHit(e: Enemy, dmg: number, knock: number, heavy: boolean, from: THREE.Vector3) {
    const ep = this.enemyPos(e);
    const to = ep.clone().sub(from); to.y = 0;
    const kb = to.lengthSq() > 0.01 ? to.normalize() : this.facing.clone().normalize();
    if (e.shield > 0) {
      const chip = this.formId === 'tech' || this.formId === 'diamond' ? 999 : heavy ? 55 : 28;
      e.shield -= chip;
      if (e.shield <= 0) {
        e.shield = 0; const sh = e.mesh.getObjectByName('shield'); if (sh) sh.visible = false;
        this.floatText(ep, 'SHIELD BREAK', '#00e5ff'); this.applyDamage(e, dmg * 0.65, heavy);
      } else { this.floatText(ep, 'BLOCK', '#00e5ff'); e.hitFlash = 0.1; }
    } else this.applyDamage(e, dmg, heavy);
    e.body.velocity.x += kb.x * knock; e.body.velocity.z += kb.z * knock; e.body.velocity.y += heavy ? 4.5 : 2.2;
  }
  private applyDamage(e: Enemy, dmg: number, heavy: boolean) {
    if (!e.alive) return;
    const mult = (1 + Math.min(this.combo, 25) * 0.035) * this.dmgMult * (this.buffDmg > 0 ? 1.22 : 1);
    const final = Math.max(1, Math.round(dmg * mult));
    e.hp -= final; e.hitFlash = 0.14;
    this.combo += 1; this.comboTimer = 2.5;
    this.score += final * 2 + this.combo; this.currency += heavy ? 2 : 1;
    if (this.meta.settings.showDamage) this.floatText(this.enemyPos(e).add(new THREE.Vector3(0, 1.2, 0)), `${final}`, heavy ? '#ffe066' : '#fff');
    this.burst(this.enemyPos(e).add(new THREE.Vector3(0, 0.7, 0)), 0xffffff, 10, 5);
    if (e.hp <= 0) {
      e.alive = false; playSfx('kill');
      const bonus = e.kind === 'vilgax' ? 800 : e.kind === 'boss' ? 500 : e.kind === 'elite' ? 150 : 50;
      this.score += bonus; this.currency += e.kind === 'vilgax' ? 50 : 8;
      this.killFeed(`${this.form.name} eliminated ${e.name}`);
      this.burst(this.enemyPos(e), 0xd4af5a, 26, 8);
      const mesh = e.mesh; const s = { v: 1 };
      new Tween(s, this.tweens).to({ v: 0 }, 280).easing(Easing.Back.In)
        .onUpdate(() => mesh.scale.setScalar(Math.max(0.01, s.v)))
        .onComplete(() => { this.scene.remove(mesh); this.world.removeBody(e.body); }).start();
    }
    this.updateHUD();
  }

  private spawnProjectile(opts: {
    dmg: number; speed: number; color: number; aoe?: number; slow?: number;
    dir?: THREE.Vector3; home?: boolean; radius?: number; pierce?: number; life?: number; burn?: BurnZone['kind'];
  }) {
    const origin = this.heroPos(); origin.y += 1.05;
    let dir = opts.dir ? opts.dir.clone().setY(0).normalize() : this.aimDir();
    if (dir.lengthSq() < 0.0001) dir = new THREE.Vector3(0, 0, 1);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: opts.color }));
    mesh.position.copy(origin); this.scene.add(mesh);
    mesh.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), new THREE.MeshBasicMaterial({ color: opts.color, transparent: true, opacity: 0.35 })));
    this.projectiles.push({
      mesh, vel: dir.multiplyScalar(opts.speed), life: opts.life ?? 2.6, dmg: opts.dmg, fromPlayer: true,
      aoe: opts.aoe, slow: opts.slow, trail: true, home: opts.home ?? true, radius: opts.radius ?? 1.4, pierce: opts.pierce ?? 0, burn: opts.burn,
    });
  }

  private fireBeam(dir: THREE.Vector3, dmg: number, color: number, length: number) {
    const origin = this.heroPos(); origin.y += 1.15;
    const fwd = dir.clone().setY(0).normalize();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, length, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    mesh.position.copy(origin).add(fwd.clone().multiplyScalar(length / 2));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fwd);
    this.scene.add(mesh); this.beams.push({ mesh, life: 0.22 });
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ep = this.enemyPos(e); const to = ep.clone().sub(origin); to.y = 0;
      const proj = to.dot(fwd); if (proj < 0 || proj > length + 1) continue;
      const closest = origin.clone().add(fwd.clone().multiplyScalar(proj));
      if (this.horizDist(closest, ep) < 1.8) {
        if (e.shield > 0) { e.shield = 0; const sh = e.mesh.getObjectByName('shield'); if (sh) sh.visible = false; }
        this.applyDamage(e, dmg, true);
        e.body.velocity.x += fwd.x * 10; e.body.velocity.z += fwd.z * 10;
      }
    }
    this.breakRocksNear(origin.clone().add(fwd.clone().multiplyScalar(length * 0.5)), length * 0.4, dmg);
    playSfx('special', 1.2);
  }

  private lockNearest(maxDist = 18) {
    let best: Enemy | null = null; let bestD = maxDist;
    const p = this.heroPos();
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = this.horizDist(p, this.enemyPos(e));
      if (this.formId === 'beast') {
        if (d < maxDist && (!best || e.hp < best.hp)) best = e;
      } else if (d < bestD) { bestD = d; best = e; }
    }
    this.lockedTarget = best;
  }

  private burst(pos: THREE.Vector3, color: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
      mesh.position.copy(pos); this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.85, (Math.random() - 0.5) * speed), life: 0.4 + Math.random() * 0.35, maxLife: 0.65 });
    }
  }
  private ringBurst(pos: THREE.Vector3, color: number) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    ring.position.copy(pos); ring.position.y = 0.2; ring.rotation.x = -Math.PI / 2; this.scene.add(ring);
    const s = { r: 0.4, o: 0.9 };
    new Tween(s, this.tweens).to({ r: 6, o: 0 }, 400).easing(Easing.Quadratic.Out)
      .onUpdate(() => { ring.scale.setScalar(s.r / 0.4); (ring.material as THREE.MeshBasicMaterial).opacity = s.o; })
      .onComplete(() => this.scene.remove(ring)).start();
  }
  private floatText(pos: THREE.Vector3, text: string, color: string) {
    if (!this.meta.settings.showDamage && /^\d+$/.test(text)) return;
    const el = document.createElement('div'); el.className = 'dmg-float'; el.textContent = text; el.style.color = color;
    this.ui.root.appendChild(el);
    const start = performance.now();
    const update = () => {
      const t = (performance.now() - start) / 700;
      if (t >= 1) { el.remove(); return; }
      const p = pos.clone(); p.y += t * 1.5;
      const v = p.project(this.camera);
      el.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
      el.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
      el.style.opacity = String(1 - t);
      requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  }


  private nextWave() {
    this.wave += 1;
    this.waveSpawnLeft = 0;
    const isBoss = this.wave >= this.maxWaves && this.maxWaves < 99;
    const isMini = this.wave % 4 === 0 && !isBoss;
    if (isBoss) {
      this.banner(`${this.chapter.bossName || 'BOSS'} APPROACHES`);
      playSfx('wave');
      const kind: EnemyKind = this.chapterIdx >= 4 || this.chapter.mapId === 'flagship' ? 'vilgax' : 'boss';
      this.spawnEnemy(kind, this.chapter.bossName || 'BOSS');
      for (let i = 0; i < 2 + Math.floor(this.chapterIdx / 2); i++) this.spawnEnemy(Math.random() > 0.5 ? 'drone' : 'elite');
    } else if (isMini) {
      this.banner(`WAVE ${this.wave} · ELITE`);
      this.spawnEnemy('elite');
      this.waveSpawnLeft = 3 + this.wave;
      this.waveSpawnTimer = 0.3;
    } else {
      this.banner(`WAVE ${this.wave}`);
      playSfx('wave', 1.1);
      this.waveSpawnLeft = 3 + this.wave + Math.floor(this.chapterIdx / 2);
      this.waveSpawnTimer = 0.25;
    }
    // co-op ally assist burst
    if (this.coopAllies.length && this.wave > 1) {
      this.hitRadius(this.heroPos(), 6, 20 + this.coopAllies.length * 8, 8, true);
      this.toast('ALLY ASSIST!');
    }
    this.updateHUD();
  }

  private banner(text: string) {
    this.ui.waveBanner.textContent = text;
    this.ui.waveBanner.classList.add('show');
    setTimeout(() => this.ui.waveBanner.classList.remove('show'), 1700);
  }

  private spawnEnemy(kind: EnemyKind, name?: string) {
    const angle = Math.random() * Math.PI * 2;
    const r = 14 + Math.random() * 6;
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    const mesh = buildEnemyMesh(kind);
    mesh.position.set(x, kind === 'turret' ? 0 : 0.8, z);
    this.scene.add(mesh);
    let radius = 0.5, hp = 45, speed = 4.6, dmg = 8, mass = 2, label = name || 'Probe Drone';
    if (kind === 'turret') { radius = 0.6; hp = 60; speed = 0; dmg = 11; mass = 0; label = name || 'Gun Turret'; }
    else if (kind === 'elite') { radius = 0.75; hp = 130; speed = 3.9; dmg = 14; mass = 4; label = name || 'Shield Elite'; }
    else if (kind === 'boss') { radius = 1.25; hp = 480 + this.wave * 50 + this.chapterIdx * 80; speed = 3.3; dmg = 20; mass = 12; label = name || 'Boss'; }
    else if (kind === 'vilgax') { radius = 1.4; hp = 900 + this.chapterIdx * 120; speed = 3.6; dmg = 26; mass = 16; label = name || 'VILGAX'; }
    const scale = 1 + (this.wave - 1) * 0.1 + this.chapterIdx * 0.06;
    hp *= scale; dmg *= 1 + (this.wave - 1) * 0.07;
    const body = new Body({ mass, shape: new Sphere(radius), position: new Vec3(x, kind === 'turret' ? 0.5 : 1, z), fixedRotation: true, linearDamping: 0.4 });
    this.world.addBody(body);
    this.enemies.push({
      id: this.nextEnemyId++, kind, mesh, body, hp, maxHp: hp, speed, baseSpeed: speed, dmg,
      atkCd: kind === 'turret' ? 1.5 : kind === 'vilgax' ? 0.9 : 1.0,
      atkTimer: 0.4 + Math.random(), stunned: 0, fear: 0, freeze: 0,
      shield: kind === 'elite' ? 100 : 0, alive: true, hitFlash: 0, name: label,
    });
  }

  private clearEnemies() {
    for (const e of this.enemies) { this.scene.remove(e.mesh); this.world.removeBody(e.body); }
    this.enemies = [];
  }

  private updateHUD() {
    this.ui.hpFill.style.width = `${Math.max(0, (this.hp / this.maxHp) * 100)}%`;
    this.ui.energyFill.style.width = `${Math.max(0, (this.energy / this.maxEnergy) * 100)}%`;
    this.ui.scoreEl.textContent = `SCORE ${this.score}`;
    this.ui.waveEl.textContent = this.maxWaves >= 99 ? `WAVE ${this.wave}` : `WAVE ${this.wave}/${this.maxWaves}`;
    if (this.combo >= 2) { this.ui.comboEl.textContent = `${this.combo} HIT`; this.ui.comboEl.classList.add('show'); }
    else this.ui.comboEl.classList.remove('show');
    const setCd = (el: HTMLElement, t: number) => {
      if (t <= 0) { el.classList.remove('cd'); el.removeAttribute('data-cd'); }
      else { el.classList.add('cd'); el.setAttribute('data-cd', `${Math.ceil(t)}`); }
    };
    setCd(this.ui.btnS1, this.s1Timer); setCd(this.ui.btnS2, this.s2Timer);
    setCd(this.ui.btnUlt, this.ultTimer); setCd(this.ui.btnDodge, this.dodgeTimer);
  }

  private hurtPlayer(dmg: number, from: THREE.Vector3) {
    if (this.iFrames > 0 || this.phasing > 0) return;
    let taken = dmg;
    if (this.formId === 'ghost' || this.formId === 'bigchill') taken *= 0.7;
    if (this.formId === 'brute' || this.formId === 'diamond' || this.formId === 'humungousaur' || this.formId === 'waybig') taken *= 0.6;
    if (this.formId === 'bolt' && this.rolling > 0) taken *= 0.35;
    // co-op damage share
    if (this.coopAllies.length) taken *= Math.max(0.55, 1 - this.coopAllies.length * 0.08);
    this.hp -= taken; this.iFrames = 0.55;
    if (this.meta.settings.cameraShake) this.camShake = 0.35;
    playSfx('hurt'); this.burst(this.heroPos(), 0xff3355, 12, 5);
    const kb = this.heroPos().sub(from).setY(0);
    if (kb.lengthSq() > 0.01) { kb.normalize().multiplyScalar(10); this.heroBody.velocity.x += kb.x; this.heroBody.velocity.z += kb.z; }
    this.updateHUD();
    if (this.hp <= 0) { this.hp = 0; this.gameOver(); }
  }

  private onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h); this.composer.setSize(w, h);
    this.buildWheelSlots(); this.refreshWheelLocks();
  }

  private loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    this.tweens.update(performance.now());

    const motes = this.arena?.root.getObjectByName('motes') as THREE.Points | undefined;
    if (motes) {
      motes.rotation.y = this.elapsed * 0.02;
      const pos = motes.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + Math.sin(this.elapsed + i) * 0.002;
        if (y > 9) y = 0.5;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // hold range update
    if (this.holdingSkill > 0 && this.state === 'playing' && this.meta.settings.showRange) {
      this.updateRangePreview(this.holdingSkill as 1 | 2 | 3);
    }

    if (this.state === 'playing' || this.state === 'wheel') {
      this.updateGameplay(this.state === 'wheel' ? dt * 0.12 : dt);
    } else {
      const t = this.elapsed;
      this.camera.position.x = Math.sin(t * 0.25) * 13;
      this.camera.position.z = Math.cos(t * 0.25) * 13;
      this.camera.position.y = 9.5;
      this.camera.lookAt(0, 1.2, 0);
      if (this.heroRig) {
        this.heroRig.root.position.set(0, 0, 0);
        this.heroRig.root.rotation.y = t * 0.55;
        this.animateHero(dt, false);
      }
    }
    this.composer.render();
  };

  private updateGameplay(dt: number) {
    if (this.hitstop > 0) { this.hitstop -= dt; this.updateCamera(dt); return; }

    this.atkTimer = Math.max(0, this.atkTimer - dt);
    this.s1Timer = Math.max(0, this.s1Timer - dt);
    this.s2Timer = Math.max(0, this.s2Timer - dt);
    this.ultTimer = Math.max(0, this.ultTimer - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.iFrames = Math.max(0, this.iFrames - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.combo = 0;
    this.comboWindow = Math.max(0, this.comboWindow - dt);
    if (this.comboWindow <= 0) this.comboStep = 0;
    this.transformFx = Math.max(0, this.transformFx - dt);
    this.camShake = Math.max(0, this.camShake - dt * 1.8);
    this.buffSpeed = Math.max(0, this.buffSpeed - dt);
    this.buffDmg = Math.max(0, this.buffDmg - dt);
    if (this.buffDmg <= 0 && this.growBuff <= 0) this.dmgMult = 1;
    this.overdrive = Math.max(0, this.overdrive - dt);
    this.rolling = Math.max(0, this.rolling - dt);
    this.growBuff = Math.max(0, this.growBuff - dt);

    if (this.phasing > 0) {
      this.phasing -= dt;
      if (this.phasing <= 0) this.setHeroOpacity(this.formId === 'ghost' || this.formId === 'bigchill' ? 0.82 : 1);
    }

    if (this.formId === 'human') this.energy = Math.min(this.maxEnergy, this.energy + 16 * dt);
    else {
      this.energy = Math.max(0, this.energy - this.form.energyDrain * dt);
      if (this.energy <= 0) { this.energy = 0; this.swapForm('human'); this.banner('OMNITRIX TIMEOUT'); }
    }

    // hazards
    for (const h of this.arena.hazards) {
      const hp = h.mesh.position;
      if (this.horizDist(this.heroPos(), new THREE.Vector3(hp.x, 0, hp.z)) < 2.2) {
        if (h.type === 'lava') this.hurtPlayer(12 * dt, this.heroPos());
        if (h.type === 'void') { this.heroBody.velocity.x *= 1.02; this.hurtPlayer(8 * dt, this.heroPos()); }
      }
    }

    // burn zones
    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i]!;
      b.life -= dt;
      const mat = b.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.5, b.life * 0.15);
      b.mesh.rotation.z += dt * 0.5;
      // damage enemies
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (this.horizDist(new THREE.Vector3(b.mesh.position.x, 0, b.mesh.position.z), this.enemyPos(e)) < b.radius + 0.5) {
          this.applyDamage(e, b.dmgPerSec * dt, false);
          if (b.kind === 'ice') e.freeze = Math.max(e.freeze, 0.4);
          if (b.kind === 'goo') e.speed = Math.max(1.2, e.baseSpeed * 0.55);
        }
      }
      // player standing in own nuke is ok; enemy zones N/A
      if (b.life <= 0) { this.scene.remove(b.mesh); this.burns.splice(i, 1); }
    }

    const moving = this.state === 'playing';
    if (moving) {
      const wish = this.camRelativeMove();
      let speed = this.form.speed;
      if (this.buffSpeed > 0) speed *= 1.35;
      if (this.overdrive > 0) speed *= 1.5;
      if (this.growBuff > 0) speed *= 0.85;
      if (this.rolling > 0) speed *= 1.4;
      if (wish.lengthSq() > 0.01) {
        this.heroBody.velocity.x = wish.x * speed;
        this.heroBody.velocity.z = wish.z * speed;
        this.facing.copy(wish).normalize();
      } else if (this.rolling <= 0) {
        this.heroBody.velocity.x *= 0.85;
        this.heroBody.velocity.z *= 0.85;
      }
      this.lockNearest();
      if (this.overdrive > 0 && Math.floor(this.elapsed * 10) !== Math.floor((this.elapsed - dt) * 10)) {
        this.hitRadius(this.heroPos(), 2.6, this.form.lightDmg * 0.5 * dmgScale(this.meta, this.formId, 0), 4, false);
      }
      if (this.rolling > 0) {
        if (Math.floor(this.elapsed * 12) !== Math.floor((this.elapsed - dt) * 12)) {
          this.hitRadius(this.heroPos(), 2.8, this.form.lightDmg * 0.75 * dmgScale(this.meta, this.formId, 0), 10, true);
        }
        if (this.heroRig) this.heroRig.root.rotation.x += dt * 14;
      }
    }

    // Only lift briefly during flyer skills — no permanent float (was confusing "why go up?")
    if ((this.formId === 'flyer' || this.formId === 'bigchill') && this.hoverY > 0) {
      this.hoverY = Math.max(0, this.hoverY - dt * 1.6);
      const targetY = 0.5 + this.hoverY * 0.85;
      this.heroBody.velocity.y = (targetY - this.heroBody.position.y) * 12;
    } else {
      this.hoverY = 0;
    }

    if (moving && this.attackBuffer) { this.attackBuffer = 0; this.tryAttack(); }
    if (moving && (this.keys.has('j') || this.keys.has('z')) && this.atkTimer <= 0) this.tryAttack();

    this.world.fixedStep(1 / 60, dt);

    const hx = this.heroBody.position.x, hz = this.heroBody.position.z, br = 28;
    if (hx * hx + hz * hz > br * br) {
      const l = Math.sqrt(hx * hx + hz * hz);
      this.heroBody.position.x = (hx / l) * br;
      this.heroBody.position.z = (hz / l) * br;
    }
    if (this.heroBody.position.y < 0.5) {
      this.heroBody.position.y = 0.5;
      if (this.heroBody.velocity.y < 0) this.heroBody.velocity.y = 0;
    }

    if (this.heroRig) {
      const sc = this.growBuff > 0 ? 1.35 : 1;
      this.heroRig.root.position.set(this.heroBody.position.x, this.heroBody.position.y - this.form.radius, this.heroBody.position.z);
      if (this.rolling <= 0) {
        this.heroRig.root.rotation.x = 0; this.heroRig.root.rotation.z = 0;
        this.heroRig.root.rotation.y = Math.atan2(this.facing.x, this.facing.z);
      }
      const pulse = this.transformFx > 0 ? 1 + Math.sin((1 - this.transformFx) * Math.PI) * 0.4 : 1;
      this.heroRig.root.scale.setScalar(pulse * sc);
      this.animateHero(dt, moving && Math.abs(this.heroBody.velocity.x) + Math.abs(this.heroBody.velocity.z) > 1);
    }

    if (this.waveSpawnLeft > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        this.waveSpawnLeft--;
        const roll = Math.random();
        let kind: EnemyKind = 'drone';
        if (this.wave >= 2 && roll > 0.7) kind = 'turret';
        if (this.wave >= 3 && roll > 0.88) kind = 'elite';
        this.spawnEnemy(kind);
        this.waveSpawnTimer = Math.max(0.22, 0.65 - this.wave * 0.03);
      }
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]!; b.life -= dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.life * 5);
      if (b.life <= 0) { this.scene.remove(b.mesh); this.beams.splice(i, 1); }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!; p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt); p.vel.y -= 6 * dt;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) { this.scene.remove(p.mesh); this.particles.splice(i, 1); }
    }

    const alive = this.enemies.some((e) => e.alive);
    if (!alive && this.waveSpawnLeft <= 0 && this.state === 'playing') {
      this.waveClearDelay += dt;
      if (this.waveClearDelay > 1.15) {
        this.waveClearDelay = 0;
        this.score += 100 * this.wave;
        this.hp = Math.min(this.maxHp, this.hp + 14);
        if (this.wave >= this.maxWaves && this.maxWaves < 99) this.victory();
        else if (this.pvpTeams && this.wave >= this.maxWaves) this.victory();
        else this.nextWave();
      }
    } else this.waveClearDelay = 0;

    this.updateCamera(dt);
    this.updateHUD();
  }

  private animateHero(dt: number, running: boolean) {
    if (!this.heroRig) return;
    const t = this.elapsed;
    const spd = running ? 12.5 : 2.0;
    const amp = running ? 0.68 : 0.1;
    const swing = Math.sin(t * spd) * amp;
    this.heroRig.leftLeg.rotation.x = swing;
    this.heroRig.rightLeg.rotation.x = -swing;
    // Weight shift + torso
    this.heroRig.body.rotation.y = Math.sin(t * spd * 0.5) * (running ? 0.1 : 0.035);
    this.heroRig.body.rotation.z = Math.sin(t * spd) * (running ? 0.06 : 0.018);
    this.heroRig.body.position.y = Math.sin(t * spd * 2) * (running ? 0.07 : 0.038);
    if (this.atkTimer <= 0.05 && this.rolling <= 0) {
      this.heroRig.leftArm.rotation.x = -swing * 0.9;
      this.heroRig.rightArm.rotation.x = swing * 0.9;
      this.heroRig.leftArm.rotation.z = 0.14 + Math.sin(t * 2.1) * 0.05;
      this.heroRig.rightArm.rotation.z = -0.14 - Math.sin(t * 2.1) * 0.05;
    }
    if (this.heroRig.head) {
      let yaw = Math.sin(t * 1.2) * 0.14;
      let pitch = Math.sin(t * 0.85) * 0.05;
      if (this.lockedTarget) {
        const to = this.enemyPos(this.lockedTarget).sub(this.heroPos());
        yaw = THREE.MathUtils.clamp(
          Math.atan2(to.x, to.z) - this.heroRig.root.rotation.y,
          -0.6,
          0.6,
        );
        pitch = THREE.MathUtils.clamp(-to.y * 0.02, -0.22, 0.28);
      }
      this.heroRig.head.rotation.y = THREE.MathUtils.damp(this.heroRig.head.rotation.y, yaw, 7, dt);
      this.heroRig.head.rotation.x = THREE.MathUtils.damp(this.heroRig.head.rotation.x, pitch, 7, dt);
    }
    if (this.heroRig.wings) {
      const flap = Math.sin(t * 16) * 0.55;
      this.heroRig.wings[0]!.rotation.z = 0.45 + flap;
      this.heroRig.wings[1]!.rotation.z = -0.45 - flap;
      this.heroRig.wings[0]!.rotation.y = Math.sin(t * 8) * 0.08;
      this.heroRig.wings[1]!.rotation.y = -Math.sin(t * 8) * 0.08;
    }
    // Omnitrix / emissive pulse + flame flicker
    const pulse = 0.82 + Math.sin(t * 5.8) * 0.18;
    for (const g of this.heroRig.glowBits) {
      g.scale.setScalar(0.9 + pulse * 0.14);
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && 'emissiveIntensity' in mat) {
          if (mat.userData.baseEm == null) mat.userData.baseEm = mat.emissiveIntensity;
          mat.emissiveIntensity = (mat.userData.baseEm as number) * pulse;
        }
      });
    }
    // Heatblast flame / hair spikes / anim parts
    if (this.heroRig.animParts) {
      for (let i = 0; i < this.heroRig.animParts.length; i++) {
        const p = this.heroRig.animParts[i]!;
        const flicker = 0.9 + Math.sin(t * 18 + i * 1.7) * 0.12 + Math.sin(t * 31 + i) * 0.06;
        p.scale.y = flicker;
        p.rotation.z = Math.sin(t * 9 + i) * 0.08;
      }
    }
    // Four Arms secondary arms
    if (this.heroRig.extraArms) {
      for (let i = 0; i < this.heroRig.extraArms.length; i++) {
        const a = this.heroRig.extraArms[i]!;
        a.rotation.x =
          Math.sin(t * 2.3 + i * 1.4) * 0.18 + (running ? swing * 0.45 * (i % 2 ? 1 : -1) : 0);
        a.rotation.z = Math.sin(t * 1.6 + i) * 0.08;
      }
    }
    // Omnitrix watch spin when human
    if (this.heroRig.watch && this.formId === 'human') {
      this.heroRig.watch.rotation.z = Math.sin(t * 2) * 0.05;
    }
    // Follow omni light
    const ol = this.scene.getObjectByName('omniLight') as THREE.PointLight | undefined;
    if (ol && this.heroRig) {
      const hp = this.heroPos();
      ol.position.lerp(new THREE.Vector3(hp.x, hp.y + 1.2, hp.z), 1 - Math.pow(0.001, dt));
      ol.intensity = 0.4 + pulse * 0.35;
      ol.color.setHex(this.form.color);
    }
  }

  private updateEnemies(dt: number) {
    const playerPos = this.heroPos();
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.stunned = Math.max(0, e.stunned - dt);
      e.fear = Math.max(0, e.fear - dt);
      e.freeze = Math.max(0, e.freeze - dt);
      e.atkTimer = Math.max(0, e.atkTimer - dt);
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.freeze <= 0 && e.speed < e.baseSpeed) e.speed = Math.min(e.baseSpeed, e.speed + dt * 2);

      e.mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
          if (m?.emissive) m.emissiveIntensity = e.hitFlash > 0 ? 1.6 : e.freeze > 0 ? 0.9 : 0.45;
        }
      });
      e.mesh.position.set(e.body.position.x, Math.max(0, e.body.position.y - 0.5), e.body.position.z);
      if (e.stunned > 0 || e.freeze > 0) { e.body.velocity.x *= 0.85; e.body.velocity.z *= 0.85; continue; }

      let toPlayer = playerPos.clone().sub(e.mesh.position); toPlayer.y = 0;
      if (e.fear > 0) toPlayer.negate();
      const dist = Math.max(0.01, toPlayer.length());
      const dir = toPlayer.normalize();

      if (e.kind === 'turret') {
        e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
        if (e.atkTimer <= 0 && dist < 16 && e.fear <= 0) {
          e.atkTimer = e.atkCd;
          this.enemyShoot(e, playerPos.clone().sub(e.mesh.position).setY(0).normalize());
        }
      } else if (e.kind === 'boss' || e.kind === 'vilgax') {
        e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
        const ring = e.mesh.getObjectByName('bossRing');
        if (ring) ring.rotation.z += dt * 2.2;
        if (dist > 3.2) { e.body.velocity.x = dir.x * e.speed; e.body.velocity.z = dir.z * e.speed; }
        else { e.body.velocity.x *= 0.8; e.body.velocity.z *= 0.8; }
        if (e.atkTimer <= 0 && e.fear <= 0) {
          e.atkTimer = e.atkCd;
          if (Math.random() > 0.35) {
            const shotDir = playerPos.clone().sub(e.mesh.position).setY(0).normalize();
            this.enemyShoot(e, shotDir, 0xff2244, 13);
            this.enemyShoot(e, shotDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.28), 0xff2244, 13);
          } else if (dist < 5) { this.hurtPlayer(e.dmg * 1.35, e.mesh.position); this.burst(e.mesh.position, 0xff3355, 14, 6); }
        }
        if (dist < 2.3) this.hurtPlayer(e.dmg * dt * 0.45, e.mesh.position);
      } else {
        e.mesh.lookAt(playerPos.x, e.mesh.position.y, playerPos.z);
        const stop = e.kind === 'elite' ? 2.0 : 1.5;
        if (dist > stop) {
          e.body.velocity.x = dir.x * e.speed * (e.fear > 0 ? 1.2 : 1);
          e.body.velocity.z = dir.z * e.speed * (e.fear > 0 ? 1.2 : 1);
        } else if (e.fear <= 0) {
          e.body.velocity.x *= 0.7; e.body.velocity.z *= 0.7;
          if (e.atkTimer <= 0) { e.atkTimer = e.atkCd; this.hurtPlayer(e.dmg, e.mesh.position); playSfx('hit', 0.8); }
        }
      }
      if (e.kind === 'elite') {
        const sh = e.mesh.getObjectByName('shield');
        if (sh) { sh.rotation.y += dt * 2; sh.visible = e.shield > 0; }
      }
    }
  }

  private enemyShoot(e: Enemy, dir: THREE.Vector3, color = 0xffaa00, speed = 14) {
    const origin = e.mesh.position.clone(); origin.y += 0.8;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(origin); this.scene.add(mesh);
    this.projectiles.push({ mesh, vel: dir.clone().normalize().multiplyScalar(speed), life: 3, dmg: e.dmg, fromPlayer: false, radius: 1.1, home: false });
    playSfx('whoosh', 0.8);
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      p.life -= dt;
      if (p.fromPlayer && p.home) {
        let best: Enemy | null = null; let bestD = 10;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = this.horizDist(p.mesh.position, this.enemyPos(e));
          if (d < bestD) { bestD = d; best = e; }
        }
        if (best) {
          const desired = this.enemyPos(best).sub(p.mesh.position); desired.y = 0;
          if (desired.lengthSq() > 0.0001) {
            desired.normalize();
            const speed = p.vel.length() || 16;
            const cur = p.vel.clone().setY(0);
            if (cur.lengthSq() < 0.0001) cur.copy(desired); else cur.normalize();
            const steered = cur.lerp(desired, Math.min(1, 8 * dt)).normalize().multiplyScalar(speed);
            p.vel.x = steered.x; p.vel.z = steered.z;
          }
        }
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.position.y = Math.max(0.35, p.mesh.position.y);

      let hit = false;
      if (p.fromPlayer) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (this.horizDist(p.mesh.position, this.enemyPos(e)) > (p.radius || 1.4) + 0.55) continue;
          this.landHit(e, p.dmg, 6, false, p.mesh.position);
          if (p.slow) e.speed = Math.max(1.4, e.speed * 0.65);
          if (p.burn) this.addBurn(p.mesh.position.clone(), p.aoe || 2, p.burn === 'nuke' ? 4 : 3, p.dmg * 0.25, p.burn);
          if (p.aoe && p.aoe > 0) {
            for (const o of this.enemies) {
              if (!o.alive || o === e) continue;
              if (this.horizDist(p.mesh.position, this.enemyPos(o)) < p.aoe + 0.8) this.landHit(o, p.dmg * 0.6, 5, false, p.mesh.position);
            }
            this.burst(p.mesh.position, 0xff8844, 14, 5);
          }
          this.breakRocksNear(p.mesh.position, 2.5, p.dmg * 0.5);
          if (p.pierce && p.pierce > 0) p.pierce -= 1;
          else hit = true;
          break;
        }
      } else if (this.horizDist(p.mesh.position, this.heroPos()) < (p.radius || 1) + 0.5) {
        this.hurtPlayer(p.dmg, p.mesh.position); hit = true;
      }
      if (hit || p.life <= 0 || Math.abs(p.mesh.position.x) > 40 || Math.abs(p.mesh.position.z) > 40) {
        this.scene.remove(p.mesh); this.projectiles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    const target = this.heroPos();
    const camOffset = new THREE.Vector3(0, 11 + (this.growBuff > 0 ? 2 : 0), 12);
    camOffset.x += this.facing.x * 1.4; camOffset.z += this.facing.z * 1.4;
    this.camera.position.lerp(target.clone().add(camOffset), 1 - Math.pow(0.001, dt));
    const look = target.clone(); look.y += 1.2;
    if (this.camShake > 0 && this.meta.settings.cameraShake) {
      look.x += (Math.random() - 0.5) * this.camShake * 1.2;
      look.y += (Math.random() - 0.5) * this.camShake * 0.8;
      this.camera.position.x += (Math.random() - 0.5) * this.camShake * 0.6;
    }
    this.camera.lookAt(look);
  }
}
