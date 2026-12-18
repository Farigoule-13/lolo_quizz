// Aléa reproductible : une graine + une étiquette donnent toujours la même suite.
// Utilisé pour l'ordre de jeu, le tirage des questions, le mélange des choix et les tirages au sort.

export function hashString(str) {
  let h = 2166136261 >>> 0; // FNV-1a 32 bits
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Générateur dédié à un usage précis : rngFor(seed, 'vote', 2). */
export function rngFor(seed, ...labels) {
  return mulberry32(hashString(String(seed) + '|' + labels.join('|')));
}

export function randInt(rng, n) { return Math.floor(rng() * n); }

export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

export function newSeed() {
  if (globalThis.crypto?.getRandomValues) {
    const b = new Uint32Array(1); globalThis.crypto.getRandomValues(b); return b[0];
  }
  return Math.floor(Math.random() * 2 ** 32);
}
