// Moteur du Contre-la-montre (relais), v0.4.0. Téléphone partagé, une série chronométrée par unité.
// Même principe que les autres moteurs : l'état est recalculé depuis un journal d'événements,
// un événement inattendu (double appui, rechargement) est refusé. Règles : docs/REGLES_DU_JEU.md §7.
import { rngFor, shuffle } from './rng.js';

export const RL = {
  seriesMs: 45000, perSeries: 10, rounds: 3, expressRounds: 1,
  tbMs: 20000, tbPerSeries: 5, tbSeriesMax: 3,
};

export function relaisCreatedEvent({ gameId, mode = 'relais', config, units, difficulty, express = false, rounds: nRounds = null, seriesMs = RL.seriesMs, themesOff = [], opts = null, seed, composition }) {
  const rounds = nRounds ?? (express ? RL.expressRounds : RL.rounds);
  const order = shuffle(rngFor(seed, 'ordre'), units.map((_, i) => i));
  const n = units.length;
  const ev = {
    type: 'GAME_CREATED', engine: 'relais', gameId, mode, config, units, difficulty, express, seed, order, composition,
    plan: { rounds, perSeries: RL.perSeries, seriesMs, toursPerRound: Array(rounds).fill(RL.perSeries), questions: rounds * RL.perSeries, maxQuestions: rounds * RL.perSeries * n },
  };
  if (themesOff?.length) ev.themesOff = themesOff;
  if (opts) ev.opts = opts;
  return ev;
}

export function emptyRelais() { return { seq: 0, meta: null, rounds: [], series: [], step: { name: 'none' }, tiebreak: null, result: null }; }

export function applyRelais(state, ev) {
  const reason = refuse(state, ev);
  if (reason) return { state, accepted: false, reason };
  const s = structuredClone(state);
  s.seq++;
  reduce(s, ev);
  return { state: s, accepted: true };
}

const okMs = (x) => Number.isFinite(x) && x >= 0;

function refuse(s, ev) {
  if (ev.type === 'GAME_CREATED') return s.meta ? 'partie déjà créée' : null;
  if (!s.meta) return 'aucune partie';
  const st = s.step, cur = s.series[st.s];
  const same = () => ev.s === st.s;
  switch (ev.type) {
    case 'VOTE_LOCKED': return st.name === 'vote' && ev.round === st.round && Array.isArray(ev.reservation) ? null : 'pas de vote en cours';
    case 'READY': return st.name === 'handoff' && same() ? null : 'pas de passage de main';
    case 'RL_ANSWER': return st.name === 'series' && same() && ev.k === cur.answers.length && (ev.choice === 'pass' || ([0, 1, 2, 3].includes(ev.choice) && typeof ev.correct === 'boolean')) && okMs(ev.remainingMs) ? null : 'réponse déjà enregistrée';
    case 'RL_PAUSED': return st.name === 'series' && same() && ev.k === cur.answers.length && okMs(ev.remainingMs) ? null : 'pause inattendue';
    case 'RL_RESUMED': return st.name === 'series-paused' && same() ? null : 'rien à reprendre';
    case 'RL_TIME_UP': return st.name === 'series' && same() && ev.k === cur.answers.length ? null : 'temps déjà écoulé';
    case 'RL_NEXT': return st.name === 'series-end' && same() ? null : 'déjà passé';
    case 'TB_STARTED': return st.name === 'tiebreak-intro' && ev.series === st.series && Array.isArray(ev.reservation) ? null : 'pas de départage';
    case 'TB_SHARED': return st.name === 'tiebreak-intro' && ev.series === st.series ? null : 'pas de départage';
    default: return `événement inconnu ${ev.type}`;
  }
}

function addSeries(s, { round, tb = null, units, reservation, ms, max }) {
  const first = s.series.length;
  units.forEach((unit, p) => {
    s.series.push({
      index: s.series.length, round, tb, unit, pos: p,
      ids: reservation.slice(0, max).map(r => r.ids[p]), levels: reservation.slice(0, max).map(r => r.level),
      answers: [], timeUp: false, remainingMs: ms, totalMs: ms, done: false,
    });
  });
  s.step = { name: 'handoff', s: first };
}

