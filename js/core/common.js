// Moteur des modes à questions communes : Le Grand Pari (v0.2.0).
// Même principe que engine.js : l'état est recalculé à partir d'un journal d'événements ; tout événement
// inattendu (double appui, rechargement) est refusé. Les tirages aléatoires (questions, jokers des paliers)
// sont faits par l'application et portés par les événements, pour que la relecture ne dépende de rien d'autre.
import { rngFor, shuffle } from './rng.js';

export const JOKERS = ['echo', 'double', 'bouclier', 'vol'];
export const GP = {
  perRound: [10, 10, 10], expressPerRound: [4, 4, 4],
  points: [1, 2, 3], betRound: 2, maxBet: 2, royalBet: 3,
  startHand: { echo: 1, double: 1, bouclier: 0, vol: 0 },
  sprintMax: 15, palierRandom: 3, palierChoice: 5,
  tiebreakSeries: 3,
};

export function gpCreatedEvent({ gameId, mode = 'grandpari', config, units, difficulty, think = 15, express = false, perRound: per = null, points = null, themesOff = [], opts = null, seed, composition }) {
  const perRound = per ? [per, per, per] : express ? GP.expressPerRound : GP.perRound;
  const plan = { rounds: perRound.length, perRound, total: perRound.reduce((a, b) => a + b, 0), sprintAfter: perRound[0] + perRound[1] };
  const order = shuffle(rngFor(seed, 'ordre'), units.map((_, i) => i));
  if (points) plan.points = points;
  const ev = { type: 'GAME_CREATED', engine: 'common', gameId, mode, config, units, difficulty, think, express, seed, plan, order, composition };
  if (themesOff?.length) ev.themesOff = themesOff;
  if (opts) ev.opts = opts;
  return ev;
}

export function emptyCommon() {
  return { seq: 0, meta: null, rounds: [], questions: [], hands: [], royal: [], sprint: null, step: { name: 'none' }, tiebreak: null, result: null };
}

export function applyCommon(state, ev) {
  const reason = refuse(state, ev);
  if (reason) return { state, accepted: false, reason };
  const s = structuredClone(state);
  s.seq++;
  reduce(s, ev);
  return { state: s, accepted: true };
}

// ---------- Contrôles ----------
function refuse(s, ev) {
  if (ev.type === 'GAME_CREATED') return s.meta ? 'partie déjà créée' : null;
  if (!s.meta) return 'aucune partie';
  const st = s.step, n = s.meta.units.length;
  const atQ = (name) => st.name === name && ev.n === st.n;
  switch (ev.type) {
    case 'VOTE_LOCKED': return st.name === 'vote' && ev.round === st.round && Array.isArray(ev.items) && ev.items.length === s.meta.plan.perRound[ev.round] ? null : 'pas de vote en cours';
    case 'BETS_LOCKED': {
      if (!atQ('gp-bets')) return 'mises déjà verrouillées';
      const sc = computeScores(s).scores;
      for (let u = 0; u < n; u++) {
        const b = ev.bets?.[u] ?? 0;
        if (!Number.isInteger(b) || b < 0 || b > betCap(s, u, sc)) return `mise invalide pour l'unité ${u}`;
      }
      return null;
    }
    case 'READ_DONE': return atQ('gp-read') ? null : 'lecture déjà faite';
    case 'JOKERS_LOCKED': {
      if (!atQ('gp-jokers')) return 'jokers déjà verrouillés';
      for (const [u, j] of Object.entries(ev.jokers ?? {})) {
        if (!j) continue;
        const r = jokerProblem(s, Number(u), j, st.n);
        if (r) return r;
      }
      return null;
    }
    case 'GRID_LOCKED': {
      if (!atQ('gp-grid')) return 'grille déjà validée';
      if (![0, 1, 2, 3].includes(ev.solution)) return 'solution manquante';
      for (let u = 0; u < n; u++) if (!validAnswer(ev.answers?.[u])) return `réponse manquante pour l'unité ${u}`;
      return null;
    }
    case 'ANSWER_CORRECTED': return atQ('gp-correction') && validAnswer(ev.to) && ev.unit >= 0 && ev.unit < n ? null : 'correction impossible';
    case 'NEXT_Q': return atQ('gp-correction') ? null : 'déjà passé';
    case 'SPRINT_STARTED': return st.name === 'sprint-intro' && Array.isArray(ev.ids) ? null : 'pas de Sprint';
    case 'SPRINT_LOCKED': {
      if (st.name !== 'sprint-q' || ev.k !== st.k || typeof ev.solution !== 'boolean') return 'affirmation déjà validée';
      for (const u of activeSprinters(s)) if (![true, false, 'pass'].includes(ev.answers?.[u])) return `réponse manquante pour l'unité ${u}`;
      for (const u of reachingPalier(s, ev, GP.palierRandom)) if (!JOKERS.includes(ev.draws?.[u])) return 'tirage de joker manquant';
      return null;
    }
    case 'SPRINT_CHOICE': return st.name === 'sprint-reveal' && s.sprint.pending.includes(ev.unit) && JOKERS.includes(ev.joker) ? null : 'choix impossible';
    case 'SPRINT_NEXT': return st.name === 'sprint-reveal' && ev.k === st.k && !s.sprint.pending.length ? null : 'choix de joker en attente';
    case 'TB_STARTED': return st.name === 'tiebreak-intro' && ev.series === st.series && typeof ev.qid === 'string' ? null : 'pas de départage';
    case 'TB_SHARED': return st.name === 'tiebreak-intro' && ev.series === st.series ? null : 'pas de départage';
    case 'TB_LOCKED': {
      if (st.name !== 'tb-grid' || ev.series !== st.series || ![0, 1, 2, 3].includes(ev.solution)) return 'départage déjà validé';
      for (const u of st.units) if (!validAnswer(ev.answers?.[u])) return 'réponse manquante';
      return null;
    }
    case 'TB_NEXT': return st.name === 'tb-result' && ev.series === st.series ? null : 'déjà passé';
    default: return `événement inconnu ${ev.type}`;
  }
}

