// Thèmes précis du Duel : un thème = un sous-thème de la banque (« Nobel de physique », « Chefs-lieux… »).
// Clé : « theme::sous-thème ». Repli quand la banque manque de sous-thèmes : grand thème (« theme::* »),
// puis Quiz général (« quiz-general::* »).
import { THEMES, QUIZ_GENERAL } from '../config.js';
import { rngFor, shuffle, pick } from '../core/rng.js';
import { levelOf } from './draw.js';

export const GENERAL_KEY = `${QUIZ_GENERAL.id}::*`;
export const keyOf = (q) => `${q.theme}::${q.sousTheme || '*'}`;

function matches(key, q) {
  if (key === GENERAL_KEY) return true;
  const [theme, sous] = key.split('::');
  return q.theme === theme && (sous === '*' || q.sousTheme === sous);
}
export function questionsOf(bank, key, excluded) { return bank.qcm.filter(q => matches(key, q) && !excluded.has(q.id)); }

export function duelThemeInfo(bank, key) {
  if (!key) return { label: '?', icon: '❓', parent: '' };
  if (key === GENERAL_KEY || key === QUIZ_GENERAL.id) return { label: QUIZ_GENERAL.label, icon: QUIZ_GENERAL.icon, parent: '', broad: true };
  const [theme, sous] = key.split('::');
  const t = THEMES.find(x => x.id === theme) ?? bank?.themes?.find(x => x.id === theme) ?? { label: theme, icon: '⭐' };
  return sous && sous !== '*' ? { label: sous, icon: t.icon, parent: t.label } : { label: t.label, icon: t.icon, parent: '', broad: true };
}

/** Nombre de fois qu'un thème a été joué dans l'historique des duels. */
export function playCounts(history = []) {
  const c = {};
  for (const g of history) for (const k of g.themes ?? []) c[k] = (c[k] ?? 0) + 1;
  return c;
}

/**
 * Thèmes proposables : d'abord les sous-thèmes ayant au moins `need` questions disponibles, les moins joués d'abord ;
 * puis, s'il en manque, les grands thèmes ; en dernier recours, le Quiz général.
 */
export function candidates(bank, { seed, label, need, excluded, banned = new Set(), counts = {} }) {
  const rng = rngFor(seed, 'duel-themes', label);
  const avail = new Map();
  for (const q of bank.qcm) {
    if (excluded.has(q.id)) continue;
    if (q.sousTheme) { const k = keyOf(q); avail.set(k, (avail.get(k) ?? 0) + 1); }
    const p = `${q.theme}::*`; avail.set(p, (avail.get(p) ?? 0) + 1);
  }
  const order = (keys) => shuffle(rng, keys).sort((a, b) => (counts[a] ?? 0) - (counts[b] ?? 0));
  const ok = (k) => (avail.get(k) ?? 0) >= need && !banned.has(k);
  const precise = order([...avail.keys()].filter(k => !k.endsWith('::*') && ok(k)));
  const broad = order([...avail.keys()].filter(k => k.endsWith('::*') && ok(k)));
  const general = bank.qcm.filter(q => !excluded.has(q.id)).length >= need && !banned.has(GENERAL_KEY) ? [GENERAL_KEY] : [];
  return { precise, broad, general };
}

/** Jusqu'à `count` thèmes à proposer (au moins 2 si possible), en complétant par les replis. */
export function offerThemes(bank, opts, count = 4) {
  const c = candidates(bank, opts);
  let list = [...c.precise, ...c.broad, ...c.general].slice(0, count);
  if (list.length < 2 && opts.banned?.size) {
    // Banque trop petite : on autorise de nouveau les thèmes écartés (mais pas ceux déjà joués).
    const again = candidates(bank, { ...opts, banned: opts.played ?? new Set() });
    list = [...new Set([...list, ...again.precise, ...again.broad, ...again.general])].slice(0, count);
  }
  return { list, precise: list.filter(k => !k.endsWith('::*')).length };
}

/** Thème tiré au sort (manche 2) : un sous-thème si possible. */
export function drawTheme(bank, opts) {
  const c = candidates(bank, opts);
  const pool = c.precise.length ? c.precise.slice(0, Math.max(3, Math.ceil(c.precise.length / 2))) : c.broad.length ? c.broad : c.general;
  return pool.length ? pick(rngFor(opts.seed, 'duel-draw', opts.label), pool) : null;
}

/**
 * Réserve `count` questions par joueur sur un thème, un thème par joueur (`keys`, 2 au Duel, jusqu'à 12 au Fauteuil).
 * Si tous les thèmes sont identiques, les joueurs reçoivent des questions différentes mais de même niveau,
 * question par question. Renvoie { ids: [[…], …], levels: [[…], …] } dans l'ordre de `keys`, ou null.
 */
export function reserveDuel(bank, { seed, label, keys, difficulty, count, excluded, seenEver = {} }) {
  const rng = rngFor(seed, 'duel-reserve', label);
  const taken = new Set(excluded);
  const fixed = levelOf(difficulty);
  const k = keys.length;
  const ids = keys.map(() => []), levels = keys.map(() => []);
  const rank = (list) => shuffle(rng, list).sort((a, b) => (seenEver[a.id] ?? 0) - (seenEver[b.id] ?? 0));
  const shared = keys.every(x => x === keys[0]);
  for (let t = 0; t < count; t++) {
    if (shared) {
      const all = questionsOf(bank, keys[0], taken);
      const byLevel = (l) => all.filter(q => l == null || q.niveau === l);
      let level = fixed != null && byLevel(fixed).length >= k ? fixed : null;
      if (level == null) { const opts = [1, 2, 3].filter(l => byLevel(l).length >= k); level = opts.length ? pick(rng, opts) : null; }
      const chosen = rank(byLevel(level)).slice(0, k);
      if (chosen.length < k) return null;
      chosen.forEach((q, u) => { ids[u].push(q.id); levels[u].push(q.niveau); taken.add(q.id); });
    } else {
      for (let u = 0; u < k; u++) {
        const all = questionsOf(bank, keys[u], taken);
        const pref = fixed != null ? all.filter(q => q.niveau === fixed) : [];
        const q = rank(pref.length ? pref : all)[0];
        if (!q) return null;
        ids[u].push(q.id); levels[u].push(q.niveau); taken.add(q.id);
      }
    }
  }
  return { ids, levels };
}