function reduce(s, ev) {
  const cur = () => s.series[ev.s];
  switch (ev.type) {
    case 'GAME_CREATED': { const { type, ...meta } = ev; s.meta = meta; s.step = { name: 'vote', round: 0 }; break; }
    case 'VOTE_LOCKED': {
      s.rounds[ev.round] = { proposals: ev.proposals, counts: ev.counts, theme: ev.theme, tied: ev.tied ?? [] };
      const n = s.meta.units.length;
      // L'ordre de passage tourne d'une manche à l'autre : personne ne joue toujours en dernier.
      const units = Array.from({ length: n }, (_, p) => s.meta.order[(p + ev.round) % n]);
      addSeries(s, { round: ev.round, units, reservation: ev.reservation, ms: s.meta.plan.seriesMs, max: s.meta.plan.perSeries });
      break;
    }
    case 'READY': s.step = { name: 'series', s: ev.s }; break;
    case 'RL_ANSWER': {
      const x = cur();
      x.answers.push({ choice: ev.choice, correct: ev.choice !== 'pass' && ev.correct === true });
      x.remainingMs = Math.min(x.remainingMs, ev.remainingMs);
      s.step = { name: x.answers.length >= x.ids.length ? 'series-end' : 'series', s: ev.s };
      break;
    }
    case 'RL_PAUSED': {
      // D6 : la question affichée au moment de la pause compte comme passée ; le temps restant est figé.
      const x = cur();
      x.answers.push({ choice: 'interrupted', correct: false });
      x.remainingMs = Math.min(x.remainingMs, ev.remainingMs);
      s.step = { name: x.answers.length >= x.ids.length || x.remainingMs <= 0 ? 'series-end' : 'series-paused', s: ev.s };
      break;
    }
    case 'RL_RESUMED': s.step = { name: 'series', s: ev.s }; break;
    case 'RL_TIME_UP': { const x = cur(); x.timeUp = true; x.remainingMs = 0; s.step = { name: 'series-end', s: ev.s }; break; }
    case 'RL_NEXT': cur().done = true; advance(s); break;
    case 'TB_STARTED':
      s.tiebreak.current = { series: ev.series, units: ev.units };
      addSeries(s, { round: -1, tb: ev.series, units: ev.units, reservation: ev.reservation, ms: RL.tbMs, max: RL.tbPerSeries });
      break;
    case 'TB_SHARED': finish(s, s.tiebreak.units, true, true); break;
  }
}

function advance(s) {
  const next = s.series.find(x => !x.done);
  if (next) { s.step = { name: 'handoff', s: next.index }; return; }
  const last = s.series[s.series.length - 1];
  if (last.tb != null) return afterTiebreak(s, last.tb);
  if (last.round + 1 < s.meta.plan.rounds) { s.step = { name: 'vote', round: last.round + 1 }; return; }
  const top = standingsRelais(s).filter(r => r.rank === 1).map(r => r.unit);
  if (top.length > 1) { s.tiebreak = { units: top, series: 0, history: [] }; s.step = { name: 'tiebreak-intro', series: 0, units: top }; }
  else finish(s, top, false);
}

function afterTiebreak(s, series) {
  const rows = s.series.filter(x => x.tb === series).map(x => ({ unit: x.unit, score: seriesScore(x) }));
  const best = Math.max(...rows.map(r => r.score));
  const leaders = rows.filter(r => r.score === best).map(r => r.unit);
  s.tiebreak.history.push({ series, rows });
  if (leaders.length === 1) return finish(s, leaders, false, true);
  if (series + 1 >= RL.tbSeriesMax) return finish(s, leaders, true, true);
  s.tiebreak.units = leaders; s.tiebreak.series = series + 1;
  s.step = { name: 'tiebreak-intro', series: series + 1, units: leaders };
}

function finish(s, winners, shared, byTiebreak = false) { s.result = { winners, shared, byTiebreak }; s.step = { name: 'podium' }; }

export function seriesScore(x) { return x.answers.filter(a => a.correct).length; }

export function scoresRelais(s) {
  const out = s.meta.units.map(() => 0);
  for (const x of s.series) if (x.tb == null) out[x.unit] += seriesScore(x);
  return out;
}

export function standingsRelais(s) {
  const rows = scoresRelais(s).map((score, unit) => ({ unit, score })).sort((a, b) => b.score - a.score || a.unit - b.unit);
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
  return rows;
}

/** Questions réellement montrées (les autres restent « jamais vues »). */
export function shownIds(s) {
  return s.series.flatMap(x => x.ids.slice(0, Math.min(x.ids.length, x.answers.length + (x.timeUp && x.answers.length < x.ids.length ? 1 : 0))));
}
