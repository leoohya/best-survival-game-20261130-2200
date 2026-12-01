// A tiny seeded random source, so a screenshot seed always grows the
// same hollow: the same trees, rocks and berry bushes in the same places.
// Mulberry32 — small, fast, and good enough for scattering a world.
export function createRandom(seed) {
  let seedState = seed >>> 0;
  return function nextRandom() {
    seedState = (seedState + 0x6d2b79f5) >>> 0;
    let mixed = seedState;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * An integer in [min, max], drawn from the seeded source. Both ends are
 * reachable, so a range of one always returns that single value.
 */
export function randomInt(source, min, max) {
  const span = max - min + 1;
  return min + Math.floor(source() * span);
}

/** Pick one entry of `list` at random from the seeded source. */
export function randomPick(source, list) {
  const slot = Math.floor(source() * list.length);
  return list[slot];
}
