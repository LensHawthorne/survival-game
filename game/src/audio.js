// Tiny sounds from the Web Audio API — no audio files, nothing to load.
// Each effect is one oscillator blip (or a short noise burst for fire),
// created lazily on the first player action so browsers allow it.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  } catch {
    return null;
  }
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export function playSound(name) {
  if (name === 'chop') blip(140, 0.09, 'triangle', 0.25, 70);
  else if (name === 'pickup') blip(660, 0.12, 'sine', 0.2, 990);
  else if (name === 'eat') blip(520, 0.1, 'sine', 0.18, 780);
  else if (name === 'build') {
    blip(220, 0.12, 'square', 0.12, 180);
    setTimeout(() => blip(330, 0.14, 'square', 0.12, 260), 90);
  } else if (name === 'throw') blip(500, 0.08, 'sine', 0.15, 240);
  else if (name === 'hit') blip(180, 0.12, 'sawtooth', 0.2, 90);
  else if (name === 'hurt') blip(110, 0.25, 'sawtooth', 0.28, 55);
  else if (name === 'wolf') blip(90, 0.5, 'sawtooth', 0.16, 60);
  else if (name === 'win') {
    blip(523, 0.18, 'sine', 0.2);
    setTimeout(() => blip(659, 0.18, 'sine', 0.2), 160);
    setTimeout(() => blip(784, 0.3, 'sine', 0.2), 320);
  } else if (name === 'lose') {
    blip(330, 0.3, 'triangle', 0.2, 165);
    setTimeout(() => blip(220, 0.5, 'triangle', 0.2, 110), 240);
  } else if (name === 'deny') blip(160, 0.12, 'square', 0.12, 120);
}
