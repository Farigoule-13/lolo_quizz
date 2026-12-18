// Moteur du Duel (v0.5.0, D14 du 15/12) et du Fauteuil classique (v0.6.0, D18 du 15/12).
//
// Le Duel : deux joueurs ou deux équipes, sans élimination.
//   Manche 1 : Quiz général. Manche 2 : un thème précis tiré au sort, le même pour les deux.
//   Finale (manche 3) : trois parties ; le gagnant des manches 1 et 2 (sinon le gagnant du chifoumi) choisit les thèmes.
// Le Fauteuil : 3 unités ou plus. Les manches 1 et 2 deviennent des qualifications entre les prétendants ;
//   sans champion, les deux meilleurs vont en finale ; avec un champion, le meilleur prétendant l'affronte,
//   le champion choisit les thèmes et garde le Fauteuil en cas d'égalité. Égalité pour une place qualificative :
//   barrage en mort subite (Cash).
// Chaque question : Duo (2 propositions) 1 pt, Carré (4) 3 pts, Cash (réponse libre) 5 pts.
// Même principe que les autres moteurs : journal d'événements rejouable, événements inattendus refusés.
// Les étapes de tour (handoff, aid, question, judge, correction) ont les mêmes noms et événements que
// js/core/engine.js, pour réutiliser les écrans de Prise de risque.
//
// Indices : tous les tableaux « par unité » (ids, themes, levels, scores, assigned) sont indexés par le numéro
// d'unité dans meta.units. Pour le Duel, il y a deux unités : 0 et 1. `s.fin` liste les deux finalistes.
import { rngFor, shuffle } from './rng.js';

export const DUEL = {
  perPart: 6, expressPerPart: 3, parts: 3, rounds: 3, proposals: 4,
  aids: [{ id: 2, label: 'Duo', points: 1, hint: '2 propositions' }, { id: 4, label: 'Carré', points: 3, hint: '4 propositions' }, { id: 0, label: 'Cash', points: 5, hint: 'réponse libre' }],
  tbSeriesMax: 10,
};
export const FAUTEUIL = {
  minUnits: 3,
  /** Questions par prétendant et par manche de qualification, selon le nombre de prétendants. */
  qualifPer(contenders, express = false) {
    if (express) return contenders <= 4 ? 3 : 2;
    return contenders <= 4 ? 6 : contenders <= 8 ? 3 : 2;
  },
  barrageMax: 10, // séries de barrage ; ensuite, tirage au sort
};
/** Points d'une aide : barème de la partie (`scale` = [Duo, Carré, Cash]), sinon 1 · 3 · 5. */
export function duelPoints(aid, scale = null) {
  const i = DUEL.aids.findIndex(a => a.id === aid);
  return i < 0 ? 0 : scale?.[i] ?? DUEL.aids[i].points;
}
export const isFauteuil = (s) => s?.meta?.mode === 'fauteuil';

export function duelCreatedEvent({ gameId, config, units, difficulty, express = false, perPart: pp = null, scale = null, themesOff = [], opts = null, seed, composition }) {
  if (units.length !== 2) throw new Error('Le Duel se joue à deux unités');
  const perPart = pp ?? (express ? DUEL.expressPerPart : DUEL.perPart);
  const order = shuffle(rngFor(seed, 'ordre'), [0, 1]);
  return extras({
    type: 'GAME_CREATED', engine: 'duel', mode: 'duel', gameId, config, units, difficulty, express, seed, order, composition,
    plan: { rounds: 3, parts: 3, perPart, tours: perPart, questions: perPart * 5, toursPerRound: [perPart, perPart, perPart * 3] },
  }, { scale, themesOff, opts });
}
function extras(ev, { scale, themesOff, opts }) {
  if (scale) ev.scale = scale;
  if (themesOff?.length) ev.themesOff = themesOff;
  if (opts) ev.opts = opts;
  return ev;
}

