// Ember Hollow's rules and state, with no drawing and no browser in
// it: the wanderer, the hollow's trees, rocks, bushes and mushrooms, the
// wolves that hunt after dark, campfires and shelters, hunger, warmth
// and the day-night cycle. step() advances one fixed step and returns
// what happened as bit flags, so the caller can play sounds and announce
// without the world knowing about screens. Nothing here allocates after
// createWorld returns.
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

// How many of each resource the hollow starts with.
const COUNTS_BY_KIND = { tree: 40, rock: 22, bush: 20, grass: 34, shroom: 16 };
// Nothing spawns this close to the wanderer's starting point.
const SPAWN_CLEARANCE = 170;

function gapBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampInside(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createWorld(random) {
  const player = {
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
  const inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, shroom: 0 };
  const resources = [];
  const decor = [];
  const structures = [];
  const wolves = [];
  for (let index = 0; index < WOLF.maxPack; index += 1) {
    wolves.push({ active: false, x: 0, y: 0, health: WOLF.health, biteTimer: 0, phase: random() * Math.PI * 2 });
  }
  const state = {
    player,
    inventory,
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

  // Show a toast line for a few seconds.
  function say(text) {
    state.message = text;
    state.messageTimer = 3.2;
  }

  // Scatter the harvestable resources and the decoration, keeping the
  // centre clear so the wanderer never starts inside a tree.
  function scatter() {
    resources.length = 0;
    const kinds = Object.keys(COUNTS_BY_KIND);
    for (const kind of kinds) {
      for (let index = 0; index < COUNTS_BY_KIND[kind]; index += 1) {
        let x = 0;
        let y = 0;
        for (let tries = 0; tries < 12; tries += 1) {
          x = 60 + random() * (WORLD.width - 120);
          y = 60 + random() * (WORLD.height - 120);
          if (gapBetween(x, y, WORLD.width / 2, WORLD.height / 2) > SPAWN_CLEARANCE) break;
        }
        const amount = kind === KIND_TREE || kind === KIND_ROCK ? 3 : 2;
        resources.push({ kind, x, y, amount, sway: random() * Math.PI * 2 });
      }
    }
    decor.length = 0;
    for (let index = 0; index < 160; index += 1) {
      decor.push({
        kind: random() < 0.5 ? 'flower' : 'tuft',
        x: 40 + random() * (WORLD.width - 80),
        y: 40 + random() * (WORLD.height - 80),
        hue: random(),
      });
    }
    decor.push({ kind: 'pond', x: WORLD.width * 0.78, y: WORLD.height * 0.24, hue: 0, radius: 150 });
    decor.push({ kind: 'pond', x: WORLD.width * 0.2, y: WORLD.height * 0.78, hue: 0, radius: 110 });
  }

  // Back to the first morning: fresh wanderer, empty pack, fresh hollow.
  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.facing = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.warmth = PLAYER.maxWarmth;
    player.hasTorch = false;
    player.swinging = 0;
    player.hurtCooldown = 0;
    player.harvestProgress = 0;
    player.harvestTarget = null;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berry = 0;
    inventory.fiber = 0;
    inventory.shroom = 0;
    structures.length = 0;
    for (const wolf of wolves) wolf.active = false;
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

  /** 1 in full daylight, 0 in deep night, easing through dusk and dawn. */
  function daylight() {
    const t = state.time;
    if (t < WORLD.duskAt) return 1;
    if (t < WORLD.nightAt) return 1 - (t - WORLD.duskAt) / (WORLD.nightAt - WORLD.duskAt);
    if (t < WORLD.dawnAt) return 0;
    return (t - WORLD.dawnAt) / (1 - WORLD.dawnAt);
  }

  function isNight() {
    return state.time >= WORLD.nightAt && state.time < WORLD.dawnAt;
  }

  // The nearest structure of a kind, and how far away it is; the
  // distance is Infinity when there is none, so callers can compare
  // without a null check on the distance itself.
  function closestOfKind(kind) {
    let best = null;
    let bestDistance = Infinity;
    for (const structure of structures) {
      if (structure.kind !== kind) continue;
      const d = gapBetween(player.x, player.y, structure.x, structure.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = structure;
      }
    }
    return { structure: best, distance: bestDistance };
  }

  function nearestFire() {
    return closestOfKind('campfire');
  }

  function nearestShelter() {
    return closestOfKind('shelter');
  }

  function nearestResource() {
    let best = null;
    let bestDistance = Infinity;
    for (const resource of resources) {
      const d = gapBetween(player.x, player.y, resource.x, resource.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = resource;
      }
    }
    return { resource: best, distance: bestDistance };
  }

  function yieldOf(resource) {
    if (resource.kind === KIND_TREE) return { wood: GATHER.treeWood };
    if (resource.kind === KIND_ROCK) return { stone: GATHER.rockStone };
    if (resource.kind === KIND_BUSH) return { berry: GATHER.bushBerries };
    if (resource.kind === KIND_GRASS) return { fiber: GATHER.grassFiber };
    return { shroom: GATHER.mushroomFood };
  }

  function collect(resource) {
    const gain = yieldOf(resource);
    for (const key of Object.keys(gain)) inventory[key] += gain[key];
    state.gathered += 1;
    state.score += SCORE.perGather;
    resource.amount -= 1;
    if (resource.amount <= 0) resources.splice(resources.indexOf(resource), 1);
  }

  // A swing in the direction `angle`: any wolf inside reach and inside
  // the arc takes a hit, and one driven off leaves a fiber pelt behind.
  function swingAt(angle) {
    if (player.swinging > 0) return 0;
    player.swinging = PLAYER.swingSeconds;
    player.swingAngle = angle;
    player.facing = angle;
    let events = 0;
    for (const wolf of wolves) {
      if (!wolf.active) continue;
      const d = gapBetween(player.x, player.y, wolf.x, wolf.y);
      if (d > PLAYER.reach + WOLF.radius) continue;
      const toWolf = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      let diff = Math.abs(toWolf - angle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.1) continue;
      wolf.health -= 1;
      if (wolf.health <= 0) {
        wolf.active = false;
        inventory.fiber += 2;
        state.wolvesBeaten += 1;
        state.score += SCORE.perWolf;
        events |= EVENT_WOLF_DOWN;
        say('Wolf driven off — +2 fiber pelt.');
      }
    }
    return events;
  }

  function eatBerry() {
    if (inventory.berry <= 0) {
      say('No berries — gather some from a bush (hold E).');
      return false;
    }
    inventory.berry -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 18);
    player.health = Math.min(PLAYER.maxHealth, player.health + 2);
    say('Ate a berry. Hunger +18.');
    return true;
  }

  function canAfford(cost) {
    return Object.keys(cost).every((key) => inventory[key] >= cost[key]);
  }

  function pay(cost) {
    for (const key of Object.keys(cost)) inventory[key] -= cost[key];
  }

  function build(kind) {
    const cost = BUILD_COST[kind];
    const names = { campfire: 'Campfire', shelter: 'Shelter', torch: 'Torch' };
    if (kind === 'torch' && player.hasTorch) {
      say('Already carrying a torch.');
      return 0;
    }
    if (!canAfford(cost)) {
      const missing = Object.keys(cost)
        .filter((key) => inventory[key] < cost[key])
        .map((key) => `${cost[key] - inventory[key]} ${key}`)
        .join(', ');
      say(`Need ${missing} more for a ${names[kind].toLowerCase()}.`);
      return 0;
    }
    pay(cost);
    if (kind === 'torch') {
      player.hasTorch = true;
      state.built += 1;
      state.score += SCORE.perBuild;
      say('Torch lit — the dark shrinks back.');
      return EVENT_BUILD;
    }
    const angle = player.facing;
    const placeX = clampInside(player.x + Math.cos(angle) * 64, 40, WORLD.width - 40);
    const placeY = clampInside(player.y + Math.sin(angle) * 64, 40, WORLD.height - 40);
    structures.push({ kind, x: placeX, y: placeY, lit: true, flame: random() * Math.PI * 2 });
    state.built += 1;
    state.score += SCORE.perBuild;
    if (kind === 'campfire') say('Campfire built — warmth, light, and a place to cook (F).');
    else say('Shelter built — sleep through the night here (F).');
    return EVENT_BUILD;
  }

  /** F near a campfire cooks a stew; F near a shelter at night sleeps till dawn. */
  function useNearby() {
    const shelter = nearestShelter();
    if (isNight() && shelter.structure !== null && shelter.distance < BUILD.shelter.warmth) {
      state.day += 1;
      state.time = 0.02;
      player.health = Math.min(PLAYER.maxHealth, player.health + 30);
      player.hunger = Math.max(0, player.hunger - 20);
      player.warmth = PLAYER.maxWarmth;
      for (const wolf of wolves) wolf.active = false;
      state.nightsSlept += 1;
      state.score += SCORE.perDay;
      sproutAtDawn();
      say(`Dawn of day ${state.day}. Slept well — health +30.`);
      return EVENT_SLEEP | EVENT_DAY;
    }
    const fire = nearestFire();
    if (fire.structure !== null && fire.distance < BUILD.campfire.warmth) {
      if (inventory.berry >= 2 && inventory.shroom >= 1) {
        inventory.berry -= 2;
        inventory.shroom -= 1;
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 60);
        player.health = Math.min(PLAYER.maxHealth, player.health + 12);
        state.stewsCooked += 1;
        state.score += SCORE.perStew;
        say('Hearty stew! Hunger +60, health +12.');
        return EVENT_STEW;
      }
      say('Stew needs 2 berries + 1 mushroom — cook at the fire.');
      return 0;
    }
    if (shelter.structure !== null && shelter.distance < BUILD.shelter.warmth) {
      say('Shelter is for sleeping — come back after dark.');
      return 0;
    }
    say('Nothing to use here — stand by a campfire or shelter and press F.');
    return 0;
  }

  // A new morning brings a few fresh resources into the hollow.
  function sproutAtDawn() {
    const kinds = [KIND_TREE, KIND_BUSH, KIND_GRASS, KIND_SHROOM, KIND_ROCK];
    for (let index = 0; index < 6; index += 1) {
      const kind = kinds[randomInt(random, 0, kinds.length - 1)];
      const amount = kind === KIND_TREE || kind === KIND_ROCK ? 3 : 2;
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
      if (wolf.active) continue;
      const angle = random() * Math.PI * 2;
      const range = WOLF.smellRange * (0.7 + random() * 0.3);
      wolf.x = clampInside(player.x + Math.cos(angle) * range, 40, WORLD.width - 40);
      wolf.y = clampInside(player.y + Math.sin(angle) * range, 40, WORLD.height - 40);
      wolf.health = WOLF.health;
      wolf.biteTimer = 0;
      wolf.active = true;
      return true;
    }
    return false;
  }

  // One step of the pack: spawn on a timer at night, give up past the
  // lose range, circle a campfire's edge instead of charging through it,
  // and otherwise hunt the wanderer and bite when close.
  function advanceWolves(dt, events) {
    if (isNight()) {
      state.wolfTimer -= dt;
      if (state.wolfTimer <= 0) {
        if (releaseWolf()) events |= EVENT_HOWL;
        state.wolfTimer = 9 + random() * 7;
      }
    }
    for (const wolf of wolves) {
      if (!wolf.active) continue;
      wolf.phase += dt * 6;
      const d = gapBetween(player.x, player.y, wolf.x, wolf.y);
      if (d > WOLF.loseRange) {
        wolf.active = false;
        continue;
      }
      const fire = nearestFire();
      const fireDistance = fire.structure === null
        ? Infinity
        : gapBetween(wolf.x, wolf.y, fire.structure.x, fire.structure.y);
      if (fireDistance < BUILD.campfire.warmth * 0.75 && d > PLAYER.reach + 40) {
        // Wolves circle the firelight's edge instead of charging through it.
        const angle = Math.atan2(wolf.y - fire.structure.y, wolf.x - fire.structure.x) + dt * 0.5;
        const edge = BUILD.campfire.warmth * 0.8;
        wolf.x = fire.structure.x + Math.cos(angle) * edge;
        wolf.y = fire.structure.y + Math.sin(angle) * edge;
        continue;
      }
      if (d < WOLF.smellRange) {
        const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
        const speed = WOLF.speed * (isNight() ? 1 : 0.8);
        wolf.x += Math.cos(angle) * speed * dt;
        wolf.y += Math.sin(angle) * speed * dt;
        wolf.x = clampInside(wolf.x, 30, WORLD.width - 30);
        wolf.y = clampInside(wolf.y, 30, WORLD.height - 30);
        if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
        if (d < PLAYER.radius + WOLF.radius + 6 && wolf.biteTimer <= 0 && player.hurtCooldown <= 0) {
          player.health -= WOLF.bite;
          player.hurtCooldown = PLAYER.hurtCooldown;
          wolf.biteTimer = WOLF.biteCooldown;
          events |= EVENT_HURT;
          if (player.health <= 0) {
            player.health = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `move` is a normalised [x, y] pair, `aimAngle` where
   * the player looks, `swing` starts a swing, `gatherHeld` holds E to
   * harvest. With `harmless` set (the title screen's backdrop) nothing
   * can hurt the player and nothing scores.
   */
  function step(dt, move, aimAngle, swing, gatherHeld, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    state.time += dt / WORLD.dayLength;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.score += SCORE.perDay;
      sproutAtDawn();
      events |= EVENT_DAY;
      if (!harmless) say(`Day ${state.day} dawns. The hollow stirs.`);
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (player.swinging > 0) player.swinging -= dt;
    if (player.hurtCooldown > 0) player.hurtCooldown -= dt;

    player.x = clampInside(player.x + move[0] * PLAYER.speed * dt, 30, WORLD.width - 30);
    player.y = clampInside(player.y + move[1] * PLAYER.speed * dt, 30, WORLD.height - 30);
    if (aimAngle !== null) player.facing = aimAngle;
    else if (move[0] !== 0 || move[1] !== 0) player.facing = Math.atan2(move[1], move[0]);

    if (swing) events |= swingAt(player.facing);

    // Harvesting: hold E beside a tree, rock, bush, grass or mushroom.
    const near = nearestResource();
    if (gatherHeld && near.resource !== null && near.distance < PLAYER.reach + 26 && !harmless) {
      if (player.harvestTarget !== near.resource) {
        player.harvestTarget = near.resource;
        player.harvestProgress = 0;
      }
      player.harvestProgress += dt;
      if (player.harvestProgress >= GATHER.harvestSeconds) {
        player.harvestProgress = 0;
        player.harvestTarget = null;
        collect(near.resource);
        events |= EVENT_GATHER;
      }
    } else {
      player.harvestProgress = 0;
      player.harvestTarget = null;
    }

    if (!harmless) {
      player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
      if (player.hunger <= 0) {
        player.health -= PLAYER.starveHurt * dt;
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
      const fire = nearestFire();
      const shelter = nearestShelter();
      const nearWarmth = (fire.structure !== null && fire.distance < BUILD.campfire.warmth)
        || (shelter.structure !== null && shelter.distance < BUILD.shelter.warmth);
      if (isNight() && !nearWarmth) {
        player.warmth = Math.max(0, player.warmth - 2.2 * dt);
        if (player.warmth <= 0) {
          player.health -= PLAYER.freezeHurt * dt;
          if (player.health <= 0) {
            player.health = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      } else {
        player.warmth = Math.min(PLAYER.maxWarmth, player.warmth + 6 * dt);
        if (nearWarmth && player.health < PLAYER.maxHealth) {
          player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.firesideHeal * dt);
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
