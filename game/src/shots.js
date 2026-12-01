// The screenshot scenes behind ?shot=start|day|night|dawn. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a small autopilot — walk to the nearest resource,
// hold E to harvest it, raise a campfire as soon as it can be afforded,
// stand by the fire once night falls — so every frame is what a short
// game really looks like, and the same seed always gives the same frame.
import { PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// How long each staged scene plays for, in seconds of game time.
const START_SECONDS = 5;
const DAY_SECONDS = 80;
const NIGHT_GATHER_SECONDS = 55;
const NIGHT_SECONDS = 30;
const DAWN_SECONDS = 18;
const SHELTER_GATHER_SECONDS = 25;
const RETURN_SECONDS = 15;
const NIGHT_WAIT_SECONDS = 20;
const SHELTER_WALK_SECONDS = 20;

/** Steer toward (`targetX`, `targetY`) and harvest when close. */
function headToward(world, targetX, targetY) {
  const player = world.state.player;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return { move: [0, 0], gather: true, aim: null };
  return {
    move: [dx / distance, dy / distance],
    gather: distance < PLAYER.reach + 20,
    aim: Math.atan2(dy, dx),
  };
}

function distanceTo(world, x, y) {
  const player = world.state.player;
  return Math.hypot(player.x - x, player.y - y);
}

/** Gather what is nearest until a campfire can be afforded, then build it. */
function forageAndRaise(world, seconds, stayNearFire, tryBuild = true) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.state.over) break;
    const state = world.state;
    const fire = world.nearestFire();
    let input = { move: [0, 0], gather: false, aim: null };
    if (stayNearFire && fire.structure !== null) {
      const fireDistance = distanceTo(world, fire.structure.x, fire.structure.y);
      if (fireDistance > 150) {
        input = headToward(world, fire.structure.x, fire.structure.y);
      } else {
        const near = world.nearestResource();
        if (near.resource !== null && near.distance < PLAYER.reach + 60) {
          input = headToward(world, near.resource.x, near.resource.y);
        }
      }
    } else {
      const near = world.nearestResource();
      if (near.resource !== null) {
        input = headToward(world, near.resource.x, near.resource.y);
      }
    }
    world.step(STEP, input.move, input.aim, false, input.gather, false);
    if (tryBuild && world.nearestFire().structure === null) {
      world.build('campfire');
    }
  }
}

/** Stand by the fire while the night plays out and the wolves close in. */
function endureNight(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.state.over) break;
    const state = world.state;
    const fire = world.nearestFire();
    let input = { move: [0, 0], gather: false, aim: null };
    if (fire.structure !== null) {
      const fireDistance = distanceTo(world, fire.structure.x, fire.structure.y);
      if (fireDistance > 120) {
        input = headToward(world, fire.structure.x, fire.structure.y);
      }
    }
    // Swing at any wolf that gets close enough to bite.
    let swing = false;
    for (const wolf of state.wolves) {
      if (!wolf.active) continue;
      const wolfDistance = Math.hypot(wolf.x - state.player.x, wolf.y - state.player.y);
      if (wolfDistance < PLAYER.reach + 10) {
        swing = true;
        input.aim = Math.atan2(wolf.y - state.player.y, wolf.x - state.player.x);
      }
    }
    world.step(STEP, input.move, input.aim, swing, input.gather, false);
  }
}

/** Walk to (`x`, `y`) for up to `seconds`, stopping once within `close`. */
function walkTo(world, x, y, seconds, close) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const input = headToward(world, x, y);
    // Walking only: never harvest on the way, as in the original loops.
    world.step(STEP, input.move, input.aim, false, false, false);
    if (distanceTo(world, x, y) < close) break;
  }
}

/**
 * Set `world` to the named scene (start, day, night or dawn; any other
 * name is start) and return the screen to draw over it and the best
 * days to show on it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'day' && name !== 'night' && name !== 'dawn') {
    const idleSteps = Math.floor(START_SECONDS / STEP);
    for (let index = 0; index < idleSteps; index += 1) {
      world.step(STEP, [0, 0], null, false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'day') {
    // Stock the pack first, so the cover shows a full inventory, then
    // raise the campfire and top up beside it — all while it is still
    // daylight.
    forageAndRaise(world, 30, false, false);
    forageAndRaise(world, 25, false, true);
    forageAndRaise(world, 8, true, false);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // Night and dawn both start from a day of gathering and a lit campfire.
  forageAndRaise(world, NIGHT_GATHER_SECONDS, false);
  world.build('torch');
  if (name === 'night') {
    world.state.time = 0.68;
    endureNight(world, NIGHT_SECONDS);
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // Dawn: stockpile wood for a shelter while it is still light, hurry
  // back to the fire, face the night there, raise the shelter, then
  // sleep through to morning.
  forageAndRaise(world, SHELTER_GATHER_SECONDS, false);
  const fireHome = world.nearestFire();
  if (fireHome.structure !== null) {
    walkTo(world, fireHome.structure.x, fireHome.structure.y, RETURN_SECONDS, 100);
  }
  world.state.time = 0.68;
  endureNight(world, NIGHT_WAIT_SECONDS);
  world.build('shelter');
  const shelter = world.nearestShelter();
  if (shelter.structure !== null) {
    walkTo(world, shelter.structure.x, shelter.structure.y, SHELTER_WALK_SECONDS, 180);
    world.useNearby();
  }
  forageAndRaise(world, DAWN_SECONDS, true);
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.day - 1 };
}