/** Fauteuil : `champion` = index de l'unité qui occupe le Fauteuil (null à la première partie), `reign` = défenses déjà réussies. */
export function fauteuilCreatedEvent({ gameId, config, units, difficulty, express = false, perPart: pp = null, scale = null, themesOff = [], opts = null, seed, composition, champion = null, reign = 0 }) {
  if (units.length < FAUTEUIL.minUnits) throw new Error('Le Fauteuil se joue à 3 unités ou plus');
  if (champion != null && !units[champion]) throw new Error('Champion inconnu');
  const contenders = units.map((_, i) => i).filter(i => i !== champion);
  const perPart = pp ?? (express ? DUEL.expressPerPart : DUEL.perPart);
  // Qualifications : jamais plus de questions que la finale ; table raccourcie quand il y a beaucoup de prétendants.
  const perQualif = express ? FAUTEUIL.qualifPer(contenders.length, true) : Math.min(perPart, FAUTEUIL.qualifPer(contenders.length, false));
  const order = shuffle(rngFor(seed, 'ordre'), units.map((_, i) => i));
  return extras({
    type: 'GAME_CREATED', engine: 'duel', mode: 'fauteuil', gameId, config, units, difficulty, express, seed, order, composition,
    champion, reign, contenders,
    plan: { rounds: 3, parts: 3, perPart, perQualif, tours: perQualif, questions: perQualif * 2 + perPart * 3, toursPerRound: [perQualif, perQualif, perPart * 3] },
  }, { scale, themesOff, opts });
}

export function emptyDuel() {
  return { seq: 0, meta: null, turns: [], blocks: [], step: { name: 'none' }, fin: null, chooser: null, chooserBy: null, parts: [], removed: [], qual: null, tiebreak: null, result: null };
}

export function applyDuel(state, ev) {
  const reason = refuse(state, ev);
  if (reason) return { state, accepted: false, reason };
  const s = structuredClone(state);
  s.seq++;
  reduce(s, ev);
  return { state: s, accepted: true };
}

/** Prétendants (manches 1 et 2). Duel : les deux unités. */
export function contendersOf(s) { return s.meta.contenders ?? [0, 1]; }
/** Joueurs d'une manche : prétendants pour les manches 1 et 2, finalistes pour la finale. */
export function playersOf(s, round) { return round < 2 ? contendersOf(s) : s.fin; }
/** Questions par unité dans une manche. */
export function perOfRound(s, round) { return round < 2 ? (s.meta.plan.perQualif ?? s.meta.plan.perPart) : s.meta.plan.perPart; }
/** L'autre finaliste. */
export function opponent(s, u) { return s.fin[0] === u ? s.fin[1] : s.fin[0]; }
/** Qui choisit à une étape de la finale. Parties 1 et 2 : le maître des thèmes choisit pour l'adversaire puis pour lui ;
 * partie 3 : il choisit le sien, puis l'adversaire choisit le sien parmi les 3 restants. */
export function picker(s, part, stage) { return part < 2 ? s.chooser : stage === 0 ? s.chooser : opponent(s, s.chooser); }
export function pickFor(s, part, stage) { return part < 2 ? (stage === 0 ? opponent(s, s.chooser) : s.chooser) : picker(s, part, stage); }

/** Ordre de passage : l'ordre tiré au sort, restreint aux joueurs, décalé de `shift`. */
function rotation(s, players, shift) {
  const ord = s.meta.order.filter(u => players.includes(u));
  const k = shift % ord.length;
  return [...ord.slice(k), ...ord.slice(0, k)];
}

function isOralTurn(s, i) { return s.turns[i]?.aid === 0; }
const N = (s) => s.meta.units.length;

