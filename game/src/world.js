// Ember Hollow's rules and state, with no drawing and no browser
// anywhere in it: the wanderer, the hollow's trees, rocks, bushes and
// mushrooms, the wolves that hunt after dark, campfires and shelters,
// hunger, warmth and the turning of day into night. step() moves one
// fixed step forward and hands back what happened as bit flags, so the
// caller can play sounds and announce things without the world ever
// knowing about screens. Nothing here allocates once createWorld has
// returned.
import { BUILD, BUILD_COST, GATHER, PLAYER, SCORE, WOLF, WORLD } from './config.js';
import { randomInt } from './random.js';

// What one step can report, as bits that combine with |.
export const EVENT_HURT = 1;
export const EVENT_GATHER = 2;
export const EVENT_WOLF_DOWN = 4;
export const EVENT_DAY = 8;
export const EVENT_OVER = 16;
export const EVENT_BUILD = 32;
export const EVENT_STEW = 64;
export const EVENT_SLEEP = 128;
export const EVENT_HOWL = 256;

// The kinds of thing that can be harvested.
export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';
export const KIND_SHROOM = 'shroom';

// How many of each resource the hollow begins with.
const START_COUNTS = { tree: 40, rock: 22, bush: 20, grass: 34, shroom: 16 };
// Nothing grows this close to the wanderer's starting point.
const CLEAR_RADIUS = 170;

function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampTo(value, low, high) {
  const floored = Math.max(low, value);
  return Math.min(high, floored);
}

