// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical view over a 2560x1600 world; the camera follows the
// player, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Fixed geography, shared by the world generator and the renderer. */
export const LAKE = { x: 1950, y: 380, rx: 330, ry: 195 };
export const FORESTS = [
  { x: 520, y: 480, rx: 430, ry: 300 },
  { x: 2050, y: 1150, rx: 380, ry: 280 },
];
export const ROCK_ZONE = { x: 350, y: 1250, rx: 300, ry: 220 };
export const RUINS = { x: 2250, y: 1300 };
export const SPAWN = { x: 1280, y: 820 };

/** A full day: 100 s of daylight, then 70 s of night. Seven nights to win. */
export const DAY_LENGTH = 100;
export const NIGHT_LENGTH = 70;
export const NIGHTS_TO_WIN = 7;

export const PLAYER = {
  radius: 16,
  walkSpeed: 175,
  sprintSpeed: 285,
  gatherRange: 78,
  attackRange: 64,
  attackArc: 1.9,
  swingSeconds: 0.34,
  gatherSecondsHands: 0.95,
  gatherSecondsTool: 0.5,
};

export const STATS = {
  maxHp: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  hungerPerSecond: 100 / 260,
  warmthDrainNight: 3.5,
  warmthNearFire: 14,
  warmthRecoverDay: 6,
  staminaDrainSprint: 22,
  staminaRegen: 14,
  starveHpPerSecond: 3,
  coldHpPerSecond: 2,
  coldThreshold: 25,
};

/** Light: how far a campfire keeps the dark (and the beasts) out. */
export const FIRE = { lightRadius: 260, safeRadius: 225, burnRadius: 150, burnDps: 3 };

/** Recipes: id -> what it costs, what it does, and how the player makes it.
 *  place: true means the craft enters build-ghost mode instead of going to
 *  the inventory. needsWorkbench: true means a workbench must stand first. */
export const RECIPES = {
  axe: { name: 'Stone Axe', kind: 'tool', cost: { wood: 3, stone: 2 }, desc: 'Chop 3x faster, hit beasts for 20' },
  pickaxe: { name: 'Stone Pick', kind: 'tool', cost: { wood: 3, stone: 3 }, desc: 'Mine 3x faster' },
  campfire: { name: 'Campfire', kind: 'place', cost: { wood: 5, stone: 3 }, desc: 'Light + warmth. Beasts keep their distance' },
  workbench: { name: 'Workbench', kind: 'place', cost: { wood: 6, stone: 4 }, desc: 'Unlocks walls, spikes and torches' },
  wall: { name: 'Wood Wall', kind: 'place', cost: { wood: 4 }, needsWorkbench: true, desc: 'HP 60. Beasts chew through it' },
  spike: { name: 'Spike Trap', kind: 'place', cost: { wood: 3, stone: 2 }, needsWorkbench: true, desc: '15 damage to anything that steps on it' },
  torch: { name: 'Torch', kind: 'tool', cost: { wood: 1, flint: 1 }, needsWorkbench: true, desc: 'Carry light. Halves the cold at night' },
  bandage: { name: 'Bandage', kind: 'use', cost: { berry: 2, flint: 1 }, desc: 'Press Q to heal 35 HP' },
};

/** Number-key order in the craft panel and build bar. */
export const RECIPE_ORDER = ['axe', 'pickaxe', 'campfire', 'workbench', 'wall', 'spike', 'torch', 'bandage'];

export const NODE = {
  tree: { hp: 4, yield: { wood: 2 }, toolYield: { wood: 3 }, radius: 24 },
  rock: { hp: 5, yield: { stone: 2 }, toolYield: { stone: 3 }, radius: 24 },
  bush: { hp: 3, yield: { berry: 2 }, toolYield: { berry: 2 }, radius: 20 },
  flint: { hp: 2, yield: { flint: 1 }, toolYield: { flint: 1 }, radius: 16 },
};

export const BEAST = {
  baseHp: 30,
  hpPerNight: 5,
  baseSpeed: 96,
  speedPerNight: 4,
  biteDamage: 10,
  biteCooldown: 1.0,
  chewDps: 6,
  fireFearSeconds: 6,
};

export const PALETTE = {
  grass: '#5d7a3f',
  grassDark: '#4c6a35',
  grassLight: '#6d8a4a',
  forestFloor: '#47632f',
  rockGround: '#6e6a5e',
  sand: '#a08b62',
  water: '#2e6f8e',
  waterDeep: '#245a75',
  treeTrunk: '#5a3d24',
  pine: '#2e5d33',
  pineLight: '#3a7340',
  rock: '#8a8d94',
  rockDark: '#6e7178',
  berry: '#c94f5e',
  flint: '#3d3a38',
  ruin: '#9a938a',
  playerCloak: '#c96a2e',
  playerHood: '#8a4a1e',
  playerSkin: '#e8b98a',
  beast: '#23202b',
  beastEye: '#ff5340',
  crow: '#17161c',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e8481c',
  hudBg: 'rgba(12, 14, 10, 0.72)',
  hudBorder: 'rgba(232, 163, 61, 0.55)',
  gold: '#e8a33d',
  text: '#f2ead8',
  muted: '#b9b09a',
  danger: '#ff5340',
  ok: '#7ec850',
  night: 'rgba(5, 8, 22, 0.82)',
  dusk: 'rgba(40, 16, 40, 0.45)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