function refuse(s, ev) {
  if (ev.type === 'GAME_CREATED') return s.meta ? 'partie déjà créée' : null;
  if (!s.meta) return 'aucune partie';
  const st = s.step, same = () => ev.turn === st.turn;
  switch (ev.type) {
    case 'ROUND_STARTED': {
      const want = st.name === 'round-intro' ? { round: st.round, part: 0 } : st.name === 'part-intro' ? { round: 2, part: st.part } : null;
      if (!want || ev.round !== want.round || ev.part !== want.part) return 'manche inattendue';
      if (!Array.isArray(ev.themes) || ev.themes.length !== N(s) || !Array.isArray(ev.ids) || ev.ids.length !== N(s)) return 'manche invalide';
      const per = perOfRound(s, ev.round);
      return playersOf(s, ev.round).every(u => ev.themes[u] && ev.ids[u]?.length === per) ? null : 'nombre de questions invalide';
    }
    case 'READY': return st.name === 'handoff' && same() ? null : 'pas de passage de main';
    case 'AID_CHOSEN': return st.name === 'aid' && same() && DUEL.aids.some(a => a.id === ev.aid) ? null : 'aide déjà choisie';
    case 'ANSWERED': return st.name === 'question' && same() && (ev.choice === 'pass' || ([0, 1, 2, 3].includes(ev.choice) && typeof ev.correct === 'boolean')) && !isOralTurn(s, ev.turn) ? null : 'réponse déjà enregistrée';
    case 'ORAL_DONE': return st.name === 'question' && same() && isOralTurn(s, ev.turn) ? null : 'pas de réponse orale';
    case 'ORAL_JUDGED': return st.name === 'judge' && same() && typeof ev.ok === 'boolean' ? null : 'arbitrage déjà fait';
    case 'ORAL_RECTIFIED': return st.name === 'correction' && same() && isOralTurn(s, ev.turn) && typeof ev.ok === 'boolean' ? null : 'rectification impossible';
    case 'NEXT': return st.name === 'correction' && same() ? null : 'déjà passé';
    case 'CONTINUE': return st.name === 'round-end' && ev.round === st.round && ev.part === st.part ? null : 'déjà passé';
    case 'SHIFOUMI': return st.name === 'shifoumi' && s.fin.includes(ev.winner) ? null : 'pas de chifoumi';
    case 'THEMES_OFFERED': return st.name === 'offer' && ev.part === st.part && Array.isArray(ev.proposals) && ev.proposals.length >= 2 && new Set(ev.proposals).size === ev.proposals.length ? null : 'propositions inattendues';
    case 'PICKED': {
      if (st.name !== 'pick' || ev.part !== st.part || ev.stage !== st.stage) return 'choix inattendu';
      const P = s.parts[st.part];
      return P.proposals.includes(ev.theme) && !P.picks.includes(ev.theme) ? null : 'thème indisponible';
    }
    case 'TB_STARTED': {
      if (st.name !== 'tiebreak-intro' || ev.series !== st.series || !Array.isArray(ev.ids) || ev.ids.length !== N(s)) return 'pas de départage';
      return tbUnits(s).every(u => typeof ev.ids[u] === 'string') ? null : 'question de départage manquante';
    }
    case 'TB_SHARED': return st.name === 'tiebreak-intro' && ev.series === st.series ? null : 'pas de départage';
    default: return `événement inconnu ${ev.type}`;
  }
}

/** Unités concernées par le départage en cours : groupe du barrage, ou les deux finalistes. */
export function tbUnits(s) { return s.step.kind === 'qualif' ? s.step.units : s.fin; }

