// Ember Hollow — the tuning table. Every number that shapes how the
// hollow feels lives here: how quickly hunger gnaws, how long a day
// lasts, what a campfire costs to raise. Nothing in this module draws a
// pixel or listens for a key; it only gives the world, the painter and
// the screenshot stager one shared set of constants to agree on.

export const WORLD = {
  // The hollow's size in world pixels.
  width: 2600,
  height: 1900,
  // Seconds of play from one dawn to the next.
  dayLength: 150,
  // Where dusk begins, where true night begins, and where dawn ends
  // the cycle — all as fractions of the day.
  duskAt: 0.55,
  nightAt: 0.65,
  dawnAt: 0.95,
};

export const PLAYER = {
  radius: 16,
  // Pixels per second on foot.
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  // Hunger lost each second awake; a full belly lasts about four minutes.
  hungerDrain: 0.42,
  // Health regained each second while standing in a campfire's warmth.
  firesideHeal: 2.5,
  // Health lost each second while starving, and while freezing.
  starveHurt: 3,
  freezeHurt: 4,
  // How far a swing or a harvest reaches, in pixels.
  reach: 78,
  // How long one swing lasts, in seconds.
  swingSeconds: 0.28,
  // Seconds of grace after a bite before the next one can land.
  hurtCooldown: 0.8,
};

export const GATHER = {
  // What one harvest of each kind yields.
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  grassFiber: 2,
  mushroomFood: 2,
  // Seconds a harvest takes while the gather key is held down.
  harvestSeconds: 0.9,
};

// What each build costs, and the light and warmth it gives back.
export const BUILD = {
  campfire: { wood: 5, stone: 3, light: 260, warmth: 320 },
  shelter: { wood: 8, fiber: 4, light: 0, warmth: 200 },
  torch: { wood: 2, fiber: 1, light: 150, warmth: 0 },
};

// The price alone, apart from the light and warmth above, for the
// affordability check and the "need X more" message.
export const BUILD_COST = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, fiber: 4 },
  torch: { wood: 2, fiber: 1 },
};

export const WOLF = {
  radius: 15,
  speed: 165,
  // Swings it takes to drive one off.
  health: 3,
  // Health one bite takes, and the pause between its bites.
  bite: 9,
  biteCooldown: 1.4,
  // Wolves only appear once night falls, never more than this many at once.
  maxPack: 4,
  // How far away a wolf notices the wanderer and starts hunting.
  smellRange: 620,
  // Past this distance from the wanderer a wolf gives up and slinks off.
  loseRange: 900,
};

export const SCORE = {
  perDay: 100,
  perGather: 5,
  perBuild: 20,
  perWolf: 25,
  perStew: 15,
};

// One fixed simulation step, in seconds.
export const STEP = 1 / 60;

// Where the best run (in days survived) is kept between visits.
export const BEST_KEY = 'ember-hollow-best-days';
