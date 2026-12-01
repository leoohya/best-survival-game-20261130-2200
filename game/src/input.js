// Keyboard and mouse, read as one small state bag. Movement keys are held;
// action keys (eat, cook, sleep, build, swing, pause, confirm) are edges —
// takeActions() hands them out once and clears them, so a held key never
// fires twice. The mouse gives a world position through the camera the
// renderer owns, and a click is a swing aimed at that point.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_USE = 8;
export const ACTION_SWING = 16;
export const ACTION_BUILD_FIRE = 32;
export const ACTION_BUILD_SHELTER = 64;
export const ACTION_BUILD_TORCH = 128;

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
  const held = new Set();
  let queued = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseMoved = false;
  let mouseClicked = false;
  let swingQueued = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action !== undefined) {
      queued |= action;
      event.preventDefault();
    }
    if (MOVE_KEYS[event.code] !== undefined) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseMoved = true;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouseClicked = true;
    swingQueued = true;
    event.preventDefault();
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  /** Held movement as a normalised [x, y] pair, or [0, 0] when idle. */
  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const move = MOVE_KEYS[code];
      if (move === undefined) continue;
      x += move[0];
      y += move[1];
    }
    if (x === 0 && y === 0) return [0, 0];
    const length = Math.hypot(x, y);
    return [x / length, y / length];
  }

  /** The action bits queued since the last call, then cleared. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /** True once after a click, until read. */
  function takeClick() {
    const clicked = mouseClicked;
    mouseClicked = false;
    return clicked;
  }

  /** True once after a swing was queued, until read. */
  function takeSwing() {
    const swing = swingQueued;
    swingQueued = false;
    return swing;
  }

  /** True while the gather key (E) is held down. */
  function isGatherHeld() {
    return held.has('KeyE');
  }

  function mouse() {
    return { x: mouseX, y: mouseY, moved: mouseMoved };
  }

  return { direction, takeActions, takeClick, takeSwing, isGatherHeld, mouse };
}
