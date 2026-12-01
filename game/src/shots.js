// The staged scenes behind ?shot=start|day|night|dawn. Every scene
// plays the genuine rules forward from a fresh world for a fixed
// number of steps, guided by a small autopilot — stroll to the nearest
// resource, hold E to harvest it, raise a campfire the moment it can
// be paid for, stand beside the fire once night comes down — so each
// frame is what a short real game looks like, and one seed always
// yields the same frame.
import { PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// How long each staged stretch runs, in seconds of game time.
const START_SECONDS = 5;
const DAY_SECONDS = 80;
const NIGHT_GATHER_SECONDS = 55;
const NIGHT_SECONDS = 30;
const DAWN_SECONDS = 18;
const SHELTER_GATHER_SECONDS = 25;
const RETURN_SECONDS = 15;
const NIGHT_WAIT_SECONDS = 20;
const SHELTER_WALK_SECONDS = 20;

// Run the world for `seconds`, letting `drive` choose each step's
// input; stop early if the run ends.
function runFor(world, seconds, drive) {
  const total = Math.floor(seconds / STEP);
  for (let stepIndex = 0; stepIndex < total; stepIndex += 1) {
    if (world.state.over) {
      break;
    }
    drive();
  }
}

// How far the wanderer stands from a point in the world.
function gapToPlayer(world, x, y) {
  const hero = world.state.player;
  return Math.hypot(hero.x - x, hero.y - y);
}

// Steer toward (`x`, `y`) and harvest once close enough.
function steerToward(world, x, y) {
  const hero = world.state.player;
  const dx = x - hero.x;
  const dy = y - hero.y;
  const gap = Math.hypot(dx, dy);
  if (gap < 4) {
    return { move: [0, 0], gather: true, aim: null };
  }
  const reach = PLAYER.reach + 20;
  return {
    move: [dx / gap, dy / gap],
    gather: gap < reach,
    aim: Math.atan2(dy, dx),
  };
}

// Gather what lies nearest until a campfire can be paid for, then
// raise it. With `linger` set, stay close to the fire once it burns.
function forageAndRaise(world, seconds, linger, attemptBuild = true) {
  runFor(world, seconds, () => {
    const fire = world.nearestFire();
    let input = { move: [0, 0], gather: false, aim: null };
    if (linger && fire.structure !== null) {
      const fireGap = gapToPlayer(world, fire.structure.x, fire.structure.y);
      if (fireGap > 150) {
        input = steerToward(world, fire.structure.x, fire.structure.y);
      } else {
        const near = world.nearestResource();
        const closeEnough = near.resource !== null && near.distance < PLAYER.reach + 60;
        if (closeEnough) {
          input = steerToward(world, near.resource.x, near.resource.y);
        }
      }
    } else {
      const near = world.nearestResource();
      if (near.resource !== null) {
        input = steerToward(world, near.resource.x, near.resource.y);
      }
    }
    world.step(STEP, input.move, input.aim, false, input.gather, false);
    const fireGone = world.nearestFire().structure === null;
    if (attemptBuild && fireGone) {
      world.build('campfire');
    }
  });
}

// Wait out the night beside the fire while the wolves close in.
function endureNight(world, seconds) {
  runFor(world, seconds, () => {
    const state = world.state;
    const fire = world.nearestFire();
    let input = { move: [0, 0], gather: false, aim: null };
    if (fire.structure !== null) {
      const fireGap = gapToPlayer(world, fire.structure.x, fire.structure.y);
      if (fireGap > 120) {
        input = steerToward(world, fire.structure.x, fire.structure.y);
      }
    }
    let swing = false;
    for (const wolf of state.wolves) {
      if (!wolf.active) {
        continue;
      }
      const wolfGap = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
      if (wolfGap < PLAYER.reach + 10) {
        swing = true;
        input.aim = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
      }
    }
    world.step(STEP, input.move, input.aim, swing, input.gather, false);
  });
}

// Walk to (`x`, `y`) for at most `seconds`, halting once within `close`.
function strollTo(world, x, y, seconds, close) {
  const total = Math.floor(seconds / STEP);
  for (let stepIndex = 0; stepIndex < total; stepIndex += 1) {
    const input = steerToward(world, x, y);
    world.step(STEP, input.move, input.aim, false, false, false);
    if (gapToPlayer(world, x, y) < close) {
      break;
    }
  }
}

// Put `world` into the named scene (start, day, night or dawn; any
// other name counts as start) and hand back the screen to paint over
// it plus the best-days figure to show on it.
export function stageShot(name, world) {
  world.reset();
  if (name !== 'day' && name !== 'night' && name !== 'dawn') {
    runFor(world, START_SECONDS, () => {
      world.step(STEP, [0, 0], null, false, false, true);
    });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    forageAndRaise(world, 30, false, false);
    forageAndRaise(world, 25, false, true);
    forageAndRaise(world, 8, true, false);
    const ended = world.state.over;
    return { screen: ended ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  forageAndRaise(world, NIGHT_GATHER_SECONDS, false);
  world.build('torch');
  if (name === 'night') {
    world.state.time = 0.68;
    endureNight(world, NIGHT_SECONDS);
    const ended = world.state.over;
    return { screen: ended ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  forageAndRaise(world, SHELTER_GATHER_SECONDS, false);
  const fireHome = world.nearestFire();
  if (fireHome.structure !== null) {
    strollTo(world, fireHome.structure.x, fireHome.structure.y, RETURN_SECONDS, 100);
  }
  world.state.time = 0.68;
  endureNight(world, NIGHT_WAIT_SECONDS);
  world.build('shelter');
  const shelter = world.nearestShelter();
  if (shelter.structure !== null) {
    strollTo(world, shelter.structure.x, shelter.structure.y, SHELTER_WALK_SECONDS, 180);
    world.useNearby();
  }
  forageAndRaise(world, DAWN_SECONDS, true);
  const ended = world.state.over;
  return { screen: ended ? SCREEN_OVER : SCREEN_PLAY, best: world.state.day - 1 };
}
