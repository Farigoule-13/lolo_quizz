// Stockage local : IndexedDB, sinon localStorage, sinon mémoire (avec avertissement « partie temporaire »).
// Les clés sont préfixées : une mise à jour de l'application ne touche jamais aux données.
const DB_NAME = 'quizparty';
const STORE = 'kv';
const LS_PREFIX = 'quizparty:';

function idbBackend() {
  let dbp;
  const open = () => dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(r?.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  };
  return {
    kind: 'indexeddb',
    get: (k) => tx('readonly', s => s.get(k)),
    set: (k, v) => tx('readwrite', s => s.put(v, k)),
    del: (k) => tx('readwrite', s => s.delete(k)),
    keys: () => tx('readonly', s => s.getAllKeys()),
    async test() { await this.set('__test', 1); await this.del('__test'); },
  };
}

function lsBackend() {
  return {
    kind: 'localstorage',
    async get(k) { const v = localStorage.getItem(LS_PREFIX + k); return v == null ? undefined : JSON.parse(v); },
    async set(k, v) { localStorage.setItem(LS_PREFIX + k, JSON.stringify(v)); },
    async del(k) { localStorage.removeItem(LS_PREFIX + k); },
    async keys() { return Object.keys(localStorage).filter(k => k.startsWith(LS_PREFIX)).map(k => k.slice(LS_PREFIX.length)); },
    async test() { localStorage.setItem(LS_PREFIX + '__test', '1'); localStorage.removeItem(LS_PREFIX + '__test'); },
  };
}

export function memoryBackend() {
  const m = new Map();
  return {
    kind: 'memoire',
    async get(k) { return m.has(k) ? structuredClone(m.get(k)) : undefined; },
    async set(k, v) { m.set(k, structuredClone(v)); },
    async del(k) { m.delete(k); },
    async keys() { return [...m.keys()]; },
    async test() {},
  };
}

/** Ouvre le meilleur stockage disponible. */
export async function openStorage() {
  const candidates = [];
  if (typeof indexedDB !== 'undefined') candidates.push(idbBackend);
  if (typeof localStorage !== 'undefined') candidates.push(lsBackend);
  for (const make of candidates) {
    try { const b = make(); await b.test(); return b; } catch { /* essai suivant */ }
  }
  return memoryBackend();
}

/** Demande au navigateur de ne pas effacer les données (pas de garantie sur iOS). */
export async function requestPersistence() {
  try { return await navigator.storage?.persist?.() ?? false; } catch { return false; }
}
