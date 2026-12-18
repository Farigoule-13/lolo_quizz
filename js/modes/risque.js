// Prise de risque : l'aide est choisie après lecture de l'énoncé, définitivement.
// Deux choix = 1 pt, Quatre choix = 2 pts, Sans indice (oral, validé par le joueur suivant) = 4 pts.
import { RISK_AIDS } from '../config.js';

/** Points d'une aide (Deux choix, Quatre choix, Sans indice) : barème de la partie, sinon celui des règles. */
export function aidPoints(aids, aid, scale) {
  const i = aids.findIndex(a => a.id === aid);
  if (i < 0) return 0;
  return scale?.[i] ?? aids[i].points;
}

export default {
  id: 'risque',
  label: 'Prise de risque',
  configs: ['solo', 'teams'],
  needsAid: true,
  /** Barème réglable (v0.8.0) : meta.scale = [deux choix, quatre choix, sans indice], 1 · 2 · 4 par défaut. */
  points(turn, correct, meta) {
    if (!correct) return 0;
    if (turn.tb) return 1; // départage : une bonne réponse suffit
    return aidPoints(RISK_AIDS, turn.aid, meta?.scale);
  },
};
