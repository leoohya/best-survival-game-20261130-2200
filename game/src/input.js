// Keyboard plus mouse, folded into one small state bundle. Movement
// keys are held; the action keys (eat, use, build, pause, confirm) are
// edges — takeActions() gives each one out a single time and then
// clears it, so holding a key can never fire the same action twice.
// The mouse supplies a screen position, and a click is a swing aimed
// at that spot.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_USE = 8;
export const ACTION_SWING = 16;
export const ACTION_BUILD_FIRE = 32;
export const ACTION_BUILD_SHELTER = 64;
export const ACTION_BUILD_TORCH = 128;

// Which key triggers which one-shot action. Space doubles as confirm,
// so the title screen starts from either hand.
const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyQ: ACTION_EAT,
  KeyF: ACTION_USE,
  Digit1: ACTION_BUILD_FIRE,
  Digit2: ACTION_BUILD_SHELTER,
  Digit3: ACTION_BUILD_TORCH,
};

// Held movement keys, each carrying an [x, y] step; WASD and the arrow
// keys agree with each other.
const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const heldKeys = new Set();
  let queuedBits = 0;
  let cursorX = 0;
  let cursorY = 0;
  let cursorSeen = false;
  let clickWaiting = false;
  let swingWaiting = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    heldKeys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      queuedBits |= action;
      event.preventDefault();
    }
    if (MOVE_KEYS[event.code] !== undefined) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    heldKeys.delete(event.code);
  }

  function followPointer(event) {
    const box = canvas.getBoundingClientRect();
    cursorX = event.clientX - box.left;
    cursorY = event.clientY - box.top;
    cursorSeen = true;
  }

  function onMouseDown(event) {
    followPointer(event);
    clickWaiting = true;
    swingWaiting = true;
    event.preventDefault();
  }

  function onBlur() {
    heldKeys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', followPointer);
  canvas.addEventListener('mousedown', onMouseDown);

  function direction() {
    let dx = 0;
    let dy = 0;
    for (const code of heldKeys) {
      const step = MOVE_KEYS[code];
      if (step === undefined) {
        continue;
      }
      dx += step[0];
      dy += step[1];
    }
    if (dx === 0 && dy === 0) {
      return [0, 0];
    }
    const length = Math.hypot(dx, dy);
    const nx = dx / length;
    const ny = dy / length;
    return [nx, ny];
  }

  function takeActions() {
    const actions = queuedBits;
    queuedBits = 0;
    return actions;
  }

  function takeClick() {
    const clicked = clickWaiting;
    clickWaiting = false;
    return clicked;
  }

  function takeSwing() {
    const queued = swingWaiting;
    swingWaiting = false;
    return queued;
  }

  function isGatherHeld() {
    return heldKeys.has('KeyE');
  }

  function mouse() {
    return { x: cursorX, y: cursorY, moved: cursorSeen };
  }

  return {
    direction,
    takeActions,
    takeClick,
    takeSwing,
    isGatherHeld,
    mouse,
  };
}
