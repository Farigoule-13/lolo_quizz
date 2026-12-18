// Façade : choisit le moteur selon la partie (tour de rôle ou questions communes).
import { apply as applyTurns, emptyState, standings as standingsTurns, scores as scoresTurns } from './engine.js';
import { applyCommon, emptyCommon, standingsCommon, computeScores } from './common.js';
import { applyRelais, emptyRelais, standingsRelais, scoresRelais, shownIds } from './relais.js';
import { applyDuel, emptyDuel, standingsDuel, scoresDuel, duelQuestionIds } from './duel.js';

export function isCommon(state) { return state?.meta?.engine === 'common'; }
export function isRelais(state) { return state?.meta?.engine === 'relais'; }
export function isDuel(state) { return state?.meta?.engine === 'duel'; }

export function applyEvent(state, ev) {
  if (!state.meta) return ev.engine === 'common' ? applyCommon(emptyCommon(), ev) : ev.engine === 'relais' ? applyRelais(emptyRelais(), ev) : ev.engine === 'duel' ? applyDuel(emptyDuel(), ev) : applyTurns(emptyState(), ev);
  if (isRelais(state)) return applyRelais(state, ev);
  if (isDuel(state)) return applyDuel(state, ev);
  return isCommon(state) ? applyCommon(state, ev) : applyTurns(state, ev);
}

export function replayEvents(events) {
  let s = { meta: null };
  for (const ev of events) {
    const r = applyEvent(s, ev);
    if (!r.accepted) throw new Error(`Événement refusé à la relecture (${ev.type}) : ${r.reason}`);
    s = r.state;
  }
  return s;
}

export function standingsAny(state) { if (isRelais(state)) return standingsRelais(state); if (isDuel(state)) return standingsDuel(state); return isCommon(state) ? standingsCommon(state) : standingsTurns(state); }
export function scoresAny(state) { if (isRelais(state)) return scoresRelais(state); if (isDuel(state)) return scoresDuel(state); return isCommon(state) ? computeScores(state).scores : scoresTurns(state); }
export function usedQuestionIds(state) {
  if (isRelais(state)) return shownIds(state);
  if (isDuel(state)) return duelQuestionIds(state);
  if (isCommon(state)) return [...state.questions.map(q => q.qid), ...(state.sprint?.ids ?? []).slice(0, (state.sprint?.rows.length ?? 0)), ...(state.tiebreak?.rows ?? []).map(r => r.qid)];
  return state.turns.map(t => t.qid);
}
