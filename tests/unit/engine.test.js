import { test, assert } from '../harness.js';
import { replay, apply, scores } from '../../js/core/engine.js';
import { syntheticBank, units } from '../fixtures.js';
import { createSim, randomStrategy } from '../sim.js';

const right = (t, q) => ({ aid: 4, choice: q.solution, oralOk: true });

test('S10 · 2 équipes, Apéro, partie standard : 30 questions, 15 par équipe', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(2) });
  sim.playAll(right);
  const main = sim.state.turns.filter(t => !t.tb);
  assert.equal(main.length, 30);
  assert.equal(main.filter(t => t.unit === 0).length, 15);
  assert.equal(sim.state.rounds.length, 3);
});

test('Apéro : 1 point par bonne réponse, 0 pour une passe', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(4) });
  let k = 0;
  sim.playAll((t, q) => ({ choice: (k++ % 2 === 0) ? q.solution : 'pass' }));
  const sc = scores(sim.state);
  assert.equal(sc.reduce((a, b) => a + b, 0), 14); // 28 questions, une sur deux juste
});

test('Prise de risque : barème 1 / 2 / 4 et validation orale', () => {
  const sim = createSim({ bank: syntheticBank(20), mode: 'risque', unitsList: units(2), difficulty: 'moyen' });
  const aids = [2, 4, 0];
  let k = 0;
  sim.playAll((t, q) => ({ aid: aids[k++ % 3], choice: q.solution, oralOk: true }));
  // 15 questions par équipe : 5 de chaque aide → 5×1 + 5×2 + 5×4 = 35, puis égalité départagée.
  const sc = scores(sim.state);
  assert.equal(sc[0] + sc[1], 70);
});

test('S11 · rectification orale possible avant la question suivante, pas après', () => {
  const bank = syntheticBank(20);
  const sim = createSim({ bank, mode: 'risque', unitsList: units(2) });
  sim.vote();
  const turn = sim.state.step.turn;
  sim.push({ type: 'READY', turn });
  sim.push({ type: 'AID_CHOSEN', turn, aid: 0 });
  sim.push({ type: 'ORAL_DONE', turn });
  sim.push({ type: 'ORAL_JUDGED', turn, ok: true });
  const unit = sim.state.turns[turn].unit;
  assert.equal(scores(sim.state)[unit], 4);
  assert.ok(sim.push({ type: 'ORAL_RECTIFIED', turn, ok: false }).accepted);
  assert.equal(scores(sim.state)[unit], 0);
  sim.push({ type: 'NEXT', turn });
  assert.ok(!sim.push({ type: 'ORAL_RECTIFIED', turn, ok: true }).accepted, 'rectification refusée après la question suivante');
});

test('double appui : une seconde réponse au même tour est refusée', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(3) });
  sim.vote();
  const turn = sim.state.step.turn;
  sim.push({ type: 'READY', turn });
  const q = sim.bank.byId.get(sim.state.turns[turn].qid);
  assert.ok(sim.push({ type: 'ANSWERED', turn, choice: q.solution, correct: true }).accepted);
  assert.ok(!sim.push({ type: 'ANSWERED', turn, choice: q.solution, correct: true }).accepted);
  assert.ok(sim.push({ type: 'NEXT', turn }).accepted);
  assert.ok(!sim.push({ type: 'NEXT', turn }).accepted);
});

test('S6 · relire le journal donne exactement le même état', () => {
  const sim = createSim({ bank: syntheticBank(20), mode: 'risque', unitsList: units(4) });
  sim.playAll(randomStrategy(3));
  const again = replay(sim.events);
  assert.deepEqual(again, sim.state);
});

test('relecture : un événement en double dans le journal est détecté', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(2) });
  sim.vote();
  const turn = sim.state.step.turn;
  sim.push({ type: 'READY', turn });
  const bad = [...sim.events, { type: 'READY', turn }];
  assert.throws(() => replay(bad));
});

test('égalité en tête : départage, puis vainqueur unique ou victoire partagée', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(2) });
  sim.playAll(right, (t, q) => ({ choice: t.unit === 1 ? q.solution : 'pass' }));
  assert.deepEqual(sim.state.result.winners, [1]);
  assert.ok(sim.state.result.byTiebreak);
  const scoresAfter = scores(sim.state);
  assert.equal(scoresAfter[0], scoresAfter[1], 'le départage n’ajoute pas de points');
});

test('S9 · départage : trois séries sans vainqueur → victoire partagée', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(3) });
  sim.playAll(right, (t, q) => ({ choice: q.solution }));
  assert.ok(sim.state.result.shared);
  assert.equal(sim.state.result.winners.length, 3);
  assert.equal(sim.state.tiebreak.history.length, 3);
});

test('départage : seules les unités qui ont trouvé restent en lice', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(3) });
  let series0 = true;
  sim.playAll(right, (t, q) => {
    if (t.tb.series === 0) return { choice: t.unit === 2 ? 'pass' : q.solution };
    return { choice: t.unit === 0 ? q.solution : 'pass' };
  });
  assert.deepEqual(sim.state.result.winners, [0]);
  assert.deepEqual(sim.state.tiebreak.history[0].right.sort(), [0, 1]);
});

test('ordre : la première place tourne à chaque tour', () => {
  const sim = createSim({ bank: syntheticBank(20), unitsList: units(4) });
  sim.playAll(right);
  const firsts = [...new Set(sim.state.turns.filter(t => !t.tb && t.pos === 0).map(t => t.tour))]
    .map(g => sim.state.turns.find(t => !t.tb && t.tour === g && t.pos === 0).unit);
  assert.equal(new Set(firsts.slice(0, 4)).size, 4);
});