export function createWorld(random) {
  const hero = {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facing: -Math.PI / 2,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    hasTorch: false,
    swinging: 0,
    swingAngle: 0,
    hurtCooldown: 0,
    harvestProgress: 0,
    harvestTarget: null,
  };
  const pack = { wood: 0, stone: 0, berry: 0, fiber: 0, shroom: 0 };
  const resources = [];
  const decor = [];
  const structures = [];
  const wolves = [];
  for (let i = 0; i < WOLF.maxPack; i += 1) {
    const phase = random() * Math.PI * 2;
    wolves.push({ active: false, x: 0, y: 0, health: WOLF.health, biteTimer: 0, phase });
  }
  const state = {
    player: hero,
    inventory: pack,
    resources,
    decor,
    structures,
    wolves,
    day: 1,
    time: 0.08,
    score: 0,
    gathered: 0,
    built: 0,
    wolvesBeaten: 0,
    stewsCooked: 0,
    nightsSlept: 0,
    message: '',
    messageTimer: 0,
    wolfTimer: 6,
    elapsed: 0,
    over: false,
  };

  // Flash a toast line for a few seconds.
  function say(text) {
    state.message = text;
    state.messageTimer = 3.2;
  }

  // Take a bite out of the wanderer's health; end the run if it runs
  // out. Returns the event flags with EVENT_OVER added when the run ends.
  function damageHero(amount, events) {
    hero.health -= amount;
    if (hero.health > 0) {
      return events;
    }
    hero.health = 0;
    state.over = true;
    return events | EVENT_OVER;
  }

  // Scatter the harvestable resources and the decoration, leaving the
  // centre open so the wanderer never wakes up inside a tree.
  function scatter() {
    resources.length = 0;
    const kinds = Object.keys(START_COUNTS);
    for (const kind of kinds) {
      const count = START_COUNTS[kind];
      for (let i = 0; i < count; i += 1) {
        let x = 0;
        let y = 0;
        for (let attempt = 0; attempt < 12; attempt += 1) {
          x = 60 + random() * (WORLD.width - 120);
          y = 60 + random() * (WORLD.height - 120);
          const clear = distanceBetween(x, y, WORLD.width / 2, WORLD.height / 2);
          if (clear > CLEAR_RADIUS) {
            break;
          }
        }
        const hearty = kind === KIND_TREE || kind === KIND_ROCK;
        const amount = hearty ? 3 : 2;
        const sway = random() * Math.PI * 2;
        resources.push({ kind, x, y, amount, sway });
      }
    }
    decor.length = 0;
    for (let i = 0; i < 160; i += 1) {
      const flower = random() < 0.5;
      decor.push({
        kind: flower ? 'flower' : 'tuft',
        x: 40 + random() * (WORLD.width - 80),
        y: 40 + random() * (WORLD.height - 80),
        hue: random(),
      });
    }
    const pondA = { kind: 'pond', x: WORLD.width * 0.78, y: WORLD.height * 0.24, hue: 0, radius: 150 };
    const pondB = { kind: 'pond', x: WORLD.width * 0.2, y: WORLD.height * 0.78, hue: 0, radius: 110 };
    decor.push(pondA);
    decor.push(pondB);
  }

  // Back to the first morning: fresh wanderer, empty pack, fresh hollow.
  function reset() {
    hero.x = WORLD.width / 2;
    hero.y = WORLD.height / 2;
    hero.facing = -Math.PI / 2;
    hero.health = PLAYER.maxHealth;
    hero.hunger = PLAYER.maxHunger;
    hero.warmth = PLAYER.maxWarmth;
    hero.hasTorch = false;
    hero.swinging = 0;
    hero.hurtCooldown = 0;
    hero.harvestProgress = 0;
    hero.harvestTarget = null;
    pack.wood = 0;
    pack.stone = 0;
    pack.berry = 0;
    pack.fiber = 0;
    pack.shroom = 0;
    structures.length = 0;
    for (const wolf of wolves) {
      wolf.active = false;
    }
    state.day = 1;
    state.time = 0.08;
    state.score = 0;
    state.gathered = 0;
    state.built = 0;
    state.wolvesBeaten = 0;
    state.stewsCooked = 0;
    state.nightsSlept = 0;
    state.message = '';
    state.messageTimer = 0;
    state.wolfTimer = 6;
    state.over = false;
    scatter();
  }

  // 1 in full daylight, 0 in deep night, easing through dusk and dawn.
  function daylight() {
    const t = state.time;
    if (t < WORLD.duskAt) {
      return 1;
    }
    if (t < WORLD.nightAt) {
      const span = WORLD.nightAt - WORLD.duskAt;
      return 1 - (t - WORLD.duskAt) / span;
    }
    if (t < WORLD.dawnAt) {
      return 0;
    }
    return (t - WORLD.dawnAt) / (1 - WORLD.dawnAt);
  }

  function isNight() {
    const afterDusk = state.time >= WORLD.nightAt;
    return afterDusk && state.time < WORLD.dawnAt;
  }

  // The nearest structure of a kind, and how far away it stands; the
  // distance is Infinity when there is none, so callers can compare
  // without a null check on the distance itself.
  function closestOfKind(kind) {
    let best = null;
    let bestGap = Infinity;
    for (const structure of structures) {
      if (structure.kind !== kind) {
        continue;
      }
      const gap = distanceBetween(hero.x, hero.y, structure.x, structure.y);
      if (gap < bestGap) {
        bestGap = gap;
        best = structure;
      }
    }
    return { structure: best, distance: bestGap };
  }

  function nearestFire() {
    return closestOfKind('campfire');
  }

  function nearestShelter() {
    return closestOfKind('shelter');
  }

  function nearestResource() {
    let best = null;
    let bestGap = Infinity;
    for (const resource of resources) {
      const gap = distanceBetween(hero.x, hero.y, resource.x, resource.y);
      if (gap < bestGap) {
        bestGap = gap;
        best = resource;
      }
    }
    return { resource: best, distance: bestGap };
  }

  function yieldOf(resource) {
    if (resource.kind === KIND_TREE) {
      return { wood: GATHER.treeWood };
    }
    if (resource.kind === KIND_ROCK) {
      return { stone: GATHER.rockStone };
    }
    if (resource.kind === KIND_BUSH) {
      return { berry: GATHER.bushBerries };
    }
    if (resource.kind === KIND_GRASS) {
      return { fiber: GATHER.grassFiber };
    }
    return { shroom: GATHER.mushroomFood };
  }

  function collect(resource) {
    const gain = yieldOf(resource);
    for (const key of Object.keys(gain)) {
      pack[key] += gain[key];
    }
    state.gathered += 1;
    state.score += SCORE.perGather;
    resource.amount -= 1;
    if (resource.amount <= 0) {
      resources.splice(resources.indexOf(resource), 1);
    }
  }

  // A swing in the direction `angle`: any wolf inside reach and inside
  // the arc takes a hit, and one driven off leaves a fiber pelt behind.
  function swingAt(angle) {
    if (hero.swinging > 0) {
      return 0;
    }
    hero.swinging = PLAYER.swingSeconds;
    hero.swingAngle = angle;
    hero.facing = angle;
    let events = 0;
    for (const wolf of wolves) {
      if (!wolf.active) {
        continue;
      }
      const gap = distanceBetween(hero.x, hero.y, wolf.x, wolf.y);
      if (gap > PLAYER.reach + WOLF.radius) {
        continue;
      }
      const toWolf = Math.atan2(wolf.y - hero.y, wolf.x - hero.x);
      let diff = Math.abs(toWolf - angle);
      if (diff > Math.PI) {
        diff = Math.PI * 2 - diff;
      }
      if (diff > 1.1) {
        continue;
      }
      wolf.health -= 1;
      if (wolf.health <= 0) {
        wolf.active = false;
        pack.fiber += 2;
        state.wolvesBeaten += 1;
        state.score += SCORE.perWolf;
        events |= EVENT_WOLF_DOWN;
        say('Wolf driven off — +2 fiber pelt.');
      }
    }
    return events;
  }

  function eatBerry() {
    if (pack.berry <= 0) {
      say('No berries — gather some from a bush (hold E).');
      return false;
    }
    pack.berry -= 1;
    hero.hunger = Math.min(PLAYER.maxHunger, hero.hunger + 18);
    hero.health = Math.min(PLAYER.maxHealth, hero.health + 2);
    say('Ate a berry. Hunger +18.');
    return true;
  }

  function canAfford(cost) {
    const keys = Object.keys(cost);
    return keys.every((key) => pack[key] >= cost[key]);
  }

  function pay(cost) {
    for (const key of Object.keys(cost)) {
      pack[key] -= cost[key];
    }
  }

  function build(kind) {
    const cost = BUILD_COST[kind];
    const names = { campfire: 'Campfire', shelter: 'Shelter', torch: 'Torch' };
    if (kind === 'torch' && hero.hasTorch) {
      say('Already carrying a torch.');
      return 0;
    }
    if (!canAfford(cost)) {
      const short = Object.keys(cost)
        .filter((key) => pack[key] < cost[key])
        .map((key) => `${cost[key] - pack[key]} ${key}`)
        .join(', ');
      const label = names[kind].toLowerCase();
      say(`Need ${short} more for a ${label}.`);
      return 0;
    }
    pay(cost);
    if (kind === 'torch') {
      hero.hasTorch = true;
      state.built += 1;
      state.score += SCORE.perBuild;
      say('Torch lit — the dark shrinks back.');
      return EVENT_BUILD;
    }
    const angle = hero.facing;
    const offset = 64;
    const placeX = clampTo(hero.x + Math.cos(angle) * offset, 40, WORLD.width - 40);
    const placeY = clampTo(hero.y + Math.sin(angle) * offset, 40, WORLD.height - 40);
    const flame = random() * Math.PI * 2;
    structures.push({ kind, x: placeX, y: placeY, lit: true, flame });
    state.built += 1;
    state.score += SCORE.perBuild;
    if (kind === 'campfire') {
      say('Campfire built — warmth, light, and a place to cook (F).');
    } else {
      say('Shelter built — sleep through the night here (F).');
    }
    return EVENT_BUILD;
  }

  // F near a campfire cooks a stew; F near a shelter at night sleeps
  // till dawn.
  function useNearby() {
    const shelter = nearestShelter();
    const shelterClose = shelter.structure !== null && shelter.distance < BUILD.shelter.warmth;
    if (isNight() && shelterClose) {
      state.day += 1;
      state.time = 0.02;
      hero.health = Math.min(PLAYER.maxHealth, hero.health + 30);
      hero.hunger = Math.max(0, hero.hunger - 20);
      hero.warmth = PLAYER.maxWarmth;
      for (const wolf of wolves) {
        wolf.active = false;
      }
      state.nightsSlept += 1;
      state.score += SCORE.perDay;
      sproutAtDawn();
      say(`Dawn of day ${state.day}. Slept well — health +30.`);
      return EVENT_SLEEP | EVENT_DAY;
    }
    const fire = nearestFire();
    const fireClose = fire.structure !== null && fire.distance < BUILD.campfire.warmth;
    if (fireClose) {
      const canCook = pack.berry >= 2 && pack.shroom >= 1;
      if (canCook) {
        pack.berry -= 2;
        pack.shroom -= 1;
        hero.hunger = Math.min(PLAYER.maxHunger, hero.hunger + 60);
        hero.health = Math.min(PLAYER.maxHealth, hero.health + 12);
        state.stewsCooked += 1;
        state.score += SCORE.perStew;
        say('Hearty stew! Hunger +60, health +12.');
        return EVENT_STEW;
      }
      say('Stew needs 2 berries + 1 mushroom — cook at the fire.');
      return 0;
    }
    if (shelterClose) {
      say('Shelter is for sleeping — come back after dark.');
      return 0;
    }
    say('Nothing to use here — stand by a campfire or shelter and press F.');
    return 0;
  }

  // A new morning brings a few fresh resources into the hollow.
  function sproutAtDawn() {
    const kinds = [KIND_TREE, KIND_BUSH, KIND_GRASS, KIND_SHROOM, KIND_ROCK];
    for (let i = 0; i < 6; i += 1) {
      const picked = randomInt(random, 0, kinds.length - 1);
      const kind = kinds[picked];
      const hearty = kind === KIND_TREE || kind === KIND_ROCK;
      const amount = hearty ? 3 : 2;
      resources.push({
        kind,
        x: 60 + random() * (WORLD.width - 120),
        y: 60 + random() * (WORLD.height - 120),
        amount,
        sway: random() * Math.PI * 2,
      });
    }
  }

  // Wake one sleeping wolf at a random bearing from the wanderer.
  function releaseWolf() {
    for (const wolf of wolves) {
      if (wolf.active) {
        continue;
      }
      const angle = random() * Math.PI * 2;
      const range = WOLF.smellRange * (0.7 + random() * 0.3);
      wolf.x = clampTo(hero.x + Math.cos(angle) * range, 40, WORLD.width - 40);
      wolf.y = clampTo(hero.y + Math.sin(angle) * range, 40, WORLD.height - 40);
      wolf.health = WOLF.health;
      wolf.biteTimer = 0;
      wolf.active = true;
      return true;
    }
    return false;
  }

  // One step of the pack: spawn on a timer at night, give up past the
  // lose range, circle a campfire's edge instead of charging through
  // it, and otherwise hunt the wanderer and bite when close.
  function advanceWolves(dt, events) {
    let flags = events;
    if (isNight()) {
      state.wolfTimer -= dt;
      if (state.wolfTimer <= 0) {
        const released = releaseWolf();
        if (released) {
          flags |= EVENT_HOWL;
        }
        state.wolfTimer = 9 + random() * 7;
      }
    }
    for (const wolf of wolves) {
      if (!wolf.active) {
        continue;
      }
      wolf.phase += dt * 6;
      const gap = distanceBetween(hero.x, hero.y, wolf.x, wolf.y);
      if (gap > WOLF.loseRange) {
        wolf.active = false;
        continue;
      }
      const fire = nearestFire();
      const fireGap = fire.structure === null
        ? Infinity
        : distanceBetween(wolf.x, wolf.y, fire.structure.x, fire.structure.y);
      const circling = fireGap < BUILD.campfire.warmth * 0.75 && gap > PLAYER.reach + 40;
      if (circling) {
        // Wolves circle the firelight's edge instead of charging
        // straight through it.
        const edge = BUILD.campfire.warmth * 0.8;
        const angle = Math.atan2(wolf.y - fire.structure.y, wolf.x - fire.structure.x) + dt * 0.5;
        wolf.x = fire.structure.x + Math.cos(angle) * edge;
        wolf.y = fire.structure.y + Math.sin(angle) * edge;
        continue;
      }
      if (gap < WOLF.smellRange) {
        const angle = Math.atan2(hero.y - wolf.y, hero.x - wolf.x);
        const nightPace = isNight() ? 1 : 0.8;
        const speed = WOLF.speed * nightPace;
        wolf.x += Math.cos(angle) * speed * dt;
        wolf.y += Math.sin(angle) * speed * dt;
        wolf.x = clampTo(wolf.x, 30, WORLD.width - 30);
        wolf.y = clampTo(wolf.y, 30, WORLD.height - 30);
        if (wolf.biteTimer > 0) {
          wolf.biteTimer -= dt;
        }
        const inBiteRange = gap < PLAYER.radius + WOLF.radius + 6;
        const canBite = wolf.biteTimer <= 0 && hero.hurtCooldown <= 0;
        if (inBiteRange && canBite) {
          hero.hurtCooldown = PLAYER.hurtCooldown;
          wolf.biteTimer = WOLF.biteCooldown;
          flags |= EVENT_HURT;
          flags = damageHero(WOLF.bite, flags);
        }
      }
    }
    return flags;
  }

  // One fixed step. `move` is a normalised [x, y] pair, `aimAngle`
  // where the wanderer looks, `swing` starts a swing, `gatherHeld`
  // holds E to harvest. With `harmless` set (the title screen's
  // backdrop) nothing can hurt the wanderer and nothing scores.
  function step(dt, move, aimAngle, swing, gatherHeld, harmless) {
    let events = 0;
    if (state.over) {
      return events;
    }
    state.elapsed += dt;
    state.time += dt / WORLD.dayLength;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.score += SCORE.perDay;
      sproutAtDawn();
      events |= EVENT_DAY;
      if (!harmless) {
        say(`Day ${state.day} dawns. The hollow stirs.`);
      }
    }
    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
    }
    if (hero.swinging > 0) {
      hero.swinging -= dt;
    }
    if (hero.hurtCooldown > 0) {
      hero.hurtCooldown -= dt;
    }

    const nextX = hero.x + move[0] * PLAYER.speed * dt;
    const nextY = hero.y + move[1] * PLAYER.speed * dt;
    hero.x = clampTo(nextX, 30, WORLD.width - 30);
    hero.y = clampTo(nextY, 30, WORLD.height - 30);
    if (aimAngle !== null) {
      hero.facing = aimAngle;
    } else if (move[0] !== 0 || move[1] !== 0) {
      hero.facing = Math.atan2(move[1], move[0]);
    }

    if (swing) {
      events |= swingAt(hero.facing);
    }

    // Harvesting: hold E beside a tree, rock, bush, grass or mushroom.
    const near = nearestResource();
    const inHarvestRange = near.resource !== null && near.distance < PLAYER.reach + 26;
    if (gatherHeld && inHarvestRange && !harmless) {
      if (hero.harvestTarget !== near.resource) {
        hero.harvestTarget = near.resource;
        hero.harvestProgress = 0;
      }
      hero.harvestProgress += dt;
      if (hero.harvestProgress >= GATHER.harvestSeconds) {
        hero.harvestProgress = 0;
        hero.harvestTarget = null;
        collect(near.resource);
        events |= EVENT_GATHER;
      }
    } else {
      hero.harvestProgress = 0;
      hero.harvestTarget = null;
    }

    if (!harmless) {
      hero.hunger = Math.max(0, hero.hunger - PLAYER.hungerDrain * dt);
      if (hero.hunger <= 0) {
        events = damageHero(PLAYER.starveHurt * dt, events);
      }
      const fire = nearestFire();
      const shelter = nearestShelter();
      const byFire = fire.structure !== null && fire.distance < BUILD.campfire.warmth;
      const byShelter = shelter.structure !== null && shelter.distance < BUILD.shelter.warmth;
      const nearWarmth = byFire || byShelter;
      if (isNight() && !nearWarmth) {
        hero.warmth = Math.max(0, hero.warmth - 2.2 * dt);
        if (hero.warmth <= 0) {
          events = damageHero(PLAYER.freezeHurt * dt, events);
        }
      } else {
        hero.warmth = Math.min(PLAYER.maxWarmth, hero.warmth + 6 * dt);
        const healing = nearWarmth && hero.health < PLAYER.maxHealth;
        if (healing) {
          hero.health = Math.min(PLAYER.maxHealth, hero.health + PLAYER.firesideHeal * dt);
        }
      }
      events = advanceWolves(dt, events);
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    step,
    daylight,
    isNight,
    nearestResource,
    nearestFire,
    nearestShelter,
    swingAt,
    eatBerry,
    build,
    useNearby,
  };
}