const validAnswer = (a) => a === 'pass' || [0, 1, 2, 3].includes(a);

export function betCap(s, u, scores) {
  return Math.min(scores[u], s.royal[u] ? GP.royalBet : GP.maxBet);
}

/** Problème éventuel d'un joker annoncé par l'unité u à la question n (null si valable). */
export function jokerProblem(s, u, j, n) {
  if (!JOKERS.includes(j.type)) return 'joker inconnu';
  if ((s.hands[u]?.[j.type] ?? 0) < 1) return 'joker absent de la main';
  const q = s.questions[n];
  if (j.type === 'bouclier' && q.round !== GP.betRound) return 'le Bouclier ne sert qu’en manche 3';
  if (j.type === 'echo' || j.type === 'vol') {
    if (!Number.isInteger(j.target) || j.target === u || j.target < 0 || j.target >= s.meta.units.length) return 'cible invalide';
  }
  return null;
}

/** Jokers utilisables par l'unité u à la question n. */
export function usableJokers(s, u, n) {
  return JOKERS.filter(t => !jokerProblem(s, u, { type: t, target: t === 'echo' || t === 'vol' ? (u + 1) % s.meta.units.length : undefined }, n));
}

// ---------- Réduction ----------
function reduce(s, ev) {
  switch (ev.type) {
    case 'GAME_CREATED': {
      const { type, ...meta } = ev;
      s.meta = meta;
      s.hands = meta.units.map(() => ({ ...GP.startHand }));
      s.royal = meta.units.map(() => false);
      s.step = { name: 'vote', round: 0 };
      break;
    }
    case 'VOTE_LOCKED': {
      s.rounds[ev.round] = { proposals: ev.proposals, counts: ev.counts, theme: ev.theme, tied: ev.tied ?? [] };
      for (const it of ev.items) s.questions.push({ n: s.questions.length, round: ev.round, qid: it.id, level: it.level, theme: ev.theme, bets: null, jokers: {}, answers: null, solution: null, corrections: [] });
      s.step = firstStep(s, firstOfRound(s, ev.round));
      break;
    }
    case 'BETS_LOCKED': s.questions[ev.n].bets = normBets(s, ev.bets); s.step = { name: 'gp-read', n: ev.n }; break;
    case 'READ_DONE': s.step = { name: anyJoker(s, ev.n) ? 'gp-jokers' : 'gp-grid', n: ev.n }; break;
    case 'JOKERS_LOCKED': {
      const q = s.questions[ev.n];
      for (const [u, j] of Object.entries(ev.jokers ?? {})) {
        if (!j) continue;
        q.jokers[u] = { type: j.type, target: j.target ?? null };
        s.hands[u][j.type]--;
      }
      s.step = { name: 'gp-grid', n: ev.n };
      break;
    }
    case 'GRID_LOCKED': {
      const q = s.questions[ev.n];
      q.answers = { ...ev.answers }; q.solution = ev.solution;
      s.step = { name: 'gp-correction', n: ev.n };
      break;
    }
    case 'ANSWER_CORRECTED': {
      const q = s.questions[ev.n];
      q.corrections.push({ unit: ev.unit, from: q.answers[ev.unit], to: ev.to });
      q.answers[ev.unit] = ev.to;
      break;
    }
    case 'NEXT_Q': {
      // Le Sprint a lieu après la première question de la dernière manche (Q21 en partie standard).
      const next = ev.n + 1;
      if (ev.n === s.meta.plan.sprintAfter && !s.sprint) { s.step = { name: 'sprint-intro' }; break; }
      goToQuestion(s, next);
      break;
    }
    case 'SPRINT_STARTED': {
      s.sprint = { ids: ev.ids.slice(0, GP.sprintMax), k: 0, rows: [], streak: s.meta.units.map(() => 0), paliers: s.meta.units.map(() => ({})), done: s.meta.units.map(() => false), pending: [] };
      if (!s.sprint.ids.length) { goToQuestion(s, s.meta.plan.sprintAfter + 1); break; }
      s.step = { name: 'sprint-q', k: 0 };
      break;
    }
    case 'SPRINT_LOCKED': {
      const sp = s.sprint;
      const active = activeSprinters(s);
      const row = { k: ev.k, solution: ev.solution, answers: {}, events: [] };
      for (const u of active) {
        const a = ev.answers[u];
        row.answers[u] = a;
        sp.streak[u] = a === ev.solution ? sp.streak[u] + 1 : 0;
        if (sp.streak[u] >= GP.palierRandom && !sp.paliers[u][3]) {
          sp.paliers[u][3] = { k: ev.k, joker: ev.draws[u] };
          s.hands[u][ev.draws[u]]++;
          row.events.push({ unit: u, palier: 3, joker: ev.draws[u] });
        }
        if (sp.streak[u] >= GP.palierChoice && !sp.paliers[u][5]) {
          sp.paliers[u][5] = { k: ev.k };
          s.royal[u] = true; sp.done[u] = true; sp.pending.push(u);
          row.events.push({ unit: u, palier: 5 });
        }
      }
      sp.rows.push(row);
      s.step = { name: 'sprint-reveal', k: ev.k };
      break;
    }
    case 'SPRINT_CHOICE': {
      s.hands[ev.unit][ev.joker]++;
      s.sprint.paliers[ev.unit][5].joker = ev.joker;
      s.sprint.pending = s.sprint.pending.filter(u => u !== ev.unit);
      break;
    }
    case 'SPRINT_NEXT': {
      const sp = s.sprint;
      const k = ev.k + 1;
      if (k >= sp.ids.length || sp.done.every(Boolean)) { sp.finished = true; goToQuestion(s, s.meta.plan.sprintAfter + 1); }
      else { sp.k = k; s.step = { name: 'sprint-q', k }; }
      break;
    }
    case 'TB_STARTED': {
      s.tiebreak.rows.push({ series: ev.series, units: s.step.units.slice(), qid: ev.qid, answers: null, solution: null });
      s.step = { name: 'tb-grid', series: ev.series, units: s.step.units };
      break;
    }
    case 'TB_LOCKED': {
      const row = s.tiebreak.rows[s.tiebreak.rows.length - 1];
      row.answers = { ...ev.answers }; row.solution = ev.solution;
      row.right = row.units.filter(u => ev.answers[u] === ev.solution);
      s.step = { name: 'tb-result', series: ev.series, units: s.step.units };
      break;
    }
    case 'TB_NEXT': {
      const row = s.tiebreak.rows[s.tiebreak.rows.length - 1];
      const remaining = row.right.length ? row.right : row.units;
      if (remaining.length === 1) finish(s, remaining, false, true);
      else if (ev.series + 1 >= GP.tiebreakSeries) finish(s, remaining, true, true);
      else s.step = { name: 'tiebreak-intro', series: ev.series + 1, units: remaining };
      break;
    }
    case 'TB_SHARED': finish(s, s.step.units, true, true); break;
  }
}

