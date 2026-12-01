// A pocket-sized seeded source of randomness, so one seed always
// grows one identical hollow: the same trees, stones and berry bushes
// standing in the same spots every visit. Mulberry32 — compact, quick,
// and plenty good enough for scattering a landscape.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function nextValue() {
    state = (state + 0x6d2b79f5) >>> 0;
    let hash = state;
    const firstMix = hash ^ (hash >>> 15);
    hash = Math.imul(firstMix, hash | 1);
    const secondMix = hash ^ (hash >>> 7);
    hash = hash ^ (hash + Math.imul(secondMix, hash | 61));
    return ((hash ^ (hash >>> 14)) >>> 0) / 4294967296;
  };
}

// A whole number from `low` to `high`, both ends included, drawn
// from the seeded source — a one-wide range always yields that lone
// value and nothing else.
export function randomInt(rng, low, high) {
  const width = high - low + 1;
  const drawn = Math.floor(rng() * width);
  return low + drawn;
}

// One member of `entries`, chosen at random from the seeded source.
export function randomPick(rng, entries) {
  const slot = Math.floor(rng() * entries.length);
  return entries[slot];
}
