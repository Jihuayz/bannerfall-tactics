// audio.js — tiny WebAudio synth for Bannerfall: bow twangs, steel hits,
// heal chimes, turn bells. No assets; created on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.11, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.07); },
  move() { noise(0.12, 0.04, 0, 700); tone(220, 0.1, 'sine', 0.04, 180); },
  bow() { tone(900, 0.16, 'sawtooth', 0.04, 300); noise(0.1, 0.05, 0.02, 2600); },
  slash() { noise(0.16, 0.12, 0, 3400); tone(1400, 0.12, 'square', 0.03, 500); },
  hit() { tone(150, 0.18, 'triangle', 0.14, 80); noise(0.14, 0.1, 0, 900); },
  miss() { noise(0.18, 0.06, 0, 2800); tone(1100, 0.14, 'sine', 0.04, 700); },
  magic() { tone(520, 0.3, 'sine', 0.09, 1240); tone(780, 0.3, 'sine', 0.06, 1560, 0.06); },
  heal() { [659, 880, 1109].forEach((f, i) => tone(f, 0.24, 'sine', 0.08, null, i * 0.09)); },
  death() { tone(320, 0.5, 'triangle', 0.11, 70); noise(0.4, 0.08, 0.05, 600); },
  turn() { tone(880, 0.14, 'sine', 0.08); tone(1175, 0.2, 'sine', 0.08, null, 0.12); },
  enemyTurn() { tone(392, 0.16, 'triangle', 0.09); tone(311, 0.24, 'triangle', 0.09, null, 0.13); },
  deny() { tone(196, 0.16, 'square', 0.05, 147); },
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14)); },
  defeat() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.45, 'sine', 0.1, null, i * 0.24)); },
};
