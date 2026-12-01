// Ember Hollow — tuning numbers in one place. Every value here is a game-feel
// choice: how fast hunger bites, how long a day lasts, what a campfire costs.
// Nothing in this file draws or listens; it only names the constants the
// world, the renderer and the screenshot stager all agree on.
export const WORLD = {
  width: 2600,
  height: 1900,
  // One full day (dawn to dawn) in seconds of play.
  dayLength: 150,
  // Fraction of the day that is night: dusk starts here, dawn ends the cycle.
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
  // Hunger lost per second while awake; a full belly lasts about four minutes.
  hungerDrain: 0.42,
  // Health regained per second while standing in a campfire's warmth.
  firesideHeal: 2.5,
  // Health lost per second while starving or freezing.
  starveHurt: 3,
  freezeHurt: 4,
  // How far a swing or a gather reaches, in pixels.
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
  // Seconds a harvest takes while the button is held down.
  harvestSeconds: 0.9,
};

// What each build costs, and what it gives back.
export const BUILD = {
  campfire: { wood: 5, stone: 3, light: 260, warmth: 320 },
  shelter: { wood: 8, fiber: 4, light: 0, warmth: 200 },
  torch: { wood: 2, fiber: 1, light: 150, warmth: 0 },
};

// The price alone, kept apart from light and warmth above.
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
  // Wolves appear once night falls, never more than this many at once.
  maxPack: 4,
  // How far away a wolf notices the player and starts hunting.
  smellRange: 620,
  // A wolf gives up and slinks off past this distance from the player.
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
