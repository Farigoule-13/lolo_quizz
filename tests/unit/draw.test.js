import { test, assert } from '../harness.js';
import { planTours, voteProposals, voteWinner, reserveRound, choiceOrder, twoChoices, themeFeasible } from '../../js/questions/draw.js';
import { syntheticBank } from '../fixtures.js';

test('S22 · plan : 4, 8 et 12 unités → 28, 32 et 24 questions', () => {
  assert.deepEqual([4, 8, 12].map(n => planTours(n).questions), [28, 32, 24]);
  assert.deepEqual(planTours(4).toursPerRound, [3, 2, 2]);
  assert.deepEqual(planTours(8).toursPerRound, [2, 1, 1]);
  assert.deepEqual(planTours(12).toursPerRound, [1, 1]);
  assert.deepEqual(planTours(2).toursPerRound, [5, 5, 5]);
  assert.deepEqual(planTours(3).toursPerRound, [4, 3, 3]);
});

test('plan : chaque total est un multiple du nombre d’unités', () => {
  for (let n = 2; n <= 12; n++) { const p = planTours(n); assert.equal(p.questions % n, 0); assert.ok(p.rounds >= 1 && p.rounds <= 3); }
});

test('partie express : environ 12 questions', () => {
  assert.equal(planTours(4, 12).questions, 12);
  assert.equal(planTours(5, 12).questions, 10);
});

test('S16 · vote : Quiz général toujours proposé, thème joué exclu', () => {
  const bank = syntheticBank(20);
  const p = voteProposals(bank, { seed: 1, round: 1, difficulty: 'melange', tours: 2, units: 4, excluded: new Set(), played: ['films'] });
  assert.equal(p[0], 'quiz-general');
  assert.equal(p.length, 4);
  assert.ok(!p.includes('films'));
});

test('S15 · égalité de vote : tirage reproductible avec la même graine', () => {
  const props = ['quiz-general', 'films', 'series-tv', 'sport'];
  const counts = { 'quiz-general': 1, films: 3, 'series-tv': 3, sport: 1 };
  const a = voteWinner(99, 0, props, counts), b = voteWinner(99, 0, props, counts);
  assert.equal(a.winner, b.winner);
  assert.deepEqual(a.tied, ['films', 'series-tv']);
  assert.ok(['films', 'series-tv'].includes(a.winner));
});

test('vote sans égalité : le plus de voix gagne', () => {
  assert.equal(voteWinner(1, 0, ['a', 'b'], { a: 1, b: 4 }).winner, 'b');
});

test('réservation : même niveau pour toutes les unités d’un tour, aucune répétition', () => {
  const bank = syntheticBank(20);
  const res = reserveRound(bank, { seed: 5, round: 0, theme: 'quiz-general', difficulty: 'melange', tours: 3, units: 4, excluded: new Set() });
  const all = res.flatMap(r => r.ids);
  assert.equal(new Set(all).size, 12);
  for (const r of res) for (const id of r.ids) assert.equal(bank.byId.get(id).niveau, r.level);
});

test('réservation : difficulté fixe respectée', () => {
  const bank = syntheticBank(20);
  const res = reserveRound(bank, { seed: 5, round: 0, theme: 'sport', difficulty: 'difficile', tours: 3, units: 4, excluded: new Set() });
  assert.ok(res.every(r => r.level === 3));
  assert.ok(res.flatMap(r => r.ids).every(id => bank.byId.get(id).theme === 'sport'));
});

test('S17 · stock insuffisant : thème non faisable, réservation impossible', () => {
  const bank = syntheticBank(2);
  assert.ok(!themeFeasible(bank, 'sport', 'difficile', 3, 4, new Set()));
  assert.equal(reserveRound(bank, { seed: 1, round: 0, theme: 'sport', difficulty: 'difficile', tours: 3, units: 4, excluded: new Set() }), null);
});

test('réservation : les questions jamais vues passent en premier', () => {
  const bank = syntheticBank(20, ['sport']);
  const seenEver = {};
  bank.qcm.forEach(q => { if (q.niveau === 1) seenEver[q.id] = 1000; });
  seenEver['test-sport-1-7'] = 0;
  delete seenEver['test-sport-1-7'];
  const res = reserveRound(bank, { seed: 3, round: 0, theme: 'sport', difficulty: 'facile', tours: 1, units: 1, excluded: new Set(), seenEver });
  assert.equal(res[0].ids[0], 'test-sport-1-7');
});

test('mélange des choix : permutation stable et complète', () => {
  const a = choiceOrder(7, 'q1'), b = choiceOrder(7, 'q1');
  assert.deepEqual(a, b);
  assert.deepEqual(a.slice().sort(), [0, 1, 2, 3]);
});

test('Deux choix : contient toujours la solution et un leurre', () => {
  for (let s = 0; s < 50; s++) {
    const two = twoChoices(s, 'q' + s, 2);
    assert.equal(two.length, 2); assert.ok(two.includes(2)); assert.ok(two[0] !== two[1]);
  }
});
