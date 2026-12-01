// All sound is synthesised with the Web Audio API — short oscillator blips
// and filtered noise, no audio files at all. The mixer is created lazily on
// the first user gesture (browsers block audio before one), and every
// effect is a no-op until then, so the title screen stays silent.
let audioContext = null;
let masterGain = null;

function ensureContext() {
  if (audioContext !== null) return audioContext;
  try {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (Context === undefined) return null;
    audioContext = new Context();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.22;
    masterGain.connect(audioContext.destination);
  } catch {
    audioContext = null;
  }
  return audioContext;
}

/** Call from the first key or click so later effects have a context. */
export function unlockAudio() {
  const context = ensureContext();
  if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
}

function tone(frequency, seconds, type, slideTo) {
  const context = ensureContext();
  if (context === null || masterGain === null) return;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(0.9, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  oscillator.connect(gain);
  gain.connect(masterGain);
  oscillator.start(now);
  oscillator.stop(now + seconds + 0.02);
}

function noise(seconds, filterFrequency) {
  const context = ensureContext();
  if (context === null || masterGain === null) return;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  const gain = context.createGain();
  gain.gain.value = 0.8;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

export function playChop() {
  noise(0.09, 900);
  tone(140, 0.08, 'triangle', 70);
}

export function playPickup() {
  tone(660, 0.09, 'sine', 990);
}

export function playEat() {
  tone(300, 0.07, 'square', 180);
  tone(420, 0.06, 'square', 240);
}

export function playHurt() {
  tone(220, 0.22, 'sawtooth', 90);
  noise(0.15, 500);
}

export function playBuild() {
  tone(180, 0.12, 'triangle', 120);
  noise(0.12, 700);
  tone(520, 0.1, 'sine', 780);
}

export function playHowl() {
  tone(480, 0.7, 'sine', 760);
  tone(490, 0.7, 'sine', 740);
}

export function playChime() {
  tone(523, 0.35, 'sine');
  tone(784, 0.45, 'sine');
}

export function playCook() {
  noise(0.3, 1400);
  tone(880, 0.15, 'sine', 1320);
}

export function playWolfDown() {
  tone(160, 0.3, 'sawtooth', 60);
}
