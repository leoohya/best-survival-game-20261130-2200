// Keyboard and mouse, read as one small state bag. Movement keys are
// held down; action keys (eat, use, build, pause, confirm) are edges —
// takeActions() hands each one out once and clears it, so holding a key
// down never fires it twice. The mouse gives a screen position, and a
// click is a swing aimed at that point.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_USE = 8;
export const ACTION_SWING = 16;
export const ACTION_BUILD_FIRE = 32;
export const ACTION_BUILD_SHELTER = 64;
export const ACTION_BUILD_TORCH = 128;

// Which key fires which one-shot action. Space doubles as confirm so the
// title screen can be started from either hand.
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

// Held movement keys, each as an [x, y] step; WASD and arrows agree.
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
  const pressedKeys = new Set();
  let pendingBits = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerSeen = false;
  let clickPending = false;
  let swingPending = false;

  function handleKeyDown(event) {
    // A held key repeats keydown events; only the first one counts.
    if (event.repeat) return;
    pressedKeys.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      pendingBits |= action;
      event.preventDefault();
    }
    if (MOVE_KEYS[event.code] !== undefined) event.preventDefault();
  }

  function handleKeyUp(event) {
    pressedKeys.delete(event.code);
  }

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointerX = event.clientX - rect.left;
    pointerY = event.clientY - rect.top;
    pointerSeen = true;
  }

  function handleMouseDown(event) {
    trackPointer(event);
    clickPending = true;
    swingPending = true;
    event.preventDefault();
  }

  function handleBlur() {
    // Losing the window must not leave a phantom key held down.
    pressedKeys.clear();
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);
  canvas.addEventListener('mousemove', trackPointer);
  canvas.addEventListener('mousedown', handleMouseDown);

  /** Held movement as a normalised [x, y] pair, or [0, 0] when idle. */
  function direction() {
    let dx = 0;
    let dy = 0;
    for (const code of pressedKeys) {
      const step = MOVE_KEYS[code];
      if (step === undefined) continue;
      dx += step[0];
      dy += step[1];
    }
    if (dx === 0 && dy === 0) return [0, 0];
    const length = Math.hypot(dx, dy);
    return [dx / length, dy / length];
  }

  /** The action bits queued since the last call, then cleared. */
  function takeActions() {
    const actions = pendingBits;
    pendingBits = 0;
    return actions;
  }

  /** True once after a click, until read. */
  function takeClick() {
    const clicked = clickPending;
    clickPending = false;
    return clicked;
  }

  /** True once after a swing was queued, until read. */
  function takeSwing() {
    const queued = swingPending;
    swingPending = false;
    return queued;
  }

  /** True while the gather key (E) is held down. */
  function isGatherHeld() {
    return pressedKeys.has('KeyE');
  }

  function mouse() {
    return { x: pointerX, y: pointerY, moved: pointerSeen };
  }

  return { direction, takeActions, takeClick, takeSwing, isGatherHeld, mouse };
}