function reduce(s, ev) {
  switch (ev.type) {
    case 'GAME_CREATED': {
      const { type, ...meta } = ev; s.meta = meta;
      s.fin = meta.mode === 'fauteuil' ? null : [0, 1];
      s.step = { name: 'round-intro', round: 0 };
      break;
    }
    case 'ROUND_STARTED': {
      s.blocks.push({ round: ev.round, part: ev.part, themes: ev.themes });
      const seq = rotation(s, playersOf(s, ev.round), ev.round + ev.part);
      const startIndex = s.turns.length;
      for (let t = 0; t < perOfRound(s, ev.round); t++) {
        seq.forEach((unit, pos) => {
          s.turns.push({ index: s.turns.length, round: ev.round, part: ev.part, tour: t, pos, unit, qid: ev.ids[unit][t], level: ev.levels?.[unit]?.[t] ?? null, theme: ev.themes[unit], aid: null, answer: null, oralOk: null, done: false });
        });
      }
      s.step = { name: 'handoff', turn: startIndex };
      break;
    }
    case 'READY': s.step = { name: s.turns[ev.turn].tb ? 'question' : 'aid', turn: ev.turn }; break;
    case 'AID_CHOSEN': s.turns[ev.turn].aid = ev.aid; s.step = { name: 'question', turn: ev.turn }; break;
    case 'ANSWERED': {
      const t = s.turns[ev.turn];
      t.answer = ev.choice; t.correct = ev.choice !== 'pass' && ev.correct === true; t.timedOut = !!ev.timedOut;
      s.step = { name: 'correction', turn: ev.turn };
      break;
    }
    case 'ORAL_DONE': s.step = { name: 'judge', turn: ev.turn }; break;
    case 'ORAL_JUDGED': case 'ORAL_RECTIFIED': s.turns[ev.turn].oralOk = ev.ok; s.step = { name: 'correction', turn: ev.turn }; break;
    case 'NEXT': {
      const t = s.turns[ev.turn];
      t.done = true;
      const next = s.turns.find(x => !x.done);
      if (next) s.step = { name: 'handoff', turn: next.index };
      else if (t.tb?.kind === 'qualif') afterBarrage(s, t.tb.series);
      else if (t.tb) afterTiebreak(s, t.tb.series);
      else s.step = { name: 'round-end', round: t.round, part: t.part };
      break;
    }
    case 'CONTINUE': {
      if (ev.round === 0) s.step = { name: 'round-intro', round: 1 };
      else if (ev.round === 1) {
        if (isFauteuil(s)) qualify(s);
        else {
          const w = [blockWinner(s, 0, 0), blockWinner(s, 1, 0)];
          const wins = [0, 1].map(u => w.filter(x => x === u).length);
          if (wins[0] !== wins[1]) { s.chooser = wins[0] > wins[1] ? 0 : 1; s.chooserBy = 'manches'; s.step = { name: 'offer', part: 0 }; }
          else s.step = { name: 'shifoumi' };
        }
      } else if (ev.part < DUEL.parts - 1) s.step = { name: 'offer', part: ev.part + 1 };
      else endOfFinal(s);
      break;
    }
    case 'SHIFOUMI': s.chooser = ev.winner; s.chooserBy = 'chifoumi'; s.step = { name: 'offer', part: 0 }; break;
    case 'THEMES_OFFERED': s.parts[ev.part] = { proposals: ev.proposals, picks: [], assigned: s.meta.units.map(() => null) }; s.step = { name: 'pick', part: ev.part, stage: 0 }; break;
    case 'PICKED': {
      const P = s.parts[ev.part];
      P.picks.push(ev.theme);
      P.assigned[pickFor(s, ev.part, ev.stage)] = ev.theme;
      if (ev.stage === 0) s.step = { name: 'pick', part: ev.part, stage: 1 };
      else {
        // Les deux thèmes non choisis sont retirés des choix suivants.
        s.removed.push(...P.proposals.filter(k => !P.picks.includes(k)));
        s.step = { name: 'part-intro', part: ev.part };
      }
      break;
    }
    case 'TB_STARTED': {
      const kind = s.step.kind === 'qualif' ? 'qualif' : 'final';
      const seq = rotation(s, tbUnits(s), ev.series);
      const start = s.turns.length;
      seq.forEach((unit, pos) => {
        s.turns.push({ index: s.turns.length, round: -1, part: 0, tour: 0, pos, unit, qid: ev.ids[unit], level: null, theme: null, aid: 0, answer: null, oralOk: null, done: false, tb: kind === 'qualif' ? { series: ev.series, kind } : { series: ev.series } });
      });
      s.step = { name: 'handoff', turn: start };
      break;
    }
    case 'TB_SHARED': {
      if (s.step.kind === 'qualif') { drawBarrage(s); break; }
      finish(s, [...s.fin], true, true);
      break;
    }
  }
}

