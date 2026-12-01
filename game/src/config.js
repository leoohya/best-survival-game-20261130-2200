// Ember Hollow — the tuning board. Every number that shapes how the
// hollow plays lives in this one module: how fast hunger gnaws, how
// long a day runs, what a campfire costs to raise. Nothing here paints
// a pixel or listens for a keypress; it only hands the world, the
// painter and the screenshot stager one shared bundle of numbers they
// can all agree on.

export const WORLD = {
  width: 2600,
  height: 1900,
  dayLength: 150,
  duskAt: 0.55,
  nightAt: 0.65,
  dawnAt: 0.95,
};

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrain: 0.42,
  firesideHeal: 2.5,
  starveHurt: 3,
  freezeHurt: 4,
  reach: 78,
  swingSeconds: 0.28,
  hurtCooldown: 0.8,
};

export const GATHER = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  grassFiber: 2,
  mushroomFood: 2,
  harvestSeconds: 0.9,
};

export const BUILD = {
  campfire: { wood: 5, stone: 3, light: 260, warmth: 320 },
  shelter: { wood: 8, fiber: 4, light: 0, warmth: 200 },
  torch: { wood: 2, fiber: 1, light: 150, warmth: 0 },
};

export const BUILD_COST = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, fiber: 4 },
  torch: { wood: 2, fiber: 1 },
};

export const WOLF = {
  radius: 15,
  speed: 165,
  health: 3,
  bite: 9,
  biteCooldown: 1.4,
  maxPack: 4,
  smellRange: 620,
  loseRange: 900,
};

export const SCORE = {
  perDay: 100,
  perGather: 5,
  perBuild: 20,
  perWolf: 25,
  perStew: 15,
};

export const STEP = 1 / 60;

export const BEST_KEY = 'ember-hollow-best-days';
