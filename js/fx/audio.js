// Sons originaux synthétisés en direct (Web Audio) : aucun fichier audio, disponibles hors ligne.
// Coupés par défaut ; iOS exige un geste de l'utilisateur avant le premier son.
let ctx = null;
let enabled = false;

export function setSound(on) {
  enabled = !!on;
  if (enabled) ensure();
}
export function soundOn() { return enabled; }

function ensure() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'sine', gain = 0.18 } = {}) {
  const c = ensure(); if (!c) return;
  const t0 = c.currentTime + start;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(start, dur, gain = 0.06) {
  const c = ensure(); if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / 900));
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + start);
}

export const sfx = {
  jingle() { if (!enabled) return; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.11, 0.25, { type: 'triangle' })); tone(523.25, 0.48, 0.7, { gain: 0.1 }); tone(783.99, 0.48, 0.7, { gain: 0.08 }); },
  tick() { if (!enabled) return; tone(1400, 0, 0.05, { type: 'square', gain: 0.05 }); },
  reveal() { if (!enabled) return; noise(0, 0.45); tone(392, 0.45, 0.4, { type: 'triangle' }); tone(587.33, 0.45, 0.4, { type: 'triangle', gain: 0.12 }); },
  ok() { if (!enabled) return; tone(659.25, 0, 0.16, { type: 'triangle' }); tone(987.77, 0.13, 0.3, { type: 'triangle' }); },
  ko() { if (!enabled) return; tone(392, 0, 0.2, { type: 'sine', gain: 0.14 }); tone(293.66, 0.16, 0.35, { type: 'sine', gain: 0.12 }); },
  tap() { if (!enabled) return; tone(880, 0, 0.04, { type: 'sine', gain: 0.05 }); },
};

export function vibrate(pattern) { try { navigator.vibrate?.(pattern); } catch { /* iOS : non pris en charge */ } }
