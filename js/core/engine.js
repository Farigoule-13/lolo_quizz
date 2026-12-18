// Moteur de partie des modes à tour de rôle (Apéro, Prise de risque).
// L'état est entièrement recalculé à partir d'un journal d'événements : rejouer le journal donne
// toujours le même résultat, et un événement inattendu (double appui, rechargement) est refusé.
import { rngFor, shuffle } from './rng.js';
import { planTours } from '../questions/draw.js';
import { PARTY } from '../config.js';
import { getMode } from '../modes/registry.js';

/** Crée l'événement initial d'une partie. */
export function gameCreatedEvent({ gameId, mode, config, units, difficulty, timer = 0, express = false, target = null, scale = null, themesOff = [], opts = null, seed, composition }) {
  const plan = planTours(units.length, target ?? (express ? PARTY.expressQuestions : PARTY.targetQuestions));
  const order = shuffle(rngFor(seed, 'ordre'), units.map((_, i) => i));
  return withOptions({ type: 'GAME_CREATED', gameId, mode, config, units, difficulty, timer, express, seed, plan, order, composition }, { scale, themesOff, opts });
}
/** Ajoute à l'événement les réglages qui diffèrent des valeurs par défaut (v0.8.0). */
export function withOptions(ev, { scale = null, themesOff = [], opts = null } = {}) {
  if (scale) ev.scale = scale;
  if (themesOff?.length) ev.themesOff = themesOff;
  if (opts) ev.opts = opts;
  return ev;
}

export function emptyState() { return { seq: 0, meta: null, rounds: [], turns: [], step: { name: 'none' }, tiebreak: null, result: null }; }

/** Applique un événement. Renvoie { state, accepted, reason }. Ne modifie jamais `state`. */
export function apply(state, ev) {
  const reason = refuse(state, ev);
  if (reason) return { state, accepted: false, reason };
  const s = structuredClone(state);
  s.seq++;
  reduce(s, ev);
  return { state: s, accepted: true };
}

export function replay(events) {
  let s = emptyState();
  for (const ev of events) {
    const r = apply(s, ev);
    if (!r.accepted) throw new Error(`Événement refusé à la relecture (${ev.type}) : ${r.reason}`);
    s = r.state;
  }
  return s;
}

function refuse(s, ev) {
  if (ev.type === 'GAME_CREATED') return s.meta ? 'partie déjà créée' : null;
  if (!s.meta) return 'aucune partie';
  const st = s.step;
  const sameTurn = () => ev.turn === st.turn;
  switch (ev.type) {
    case 'VOTE_LOCKED': return st.name === 'vote' && ev.round === st.round ? null : 'pas de vote en cours';
    case 'READY': return st.name === 'handoff' && sameTurn() ? null : 'pas de passage de main';
    case 'AID_CHOSEN': return st.name === 'aid' && sameTurn() && [0, 2, 4].includes(ev.aid) ? null : 'aide déjà choisie';
    case 'ANSWERED': return st.name === 'question' && sameTurn() && (ev.choice === 'pass' || ([0, 1, 2, 3].includes(ev.choice) && typeof ev.correct === 'boolean')) && !isOralTurn(s, ev.turn) ? null : 'réponse déjà enregistrée';
    case 'ORAL_DONE': return st.name === 'question' && sameTurn() && isOralTurn(s, ev.turn) ? null : 'pas de réponse orale';
    case 'ORAL_JUDGED': return st.name === 'judge' && sameTurn() && typeof ev.ok === 'boolean' ? null : 'arbitrage déjà fait';
    case 'ORAL_RECTIFIED': return st.name === 'correction' && sameTurn() && isOralTurn(s, ev.turn) && typeof ev.ok === 'boolean' ? null : 'rectification impossible';
    case 'NEXT': return st.name === 'correction' && sameTurn() ? null : 'déjà passé';
    case 'TB_STARTED': return st.name === 'tiebreak-intro' && ev.series === st.series ? null : 'pas de départage';
    case 'TB_SHARED': return st.name === 'tiebreak-intro' && ev.series === st.series ? null : 'pas de départage';
    default: return `événement inconnu ${ev.type}`;
  }
}

function isOralTurn(s, turnIndex) { return s.turns[turnIndex]?.aid === 0; }

