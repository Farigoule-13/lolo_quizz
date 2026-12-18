// Plan de partie (30 questions, 3 manches), propositions de vote, réservation équitable des questions.
import { PARTY, QUIZ_GENERAL, DIFFICULTIES } from '../config.js';
import { rngFor, shuffle, pick } from '../core/rng.js';
import { pool } from './bank.js';

/** Nombre de tours le plus proche du total visé (à distance égale : le plus petit). */
export function planTours(unitCount, target = PARTY.targetQuestions) {
  const exact = target / unitCount;
  const lo = Math.max(1, Math.floor(exact)), hi = Math.max(1, Math.ceil(exact));
  const tours = Math.abs(lo * unitCount - target) <= Math.abs(hi * unitCount - target) ? lo : hi;
  const rounds = Math.min(PARTY.rounds, tours);
  const base = Math.floor(tours / rounds), extra = tours % rounds;
  const toursPerRound = Array.from({ length: rounds }, (_, r) => base + (r < extra ? 1 : 0));
  return { tours, rounds, toursPerRound, questions: tours * unitCount };
}

export function levelOf(difficulty) {
  return DIFFICULTIES.find(d => d.id === difficulty)?.level ?? null;
}

/** Peut-on réserver `tours` tours de `units` questions dans ce thème ? */
export function themeFeasible(bank, theme, difficulty, tours, units, excluded) {
  const level = levelOf(difficulty);
  if (level != null) return pool(bank, theme, level, excluded).length >= tours * units;
  const all = pool(bank, theme, null, excluded);
  if (all.length < tours * units) return false;
  // En mode mélangé, chaque tour doit pouvoir être servi à un même niveau.
  const counts = { 1: 0, 2: 0, 3: 0 };
  all.forEach(q => counts[q.niveau]++);
  let capacity = 0;
  for (const l of [1, 2, 3]) capacity += Math.floor(counts[l] / units);
  return capacity >= tours;
}

/** 4 thèmes proposés : Quiz général + 3 thèmes tirés parmi ceux qui ont assez de stock. */
export function voteProposals(bank, { seed, round, difficulty, tours, units, excluded, played }) {
  const rng = rngFor(seed, 'propositions', round);
  const eligible = bank.themes
    .filter(t => !played.includes(t.id))
    .filter(t => themeFeasible(bank, t.id, difficulty, tours, units, excluded));
  const chosen = shuffle(rng, eligible).slice(0, PARTY.voteProposals - 1).map(t => t.id);
  const general = themeFeasible(bank, QUIZ_GENERAL.id, difficulty, tours, units, excluded);
  return general ? [QUIZ_GENERAL.id, ...chosen] : chosen;
}

/** Résultat du vote : le plus de voix ; égalité → tirage reproductible. */
export function voteWinner(seed, round, proposals, counts) {
  const max = Math.max(...proposals.map(p => counts[p] ?? 0));
  const tied = proposals.filter(p => (counts[p] ?? 0) === max);
  const winner = tied.length === 1 ? tied[0] : pick(rngFor(seed, 'roue', round), tied);
  return { winner, tied, max };
}

/**
 * Réserve les questions d'une manche : `tours` tours de `units` questions, même niveau pour
 * toutes les unités d'un tour. Priorité : jamais vues dans la soirée, puis jamais vues du tout.
 * Renvoie [{ level, ids: [qid par position] }] ou null si impossible.
 */
export function reserveRound(bank, { seed, round, theme, difficulty, tours, units, excluded, seenEver = {} }) {
  const rng = rngFor(seed, 'reserve', round, theme);
  const fixed = levelOf(difficulty);
  const taken = new Set(excluded);
  const result = [];
  for (let t = 0; t < tours; t++) {
    let level = fixed;
    if (level == null) {
      const options = [1, 2, 3].filter(l => pool(bank, theme, l, taken).length >= units);
      if (!options.length) return null;
      level = pick(rng, options);
    }
    const candidates = pool(bank, theme, level, taken);
    if (candidates.length < units) return null;
    const ordered = rankCandidates(rng, candidates, seenEver, theme === QUIZ_GENERAL.id);
    const ids = ordered.slice(0, units).map(q => q.id);
    ids.forEach(id => taken.add(id));
    result.push({ level, ids });
  }
  return result;
}

/** Questions de départage : une question distincte par unité, même niveau. */
export function reserveTiebreak(bank, { seed, series, difficulty, count, excluded, seenEver = {} }) {
  const rng = rngFor(seed, 'departage', series);
  const fixed = levelOf(difficulty);
  for (const level of fixed != null ? [fixed, null] : [2, 1, 3, null]) {
    const c = pool(bank, QUIZ_GENERAL.id, level, excluded);
    if (c.length >= count) return rankCandidates(rng, c, seenEver, true).slice(0, count).map(q => q.id);
  }
  return null;
}

function rankCandidates(rng, candidates, seenEver, varyThemes) {
  const mixed = shuffle(rng, candidates);
  mixed.sort((a, b) => (seenEver[a.id] ?? 0) - (seenEver[b.id] ?? 0)); // jamais vues (0) d'abord, puis les plus anciennes
  if (!varyThemes) return mixed;
  // Quiz général : alterner les thèmes pour varier.
  const byTheme = new Map();
  mixed.forEach(q => { if (!byTheme.has(q.theme)) byTheme.set(q.theme, []); byTheme.get(q.theme).push(q); });
  const lists = shuffle(rng, [...byTheme.values()]);
  const out = [];
  while (lists.some(l => l.length)) for (const l of lists) if (l.length) out.push(l.shift());
  return out;
}

/** Permutation d'affichage des 4 choix d'une question dans une partie. */
export function choiceOrder(seed, qid) {
  return shuffle(rngFor(seed, 'choix', qid), [0, 1, 2, 3]);
}

/** Pour « Deux choix » : la solution et un leurre tiré au sort, dans un ordre aléatoire. */
export function twoChoices(seed, qid, solution) {
  const rng = rngFor(seed, 'deux-choix', qid);
  const decoys = [0, 1, 2, 3].filter(i => i !== solution);
  return shuffle(rng, [solution, pick(rng, decoys)]);
}