function normBets(s, bets) { return Object.fromEntries(s.meta.units.map((_, u) => [u, bets?.[u] ?? 0])); }
function firstOfRound(s, r) { return s.questions.findIndex(q => q.round === r); }
function firstStep(s, n) { return { name: s.questions[n].round === GP.betRound ? 'gp-bets' : 'gp-read', n }; }
function anyJoker(s, n) { return s.meta.units.some((_, u) => usableJokers(s, u, n).length > 0); }
export function activeSprinters(s) { return s.meta.units.map((_, u) => u).filter(u => !s.sprint.done[u]); }
function reachingPalier(s, ev, palier) {
  return activeSprinters(s).filter(u => ev.answers?.[u] === ev.solution && s.sprint.streak[u] + 1 >= palier && !s.sprint.paliers[u][palier]);
}

function goToQuestion(s, n) {
  if (n < s.questions.length) { s.step = firstStep(s, n); return; }
  const nextRound = s.questions[s.questions.length - 1].round + 1;
  if (nextRound < s.meta.plan.rounds) { s.step = { name: 'vote', round: nextRound }; return; }
  endOfGame(s);
}

function endOfGame(s) {
  const st = standingsCommon(s);
  const top = st.filter(r => r.rank === 1).map(r => r.unit);
  if (top.length > 1) { s.tiebreak = { rows: [] }; s.step = { name: 'tiebreak-intro', series: 0, units: top }; }
  else finish(s, top, false, false);
}