function reduce(s, ev) {
  const mode = s.meta ? getMode(s.meta.mode) : null;
  switch (ev.type) {
    case 'GAME_CREATED': {
      const { type, ...meta } = ev;
      s.meta = meta;
      s.step = { name: 'vote', round: 0 };
      break;
    }
    case 'VOTE_LOCKED': {
      s.rounds[ev.round] = { proposals: ev.proposals, counts: ev.counts, theme: ev.theme, tied: ev.tied ?? [] };
      // Création des tours de la manche à partir de la réservation portée par l'événement.
      const n = s.meta.units.length;
      const toursBefore = s.meta.plan.toursPerRound.slice(0, ev.round).reduce((a, b) => a + b, 0);
      ev.reservation.forEach((tourRes, t) => {
        const g = toursBefore + t;
        for (let p = 0; p < n; p++) {
          const unit = s.meta.order[(p + g) % n];
          s.turns.push({ index: s.turns.length, round: ev.round, tour: g, pos: p, unit, qid: tourRes.ids[p], level: tourRes.level, theme: ev.theme, aid: mode.needsAid ? null : 4, answer: null, oralOk: null, done: false });
        }
      });
      s.step = { name: 'handoff', turn: firstTurnOfRound(s, ev.round) };
      break;
    }
    case 'READY': {
      s.step = { name: mode.needsAid && !s.turns[ev.turn].tb ? 'aid' : 'question', turn: ev.turn };
      break;
    }
    case 'AID_CHOSEN': {
      s.turns[ev.turn].aid = ev.aid;
      s.step = { name: 'question', turn: ev.turn };
      break;
    }
    case 'ANSWERED': {
      const t = s.turns[ev.turn];
      t.answer = ev.choice; t.correct = ev.choice !== 'pass' && ev.correct === true; t.timedOut = !!ev.timedOut;
      s.step = { name: 'correction', turn: ev.turn };
      break;
    }
    case 'ORAL_DONE': s.step = { name: 'judge', turn: ev.turn }; break;
    case 'ORAL_JUDGED':
    case 'ORAL_RECTIFIED': {
      s.turns[ev.turn].oralOk = ev.ok;
      s.step = { name: 'correction', turn: ev.turn };
      break;
    }
    case 'NEXT': {
      s.turns[ev.turn].done = true;
      advance(s);
      break;
    }
    case 'TB_STARTED': {
      ev.units.forEach((unit, p) => {
        s.turns.push({ index: s.turns.length, round: -1, tour: -1, pos: p, unit, qid: ev.ids[p], level: null, theme: null, aid: 4, answer: null, oralOk: null, done: false, tb: { series: ev.series } });
      });
      s.tiebreak.current = { series: ev.series, units: ev.units };
      s.step = { name: 'handoff', turn: s.turns.length - ev.units.length };
      break;
    }
    case 'TB_SHARED': finish(s, s.tiebreak.units, true); break;
  }
}

function firstTurnOfRound(s, round) { return s.turns.findIndex(t => t.round === round && !t.tb); }

function advance(s) {
  const next = s.turns.find(t => !t.done);
  if (next) { s.step = { name: 'handoff', turn: next.index }; return; }
  const cur = s.turns[s.turns.length - 1];
  if (cur.tb) return afterTiebreakSeries(s, cur.tb.series);
  const nextRound = cur.round + 1;
  if (nextRound < s.meta.plan.rounds) { s.step = { name: 'vote', round: nextRound }; return; }
  endOfGame(s);
}

function endOfGame(s) {
  const st = standings(s);
  const top = st.filter(r => r.rank === 1).map(r => r.unit);
  if (top.length > 1) {
    s.tiebreak = { units: top, series: 0 };
    s.step = { name: 'tiebreak-intro', series: 0, units: top };
  } else finish(s, top, false);
}

function afterTiebreakSeries(s, series) {
  const tbTurns = s.turns.filter(t => t.tb?.series === series);
  const right = tbTurns.filter(t => turnPoints(s, t) > 0).map(t => t.unit);
  const remaining = right.length ? right : s.tiebreak.current.units;
  s.tiebreak.history = [...(s.tiebreak.history ?? []), { series, right }];
  if (remaining.length === 1) return finish(s, remaining, false, true);
  if (series + 1 >= PARTY.tiebreakSeries) return finish(s, remaining, true, true);
  s.tiebreak.units = remaining;
  s.tiebreak.series = series + 1;
  s.step = { name: 'tiebreak-intro', series: series + 1, units: remaining };
}

function finish(s, winners, shared, byTiebreak = false) {
  s.result = { winners, shared, byTiebreak };
  s.step = { name: 'podium' };
}

/** Points rapportés par un tour (0 tant qu'il n'est pas corrigé). */
export function turnPoints(s, t) {
  if (t.answer == null && t.oralOk == null) return 0;
  const correct = t.aid === 0 ? t.oralOk === true : t.correct === true;
  return getMode(s.meta.mode).points(t, correct, s.meta);
}

export function scores(s) {
  const out = s.meta.units.map(() => 0);
  for (const t of s.turns) if (!t.tb) out[t.unit] += turnPoints(s, t);
  return out;
}

export function standings(s) {
  const sc = scores(s);
  const rows = sc.map((score, unit) => ({ unit, score })).sort((a, b) => b.score - a.score || a.unit - b.unit);
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
  return rows;
}
