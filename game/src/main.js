// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the hollow's layout. ?shot=start|day|night|dawn (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_GATHER, EVENT_HOWL, EVENT_HURT, EVENT_OVER, EVENT_SLEEP, EVENT_STEW, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_TORCH, ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, ACTION_USE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playBuild, playChime, playChop, playCook, playEat, playHowl, playHurt, playPickup, playWolfDown, unlockAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.bestDays = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone, build a campfire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    announce(`The hollow claims you. You survived ${world.state.day} days. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) {
      playChop();
      playPickup();
    }
    if (events & EVENT_HURT) {
      playHurt();
      announce(`A wolf bit you. Health ${Math.round(world.state.player.health)}.`);
    }
    if (events & EVENT_WOLF_DOWN) playWolfDown();
    if (events & EVENT_BUILD) playBuild();
    if (events & EVENT_STEW) playCook();
    if (events & EVENT_SLEEP) playChime();
    if (events & EVENT_HOWL) playHowl();
  }

  function handleActions() {
    const actions = input.takeActions();
    unlockAudio();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACTION_EAT) {
      if (world.eatBerry()) playEat();
    }
    if (actions & ACTION_USE) handleEvents(world.useNearby());
    if (actions & ACTION_BUILD_FIRE) handleEvents(world.build('campfire'));
    if (actions & ACTION_BUILD_SHELTER) handleEvents(world.build('shelter'));
    if (actions & ACTION_BUILD_TORCH) handleEvents(world.build('torch'));
  }

  function aimAngle() {
    const mouse = input.mouse();
    if (!mouse.moved) return null;
    const point = renderer.screenToWorld(mouse.x, mouse.y);
    const player = world.state.player;
    return Math.atan2(point.y - player.y, point.x - player.x);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, [0, 0], null, false, false, true);
      return;
    }
    const swing = input.takeSwing() || input.takeClick();
    const events = world.step(STEP, input.direction(), aimAngle(), swing, input.isGatherHeld(), false);
    handleEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    world.state.bestDays = best;
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('mousedown', () => {
    unlockAudio();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
  });

  announce('Ember Hollow. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