function finish(s, winners, shared, byTiebreak) { s.result = { winners, shared, byTiebreak }; s.step = { name: 'podium' }; }

// ---------- Barème ----------
/**
 * Recalcule les scores question par question. Renvoie { scores, perQuestion: [{ deltas, details }] }.
 * details[u] = { ok, base, bet, betLost, echo, vol, volSubi, saved }
 */
export function computeScores(s) {
  const n = s.meta.units.length;
  const scores = Array(n).fill(0);
  const perQuestion = [];
  for (const q of s.questions) {
    if (!q.answers) break;
    const pts = (s.meta.plan.points ?? GP.points)[q.round];
    const ok = (u) => q.answers[u] === q.solution;
    const deltas = Array(n).fill(0), details = [];
    for (let u = 0; u < n; u++) {
      const j = q.jokers[u];
      const bet = q.round === GP.betRound ? (q.bets?.[u] ?? 0) : 0;
      const d = { ok: ok(u), pass: q.answers[u] === 'pass', base: 0, bet: 0, echo: 0, vol: 0, volSubi: 0, saved: 0, joker: j?.type ?? null, target: j?.target ?? null };
      if (d.ok) {
        d.base = pts * (j?.type === 'double' ? 2 : 1);
        d.bet = bet;
      } else {
        if (bet) { if (j?.type === 'bouclier') d.saved = bet; else d.bet = -bet; }
        if (j?.type === 'echo' && !d.pass && ok(j.target)) d.echo = 1;
      }
      deltas[u] = d.base + d.bet + d.echo;
      details.push(d);
    }
    // Vol en dernier : la cible doit avoir au moins un point avant la question.
    for (let u = 0; u < n; u++) {
      const j = q.jokers[u];
      if (j?.type === 'vol' && ok(u) && !ok(j.target) && scores[j.target] + deltas[j.target] > 0) {
        deltas[u] += 1; deltas[j.target] -= 1; details[u].vol = 1; details[j.target].volSubi += 1;
      }
    }
    for (let u = 0; u < n; u++) scores[u] = Math.max(0, scores[u] + deltas[u]);
    perQuestion.push({ n: q.n, deltas, details });
  }
  return { scores, perQuestion };
}

export function standingsCommon(s) {
  const sc = computeScores(s).scores;
  const rows = sc.map((score, unit) => ({ unit, score })).sort((a, b) => b.score - a.score || a.unit - b.unit);
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
  return rows;
}

/** Ordre des annonces de jokers à la question n : tourne d'une unité à chaque question. */
export function announceOrder(s, n) {
  const o = s.meta.order, k = o.length;
  return o.map((_, i) => o[(i + n) % k]);
}