/** Points d'un tour (0 tant qu'il n'est pas corrigé). */
export function duelTurnPoints(t, scale = null) {
  if (t.tb) return 0;
  const ok = t.aid === 0 ? t.oralOk === true : t.correct === true;
  return ok ? duelPoints(t.aid, scale) : 0;
}
/** Scores d'une manche (ou d'une partie de la finale), un par unité. */
export function blockScores(s, round, part = null) {
  const out = s.meta.units.map(() => 0);
  for (const t of s.turns) if (!t.tb && t.round === round && (part == null || t.part === part)) out[t.unit] += duelTurnPoints(t, s.meta.scale);
  return out;
}
/** Vainqueur d'une manche (ou d'une partie de la finale) parmi ses joueurs, null en cas d'égalité en tête. */
export function blockWinner(s, round, part = null) {
  const sc = blockScores(s, round, part), players = playersOf(s, round);
  const best = Math.max(...players.map(u => sc[u]));
  const top = players.filter(u => sc[u] === best);
  return top.length === 1 ? top[0] : null;
}
/** Total des qualifications (manches 1 et 2), un par unité. */
export function qualifScores(s) {
  const a = blockScores(s, 0), b = blockScores(s, 1);
  return a.map((x, i) => x + b[i]);
}

/** Manche en cours : celle du dernier tour joué ou de l'étape. */
export function currentRound(s) {
  if (s.step.name === 'round-intro') return Math.max(0, s.step.round - 1);
  if (['shifoumi', 'offer', 'pick', 'part-intro'].includes(s.step.name)) return s.blocks.some(b => b.round === 2) ? 2 : 1;
  const last = [...s.turns].reverse().find(t => !t.tb);
  return last ? last.round : 0;
}
/** Fauteuil : 'qualif' tant que les finalistes ne sont pas connus, puis 'final'. */
export function phaseOf(s) { return s.fin ? 'final' : 'qualif'; }

