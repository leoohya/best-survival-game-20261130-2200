// All sound is synthesised with the Web Audio API — short oscillator
// blips and filtered noise, no audio files at all. The mixer is created
// lazily on the first user gesture (browsers block audio before one),
// and every effect is a no-op until then, so the title screen stays
// silent no matter how often it is painted.
let sharedContext = null;
let sharedMaster = null;

function getContext() {
  if (sharedContext !== null) return sharedContext;
  try {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (Context === undefined) return null;
    sharedContext = new Context();
    sharedMaster = sharedContext.createGain();
    sharedMaster.gain.value = 0.22;
    sharedMaster.connect(sharedContext.destination);
  } catch {
    sharedContext = null;
  }
  return sharedContext;
}

/** Call from the first key or click so later effects have a context. */
export function unlockAudio() {
  const context = getContext();
  if (context !== null && context.state === 'suspended') {
    context.resume().catch(() => {});
  }
}

// One oscillator note that fades out, optionally sliding in pitch.
function blip(startFrequency, seconds, wave, slideTo) {
  const context = getContext();
  if (context === null || sharedMaster === null) return;
  const now = context.currentTime;
  const voice = context.createOscillator();
  const envelope = context.createGain();
  voice.type = wave;
  voice.frequency.setValueAtTime(startFrequency, now);
  if (slideTo !== undefined) {
    voice.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  }
  envelope.gain.setValueAtTime(0.9, now);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  voice.connect(envelope);
  envelope.connect(sharedMaster);
  voice.start(now);
  voice.stop(now + seconds + 0.02);
}

// A burst of white noise through a low-pass filter, fading as it goes.
function hiss(seconds, cutoffFrequency) {
  const context = getContext();
  if (context === null || sharedMaster === null) return;
  const sampleCount = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < sampleCount; index += 1) {
    samples[index] = (Math.random() * 2 - 1) * (1 - index / sampleCount);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoffFrequency;
  const level = context.createGain();
  level.gain.value = 0.8;
  source.connect(filter);
  filter.connect(level);
  level.connect(sharedMaster);
  source.start();
}

export function playChop() {
  hiss(0.09, 900);
  blip(140, 0.08, 'triangle', 70);
}

export function playPickup() {
  blip(660, 0.09, 'sine', 990);
}

export function playEat() {
  blip(300, 0.07, 'square', 180);
  blip(420, 0.06, 'square', 240);
}

export function playHurt() {
  blip(220, 0.22, 'sawtooth', 90);
  hiss(0.15, 500);
}

export function playBuild() {
  blip(180, 0.12, 'triangle', 120);
  hiss(0.12, 700);
  blip(520, 0.1, 'sine', 780);
}

export function playHowl() {
  blip(480, 0.7, 'sine', 760);
  blip(490, 0.7, 'sine', 740);
}

export function playChime() {
  blip(523, 0.35, 'sine');
  blip(784, 0.45, 'sine');
}

export function playCook() {
  hiss(0.3, 1400);
  blip(880, 0.15, 'sine', 1320);
}

export function playWolfDown() {
  blip(160, 0.3, 'sawtooth', 60);
}
