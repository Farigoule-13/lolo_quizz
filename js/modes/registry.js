// Registre des modes. Ajouter un mode = ajouter un fichier et une ligne ici.
import apero from './apero.js';
import risque from './risque.js';
import { DUEL, duelPoints } from '../core/duel.js';
import { RISK_AIDS } from '../config.js';

const duel = { id: 'duel', label: 'Le Duel', configs: ['solo', 'teams'], needsAid: true, aids: DUEL.aids, points(turn, correct, meta) { return correct && !turn.tb ? duelPoints(turn.aid, meta?.scale) : 0; } };
const fauteuil = { ...duel, id: 'fauteuil', label: 'Le Fauteuil' };
const MODES = { apero, risque, duel, fauteuil };

export function getMode(id) {
  const m = MODES[id];
  if (!m) throw new Error(`Mode inconnu : ${id}`);
  return m;
}
export function listModes() { return Object.values(MODES); }
/** Aides proposées dans une partie, avec les points du barème de cette partie. */
export function aidsOf(meta) {
  const base = getMode(meta.mode).aids ?? RISK_AIDS;
  return base.map((a, i) => ({ ...a, points: meta.scale?.[i] ?? a.points }));
}