export function scoresDuel(s) {
  if (isFauteuil(s)) return phaseOf(s) === 'qualif' ? qualifScores(s) : blockScores(s, 2);
  return blockScores(s, s.step.name === 'podium' || s.tiebreak ? 2 : currentRound(s));
}
/** Classement. Fauteuil : les prétendants pendant les qualifications, puis les deux finalistes. */
export function standingsDuel(s) {
  const sc = scoresDuel(s);
  const who = isFauteuil(s) ? (phaseOf(s) === 'qualif' ? contendersOf(s) : s.fin) : [0, 1];
  const win = s.result && !s.result.shared ? s.result.winners[0] : null;
  const rows = who.map(unit => ({ unit, score: sc[unit] })).sort((a, b) => (b.unit === win) - (a.unit === win) || b.score - a.score || a.unit - b.unit);
  rows.forEach((r, i) => {
    if (s.result) r.rank = s.result.winners.includes(r.unit) ? 1 : i + 1;
    else r.rank = i > 0 && r.score === rows[0].score ? 1 : i > 0 && r.score === rows[i - 1].score ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

// ---------- Fauteuil : qualification ----------
const slotsOf = (s) => (s.meta.champion != null ? 1 : 2);

function qualify(s) {
  const sc = qualifScores(s);
  const ranked = [...contendersOf(s)].sort((a, b) => sc[b] - sc[a] || a - b);
  const slots = slotsOf(s);
  const cut = sc[ranked[slots - 1]];
  const sure = ranked.filter(u => sc[u] > cut);
  const group = ranked.filter(u => sc[u] === cut);
  if (sure.length + group.length === slots) return setFinal(s, [...sure, ...group]);
  s.qual = { sure, group, need: slots - sure.length, history: [] };
  s.step = { name: 'tiebreak-intro', kind: 'qualif', series: 0, units: [...group] };
}

// Barrage : une question en Cash par unité du groupe. Ceux qui trouvent passent si les places suffisent ;
// s'ils sont trop nombreux, eux seuls rejouent ; si personne (ou tout le monde) ne trouve, on recommence.
function afterBarrage(s, series) {
  const q = s.qual;
  const right = q.group.filter(u => s.turns.some(t => t.tb?.kind === 'qualif' && t.tb.series === series && t.unit === u && t.oralOk === true));
  q.history.push({ series, group: [...q.group], right });
  if (right.length && right.length < q.group.length) {
    if (right.length <= q.need) { q.sure.push(...right); q.need -= right.length; q.group = q.group.filter(u => !right.includes(u)); }
    else q.group = right;
  }
  if (q.need === 0) return setFinal(s, q.sure);
  if (q.group.length === q.need) return setFinal(s, [...q.sure, ...q.group]);
  if (series + 1 >= FAUTEUIL.barrageMax) return drawBarrage(s);
  s.step = { name: 'tiebreak-intro', kind: 'qualif', series: series + 1, units: [...q.group] };
}
/** Plus de questions ou trop de séries : tirage au sort reproductible. */
function drawBarrage(s) {
  const q = s.qual;
  const drawn = shuffle(rngFor(s.meta.seed, 'barrage', q.history.length), q.group).slice(0, q.need);
  q.drawn = drawn;
  setFinal(s, [...q.sure, ...drawn]);
}

function setFinal(s, qualified) {
  const sc = qualifScores(s);
  if (s.meta.champion != null) {
    s.fin = [s.meta.champion, qualified[0]];
    s.chooser = s.meta.champion; s.chooserBy = 'champion';
    s.step = { name: 'offer', part: 0 };
    return;
  }
  const [a, b] = [...qualified].sort((x, y) => sc[y] - sc[x] || x - y);
  s.fin = [a, b];
  if (sc[a] !== sc[b]) { s.chooser = a; s.chooserBy = 'qualif'; s.step = { name: 'offer', part: 0 }; }
  else s.step = { name: 'shifoumi' };
}

// ---------- Fin de partie ----------
function endOfFinal(s) {
  const w = blockWinner(s, 2);
  if (w != null) return finish(s, [w], false);
  // Fauteuil : en cas d'égalité, le champion garde le Fauteuil.
  if (isFauteuil(s) && s.meta.champion != null) return finish(s, [s.meta.champion], false, false, true);
  s.tiebreak = { series: 0, history: [] };
  s.step = { name: 'tiebreak-intro', series: 0 };
}

// Mort subite en Cash : une question chacun ; un seul juste = victoire, sinon on recommence.
function afterTiebreak(s, series) {
  const turns = s.turns.filter(t => t.tb && t.tb.kind !== 'qualif' && t.tb.series === series);
  const right = turns.filter(t => t.oralOk === true).map(t => t.unit);
  s.tiebreak.history.push({ series, right });
  if (right.length === 1) return finish(s, right, false, true);
  if (series + 1 >= DUEL.tbSeriesMax) return finish(s, [...s.fin], true, true);
  s.tiebreak.series = series + 1;
  s.step = { name: 'tiebreak-intro', series: series + 1 };
}

function finish(s, winners, shared, byTiebreak = false, kept = false) {
  s.result = { winners, shared, byTiebreak };
  if (isFauteuil(s)) {
    const ch = s.meta.champion;
    s.result.kept = ch != null && !shared && winners[0] === ch; // le champion conserve le Fauteuil
    s.result.byTieRule = kept;                                  // … grâce à l'égalité
  }
  s.step = { name: 'podium' };
}

/** Thèmes déjà pris ou retirés pendant cette partie. */
export function bannedThemes(s) { return new Set([...s.blocks.flatMap(b => b.themes.filter(Boolean)), ...s.removed, ...s.parts.flatMap(p => p?.picks ?? [])]); }
export function duelQuestionIds(s) { return s.turns.map(t => t.qid); }
