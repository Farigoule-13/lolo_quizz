// Tests du Contre-la-montre (js/core/relais.js).
import { test, assert } from '../harness.js';
import { relaisCreatedEvent, RL, shownIds, scoresRelais, standingsRelais } from '../../js/core/relais.js';
import { applyEvent, replayEvents, usedQuestionIds } from '../../js/core/game.js';

const units = (n) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, name: `U${i}`, members: [] }));
const res = (round, n, tours = RL.perSeries) => Array.from({ length: tours }, (_, t) => ({ level: 1 + (t % 3), ids: Array.from({ length: n }, (_, p) => `r${round}-t${t}-p${p}`) }));
function game(n = 3, express = false) {
  const g = { events: [], s: { meta: null } };
  g.do = (ev, ok = true) => { const r = applyEvent(g.s, ev); assert.equal(r.accepted, ok, `${ev.type} ${r.reason ?? ''}`); if (r.accepted) { g.s = r.state; g.events.push(ev); } return r; };
  g.do(relaisCreatedEvent({ gameId: 'g', config: 'solo', units: units(n), difficulty: 'melange', express, seed: 'graine', composition: 'c' }));
  return g;
}
const vote = (g, round) => g.do({ type: 'VOTE_LOCKED', round, proposals: ['t'], counts: { t: 1 }, theme: 't', tied: [], reservation: res(round, g.s.meta.units.length) });
/** Joue la série courante : `right` bonnes réponses puis fin selon `end` ('all' | 'time'). */
function play(g, right, end = 'time', total = RL.perSeries) {
  const s = g.s.step.s;
  g.do({ type: 'READY', s });
  let k = 0;
  for (; k < total && (end === 'all' || k < right + 1); k++) {
    if (end === 'time' && k === right) { g.do({ type: 'RL_TIME_UP', s, k }); break; }
    g.do({ type: 'RL_ANSWER', s, k, choice: 0, correct: k < right, remainingMs: 40000 - k * 1000 });
  }
  assert.equal(g.s.step.name, 'series-end');
  g.do({ type: 'RL_NEXT', s });
}

test('Relais : séries de 10 questions au plus, ordre de passage qui tourne, scores et questions montrées', () => {
  const g = game(3);
  vote(g, 0);
  assert.equal(g.s.series.length, 3);
  const firstOrder = g.s.series.map(x => x.unit);
  assert.deepEqual(g.s.series.map(x => x.levels.join()), Array(3).fill(g.s.series[0].levels.join()), 'mêmes niveaux pour tous');
  play(g, 4); play(g, 10, 'all'); play(g, 2);
  assert.equal(g.s.step.name, 'vote');
  vote(g, 1);
  assert.deepEqual(g.s.series.slice(3).map(x => x.unit), [...firstOrder.slice(1), firstOrder[0]], 'rotation');
  const sc = scoresRelais(g.s);
  assert.equal(sc[firstOrder[1]], 10);
  // Montrées : 4 + 1 (temps écoulé) ; 10 ; 2 + 1.
  assert.equal(shownIds(g.s).length, 5 + 10 + 3);
  assert.ok(!shownIds(g.s).includes(g.s.series[0].ids[5]), 'questions non montrées : jamais vues');
});

test('Relais : double appui refusé, réponse hors série refusée', () => {
  const g = game(2); vote(g, 0);
  g.do({ type: 'READY', s: 0 });
  g.do({ type: 'RL_ANSWER', s: 0, k: 0, choice: 1, correct: true, remainingMs: 44000 });
  g.do({ type: 'RL_ANSWER', s: 0, k: 0, choice: 2, correct: false, remainingMs: 43900 }, false);
  g.do({ type: 'RL_ANSWER', s: 1, k: 0, choice: 2, correct: false, remainingMs: 43900 }, false);
  g.do({ type: 'READY', s: 0 }, false);
});

test('Relais : pause (D6) — question affichée comptée comme passée, temps figé, reprise', () => {
  const g = game(2); vote(g, 0);
  g.do({ type: 'READY', s: 0 });
  g.do({ type: 'RL_ANSWER', s: 0, k: 0, choice: 0, correct: true, remainingMs: 40000 });
  g.do({ type: 'RL_PAUSED', s: 0, k: 1, remainingMs: 31000 });
  assert.equal(g.s.step.name, 'series-paused');
  const x = g.s.series[0];
  assert.equal(x.answers[1].choice, 'interrupted'); assert.equal(x.remainingMs, 31000);
  g.do({ type: 'RL_ANSWER', s: 0, k: 2, choice: 0, correct: true, remainingMs: 30000 }, false);
  g.do({ type: 'RL_RESUMED', s: 0 });
  g.do({ type: 'RL_ANSWER', s: 0, k: 2, choice: 0, correct: true, remainingMs: 35000 });
  assert.equal(g.s.series[0].remainingMs, 31000, 'le temps restant ne remonte jamais');
  assert.equal(scoresRelais(g.s)[g.s.series[0].unit], 2);
  // Rejouer le journal donne le même état.
  assert.deepEqual(replayEvents(g.events), g.s);
});

test('Relais : égalité → mini-relais de 20 s, le meilleur gagne ; sinon on recommence, partage après 3', () => {
  const g = game(2, true); vote(g, 0);
  play(g, 3); play(g, 3);
  assert.equal(g.s.step.name, 'tiebreak-intro');
  for (let sr = 0; sr < 3; sr++) {
    g.do({ type: 'TB_STARTED', series: sr, units: g.s.step.units, reservation: res(`tb${sr}`, 2, RL.tbPerSeries) });
    assert.equal(g.s.series.at(-1).totalMs, RL.tbMs); assert.equal(g.s.series.at(-1).ids.length, RL.tbPerSeries);
    play(g, 1, 'time', RL.tbPerSeries); play(g, 1, 'time', RL.tbPerSeries);
  }
  assert.equal(g.s.step.name, 'podium'); assert.ok(g.s.result.shared);
  assert.deepEqual(scoresRelais(g.s), [3, 3], 'le départage ne change pas les scores');
  const h = game(2, true); vote(h, 0); play(h, 3); play(h, 3);
  h.do({ type: 'TB_STARTED', series: 0, units: h.s.step.units, reservation: res('tb0', 2, RL.tbPerSeries) });
  play(h, 2, 'time', RL.tbPerSeries); play(h, 4, 'time', RL.tbPerSeries);
  assert.equal(h.s.step.name, 'podium'); assert.ok(h.s.result.byTiebreak && !h.s.result.shared);
  assert.equal(h.s.result.winners[0], h.s.series.at(-1).unit);
  assert.equal(standingsRelais(h.s)[0].rank, 1);
  assert.ok(usedQuestionIds(h.s).length > 0);
});

test('Relais : partie express (1 manche) sans égalité → podium', () => {
  const g = game(3, true); vote(g, 0);
  play(g, 5); play(g, 2); play(g, 0);
  assert.equal(g.s.step.name, 'podium'); assert.equal(g.s.result.winners.length, 1);
});
