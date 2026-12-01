// Every sound is cooked up live with the Web Audio API — short
// oscillator notes and filtered noise, with no audio files anywhere.
// The mixer only comes into being on the first user gesture, because
// browsers keep audio locked until then, and each effect simply does
// nothing until that moment, so the title screen stays quiet however
// often it is painted.
let audioContext = null;
let masterGain = null;

function getAudioContext() {
  if (audioContext !== null) {
    return audioContext;
  }
  try {
    const ContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (ContextClass === undefined) {
      return null;
    }
    audioContext = new ContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.22;
    masterGain.connect(audioContext.destination);
  } catch {
    audioContext = null;
  }
  return audioContext;
}

// Call this from the first key or click so later effects have a mixer
// waiting for them.
export function unlockAudio() {
  const context = getAudioContext();
  if (context !== null && context.state === 'suspended') {
    context.resume().catch(() => {});
  }
}

// A single oscillator note that dies away, optionally gliding in pitch.
function tone(startHz, lengthSeconds, wave, slideHz) {
  const context = getAudioContext();
  if (context === null || masterGain === null) {
    return;
  }
  const now = context.currentTime;
  const voice = context.createOscillator();
  const envelope = context.createGain();
  voice.type = wave;
  voice.frequency.setValueAtTime(startHz, now);
  if (slideHz !== undefined) {
    voice.frequency.exponentialRampToValueAtTime(slideHz, now + lengthSeconds);
  }
  envelope.gain.setValueAtTime(0.9, now);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + lengthSeconds);
  voice.connect(envelope);
  envelope.connect(masterGain);
  voice.start(now);
  voice.stop(now + lengthSeconds + 0.02);
}

// A puff of white noise through a low-pass filter, fading as it goes.
function noiseBurst(lengthSeconds, cutoffHz) {
  const context = getAudioContext();
  if (context === null || masterGain === null) {
    return;
  }
  const sampleCount = Math.max(1, Math.floor(context.sampleRate * lengthSeconds));
  const buffer = context.createBuffer(1, sampleCount, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    const fade = 1 - i / sampleCount;
    samples[i] = (Math.random() * 2 - 1) * fade;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoffHz;
  const level = context.createGain();
  level.gain.value = 0.8;
  source.connect(filter);
  filter.connect(level);
  level.connect(masterGain);
  source.start();
}

export function playChop() {
  noiseBurst(0.09, 900);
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
  noiseBurst(0.15, 500);
}

export function playBuild() {
  tone(180, 0.12, 'triangle', 120);
  noiseBurst(0.12, 700);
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
  noiseBurst(0.3, 1400);
  tone(880, 0.15, 'sine', 1320);
}

export function playWolfDown() {
  tone(160, 0.3, 'sawtooth', 60);
}
