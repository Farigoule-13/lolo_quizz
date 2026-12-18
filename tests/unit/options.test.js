// Réglages par mode (v0.8.0) : valeurs par défaut, longueur, durée, barèmes, relecture des anciennes parties.
import { test, assert } from '../harness.js';
import { optionsFor, MODE_OPTIONS } from '../../js/core/options.js';
import { gameCreatedEvent, turnPoints, apply, emptyState } from '../../js/core/engine.js';
import { gpCreatedEvent, applyCommon, emptyCommon, computeScores } from '../../js/core/common.js';
import { relaisCreatedEvent } from '../../js/core/relais.js';
import { duelCreatedEvent, fauteuilCreatedEvent, duelPoints, blockScores } from '../../js/core/duel.js';
import { applyEvent } from '../../js/core/game.js';
import { aidsOf } from '../../js/modes/registry.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, name: `J${i + 1}`, members: [`p${i}`] }));
const base = (n) => ({ gameId: 'g', config: 'solo', units: mk(n), difficulty: 'melange', seed: 'o', composition: 'c' });

test('options : valeurs des règles par défaut, valeurs inconnues ignorées, « express » = plus courte', () => {
  assert.deepEqual(optionsFor('apero'), { length: 30, series: null, scale: null, scaleIndex: null, themesOff: [], express: false });
  assert.equal(optionsFor('apero', {}, true).length, 12, 'ancien interrupteur express');
  assert.equal(optionsFor('apero', { length: 17 }).length, 30, 'valeur hors liste → défaut');
  assert.deepEqual(optionsFor('risque', { scale: 1 }).scale, [1, 3, 5]);
  assert.deepEqual(optionsFor('risque', { scale: 9 }).scale, [1, 2, 4]);
  assert.equal(optionsFor('relais', { series: 60 }).series, 60);
  assert.ok(optionsFor('duel', { length: 3 }).express);
  assert.deepEqual(optionsFor('scene', { themesOff: ['films'] }).themesOff, [], 'Tous en scène : pas de filtre de thèmes');
  assert.deepEqual(optionsFor('grandpari', { themesOff: ['films', 'films'] }).themesOff, ['films']);
  for (const [mode, spec] of Object.entries(MODE_OPTIONS)) if (spec.length) assert.ok(spec.length.values.includes(spec.length.def), `${mode} : défaut dans la liste`);
});

test('options : Apéro et Prise de risque — longueur arrondie au nombre de joueurs, barème 1·3·5', () => {
  const ev = gameCreatedEvent({ ...base(4), mode: 'risque', target: 20, scale: [1, 3, 5], themesOff: ['sport'] });
  assert.equal(ev.plan.questions, 20); assert.equal(ev.plan.tours, 5);
  assert.equal(gameCreatedEvent({ ...base(3), mode: 'apero', target: 40 }).plan.questions, 39, '40 → 39 à 3 joueurs');
  const s = apply(emptyState(), ev).state;
  assert.deepEqual(s.meta.themesOff, ['sport']);
  assert.equal(turnPoints(s, { aid: 0, oralOk: true }), 5, 'Sans indice = 5');
  assert.equal(turnPoints(s, { aid: 4, answer: 1, correct: true }), 3, 'Quatre choix = 3');
  assert.deepEqual(aidsOf(s.meta).map(a => a.points), [1, 3, 5]);
  const old = apply(emptyState(), gameCreatedEvent({ ...base(4), mode: 'risque' })).state;
  assert.equal(turnPoints(old, { aid: 0, oralOk: true }), 4, 'partie sans réglage (ancienne sauvegarde) : 1·2·4');
  assert.equal(gameCreatedEvent({ ...base(4), mode: 'risque' }).scale, undefined, 'événement inchangé quand rien n’est réglé');
});

test('options : Grand Pari — 7 questions par manche, Sprint après la 15ᵉ, manches toutes à 1 point', () => {
  let s = emptyCommon();
  const push = (ev) => { const r = applyCommon(s, ev); assert.ok(r.accepted, `${ev.type} ${r.reason ?? ''}`); s = r.state; };
  push(gpCreatedEvent({ ...base(2), perRound: 7, points: [1, 1, 1] }));
  assert.deepEqual(s.meta.plan.perRound, [7, 7, 7]); assert.equal(s.meta.plan.sprintAfter, 14); assert.equal(s.meta.plan.total, 21);
  for (let round = 0; round < 2; round++) {
    push({ type: 'VOTE_LOCKED', round, proposals: ['quiz-general'], counts: { 'quiz-general': 2 }, theme: 'quiz-general', tied: [], items: Array.from({ length: 7 }, (_, i) => ({ id: `q${round}-${i}`, level: 2 })) });
    for (let i = 0; i < 7; i++) {
      const n = s.step.n;
      push({ type: 'READ_DONE', n });
      if (s.step.name === 'gp-jokers') push({ type: 'JOKERS_LOCKED', n, jokers: {} });
      push({ type: 'GRID_LOCKED', n, answers: { 0: 0, 1: 1 }, solution: 0 });
      push({ type: 'NEXT_Q', n });
    }
  }
  assert.deepEqual(computeScores(s).scores, [14, 0], 'manche 2 à 1 point au lieu de 2');
});

test('options : Contre-la-montre — 2 manches de séries de 30 s', () => {
  const ev = relaisCreatedEvent({ ...base(3), rounds: 2, seriesMs: 30000 });
  assert.equal(ev.plan.rounds, 2); assert.equal(ev.plan.seriesMs, 30000); assert.equal(ev.plan.questions, 20);
  assert.equal(relaisCreatedEvent({ ...base(3) }).plan.seriesMs, 45000);
});

test('options : Duel et Fauteuil — 4 questions par manche, barème 1·2·4, qualifications plafonnées', () => {
  const ev = duelCreatedEvent({ ...base(2), perPart: 4, scale: [1, 2, 4] });
  assert.equal(ev.plan.perPart, 4); assert.equal(ev.plan.questions, 20);
  assert.equal(duelPoints(0, ev.scale), 4); assert.equal(duelPoints(4), 3, 'sans barème : 1·3·5');
  let s = applyEvent({ meta: null }, ev).state;
  s = applyEvent(s, { type: 'ROUND_STARTED', round: 0, part: 0, themes: ['a', 'a'], ids: [['x0', 'x1', 'x2', 'x3'], ['y0', 'y1', 'y2', 'y3']] }).state;
  const turn = s.step.turn;
  for (const ev2 of [{ type: 'READY', turn }, { type: 'AID_CHOSEN', turn, aid: 0 }, { type: 'ORAL_DONE', turn }, { type: 'ORAL_JUDGED', turn, ok: true }]) s = applyEvent(s, ev2).state;
  assert.equal(blockScores(s, 0)[s.turns[turn].unit], 4, 'Cash = 4');
  assert.equal(fauteuilCreatedEvent({ ...base(4), perPart: 4 }).plan.perQualif, 4);
  assert.equal(fauteuilCreatedEvent({ ...base(7), perPart: 4 }).plan.perQualif, 3, '6 prétendants : table raccourcie');
  assert.equal(fauteuilCreatedEvent({ ...base(4), perPart: 3, express: true }).plan.perQualif, 3);
});
