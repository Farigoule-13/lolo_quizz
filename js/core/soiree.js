// Soirée : personnes, dernière configuration, victoires par composition, questions vues.
import { SCHEMA } from '../config.js';

export function newSoiree() {
  return {
    schema: SCHEMA,
    id: `s-${Date.now().toString(36)}`,
    startedAt: Date.now(),
    people: [],
    setup: { config: 'teams', teamCount: 2, teams: [], peopleCount: 4 },
    compositions: {},        // clé → { label, games, wins: { unitKey: n } }
    seenSoiree: {},          // qid → horodatage (cette soirée)
    history: [],             // parties terminées : { mode, compo, winners, at }
    fauteuil: null,          // champion du Fauteuil : { compo, unit, name, reign }
  };
}

/** Enregistre une fin de partie : victoires de la composition et questions vues. */
export function recordGame(soiree, { compoKey, compoLabel, unitKeys, winnerIdx, mode, questionIds, at = Date.now(), detail = null }) {
  const c = soiree.compositions[compoKey] ??= { label: compoLabel, games: 0, wins: {} };
  c.games++;
  for (const w of winnerIdx) c.wins[unitKeys[w]] = (c.wins[unitKeys[w]] ?? 0) + 1;
  for (const id of questionIds) soiree.seenSoiree[id] = at;
  // detail (v0.9.0) : { keys, names, scores, themes, questions } pour les statistiques de soirée.
  soiree.history.push({ mode, compoKey, winners: winnerIdx.map(i => unitKeys[i]), at, ...(detail ? { detail } : {}) });
  return soiree;
}

/** Fusionne l'historique « vu un jour » (conservé entre les soirées). */
export function mergeSeenEver(seenEver, questionIds, at = Date.now()) {
  const out = { ...seenEver };
  for (const id of questionIds) out[id] = at;
  return out;
}

/** Migration des données d'un schéma antérieur (aucune pour l'instant). */
export function migrateSoiree(data) {
  if (!data || typeof data !== 'object') return null;
  if (!data.schema) data.schema = SCHEMA;
  data.compositions ??= {};
  data.seenSoiree ??= {};
  data.history ??= [];
  data.people ??= [];
  data.fauteuil ??= null;
  return data;
}
