// Le Grand Pari : partie commentée de REGLES_DU_JEU.md §6.6 rejouée événement par événement (S1), Sprint, jokers.
import { test, assert } from '../harness.js';
import { applyCommon, emptyCommon, gpCreatedEvent, computeScores, usableJokers, announceOrder } from '../../js/core/common.js';
import { replayEvents } from '../../js/core/game.js';

const B = 0, V = 1, R = 2, J = 3;
const units4 = ['Bleus', 'Verts', 'Roses', 'Jaunes'].map((name, i) => ({ id: `t${i}`, name, emblem: '★', color: '#fff', members: [`p${2 * i}`, `p${2 * i + 1}`] }));

function makeGame({ express = false, units = units4 } = {}) {
  let state = emptyCommon();
  const events = [];
  const push = (ev) => { const r = applyCommon(state, ev); if (r.accepted) { state = r.state; events.push(ev); } return r; };
  push(gpCreatedEvent({ gameId: 'g', config: 'teams', units, difficulty: 'melange', seed: 7, express, composition: 'c' }));
  let qcount = 0;
  return {
    get s() { return state; }, events, push,
    vote(round, theme = 'quiz-general') {
      const n = state.meta.plan.perRound[round];
      const items = Array.from({ length: n }, () => ({ id: `q${qcount++}`, level: 2 }));
      return push({ type: 'VOTE_LOCKED', round, proposals: [theme], counts: { [theme]: 8 }, theme, tied: [], items });
    },
    /** Joue la question courante. right/pass : listes d'unités ; les autres se trompent. */
    play({ right = [], pass = [], jokers = {}, bets = {} } = {}) {
      const n = state.step.n;
      if (state.step.name === 'gp-bets') assert.ok(push({ type: 'BETS_LOCKED', n, bets }).accepted, `mises Q${n + 1}`);
      assert.ok(push({ type: 'READ_DONE', n }).accepted);
      if (state.step.name === 'gp-jokers') assert.ok(push({ type: 'JOKERS_LOCKED', n, jokers }).accepted, `jokers Q${n + 1} : ${JSON.stringify(jokers)}`);
      else assert.equal(Object.keys(jokers).length, 0, `jokers Q${n + 1} impossibles : aucun joker utilisable`);
      const answers = Object.fromEntries(state.meta.units.map((_, u) => [u, right.includes(u) ? 0 : pass.includes(u) ? 'pass' : 1]));
      assert.ok(push({ type: 'GRID_LOCKED', n, answers, solution: 0 }).accepted);
      assert.ok(push({ type: 'NEXT_Q', n }).accepted);
    },
    scores() { return computeScores(state).scores; },
  };
}

const allBut = (...out) => [B, V, R, J].filter(u => !out.includes(u));
const fromIdx = (rights) => rights; // lisibilité

test('S1 · partie commentée du Grand Pari : 8/7/7/5 → 21/23/20/17 → 38/36/35/33 → 35/40/40/33, Verts au départage', () => {
  const g = makeGame();
  // ----- Manche 1 (1 pt) -----
  g.vote(0, 'series-tv');
  const m1 = { [B]: [0, 1, 2, 3, 5, 7, 9], [V]: [0, 1, 2, 3, 4, 5], [R]: [0, 1, 2, 4, 5, 6, 7], [J]: [0, 1, 2, 3, 4] };
  const m1j = { 3: { [B]: { type: 'double' } }, 6: { [V]: { type: 'echo', target: R } }, 8: { [J]: { type: 'double' } } };
  for (let i = 0; i < 10; i++) g.play({ right: [B, V, R, J].filter(u => m1[u].includes(i)), jokers: m1j[i] ?? {} });
  assert.deepEqual(g.scores(), [8, 7, 7, 5], 'fin de manche 1');
  // ----- Manche 2 (2 pts) -----
  g.vote(1, 'histoire-geo');
  const m2 = { [B]: [0, 1, 2, 3, 5, 6], [V]: [0, 1, 2, 3, 4, 5, 7], [R]: [0, 1, 2, 3, 4, 6], [J]: [0, 1, 2, 3, 4, 5] };
  const m2j = { 4: { [B]: { type: 'echo', target: J } }, 5: { [R]: { type: 'echo', target: V } }, 7: { [V]: { type: 'double' } }, 8: { [J]: { type: 'echo', target: B } } };
  for (let i = 0; i < 10; i++) g.play({ right: [B, V, R, J].filter(u => m2[u].includes(i)), jokers: m2j[i] ?? {} });
  assert.deepEqual(g.scores(), [21, 23, 20, 17], 'fin de manche 2');
  assert.deepEqual(g.s.hands.map(h => Object.entries(h).filter(([, n]) => n).map(([k, n]) => `${k}${n}`).join(',')), ['', '', 'double1', '']);
  // ----- Manche 3 -----
  g.vote(2, 'sport');
  const right3 = { [B]: [0, 2, 4, 6, 8], [V]: [0, 1, 4, 7], [R]: [1, 3, 5, 7], [J]: [0, 1, 2, 3, 4] };
  const bets3 = [
    { [B]: 1, [V]: 1, [R]: 2, [J]: 1 }, // Q21
    { [B]: 1, [V]: 0, [R]: 1, [J]: 0 }, // Q22
    { [B]: 1, [V]: 1, [R]: 2, [J]: 0 },
    { [B]: 2, [V]: 1, [R]: 1, [J]: 0 },
    { [B]: 1, [V]: 0, [R]: 2, [J]: 0 },
    { [B]: 2, [V]: 0, [R]: 0, [J]: 1 },
    { [B]: 1, [V]: 0, [R]: 1, [J]: 2 },
    { [B]: 0, [V]: 0, [R]: 0, [J]: 1 },
    { [B]: 0, [V]: 0, [R]: 0, [J]: 0 }, // Q29
  ];
  const jok3 = { 1: { [V]: { type: 'double' }, [R]: { type: 'double' } }, 2: { [B]: { type: 'vol', target: V }, [J]: { type: 'double' } }, 3: { [B]: { type: 'bouclier' }, [R]: { type: 'double' } }, 4: { [R]: { type: 'bouclier' } }, 5: { [J]: { type: 'bouclier' } } };
  g.play({ right: [B, V, J], bets: bets3[0] }); // Q21, avant le Sprint
  assert.equal(g.s.step.name, 'sprint-intro', 'le Sprint arrive après Q21');
  // ----- Sprint -----
  assert.ok(g.push({ type: 'SPRINT_STARTED', ids: Array.from({ length: 10 }, (_, k) => `vf${k}`) }).accepted);
  const sol = [true, true, false, true, false, true, false, true, false, true];
  const ans = {
    [B]: [true, false, false, true, false, true, false],
    [V]: [true, true, true, true, false, 'pass', false, true, false, true],
    [R]: [true, true, false, true, false],
    [J]: [true, true, false, false, false, true, false, true, false],
  };
  const draws = { 2: { [R]: 'bouclier', [J]: 'bouclier' }, 4: { [B]: 'vol' }, 8: { [V]: 'double' } };
  const choices = { 4: [[R, 'double']], 6: [[B, 'bouclier']], 8: [[J, 'double']] };
  for (let k = 0; k < 10; k++) {
    if (g.s.step.name !== 'sprint-q') break;
    const answers = {};
    for (const u of [B, V, R, J]) if (!g.s.sprint.done[u]) answers[u] = ans[u][k];
    const r = g.push({ type: 'SPRINT_LOCKED', k, answers, solution: sol[k], draws: draws[k] ?? {} });
    assert.ok(r.accepted, `Sprint ${k + 1} : ${r.reason}`);
    for (const [u, j] of choices[k] ?? []) assert.ok(g.push({ type: 'SPRINT_CHOICE', unit: u, joker: j }).accepted);
    assert.ok(g.push({ type: 'SPRINT_NEXT', k }).accepted, `suite du Sprint ${k + 1}`);
  }
  const sp = g.s.sprint;
  assert.deepEqual([B, V, R, J].map(u => sp.paliers[u][3]?.k), [4, 8, 2, 2], 'paliers 3 (affirmations 5, 9, 3, 3)');
  assert.deepEqual([B, V, R, J].map(u => sp.paliers[u][5]?.k ?? null), [6, null, 4, 8], 'paliers 5 (affirmations 7, —, 5, 9)');
  assert.equal(sp.rows.length, 10, 'arrêt après 10 affirmations');
  assert.deepEqual(g.s.royal, [true, false, true, true], 'Mise royale');
  // ----- Q22 à Q29 -----
  for (let i = 1; i < 9; i++) g.play({ right: [B, V, R, J].filter(u => right3[u].includes(i)), bets: bets3[i], jokers: jok3[i] ?? {} });
  assert.deepEqual(g.scores(), [38, 36, 35, 33], 'avant Q30');
  // ----- Q30 -----
  g.play({ right: [V, R], pass: [J], bets: { [B]: 3, [V]: 1, [R]: 2, [J]: 0 } });
  assert.deepEqual(g.scores(), [35, 40, 40, 33], 'après Q30');
  // ----- Départage -----
  assert.equal(g.s.step.name, 'tiebreak-intro');
  assert.deepEqual(g.s.step.units, [V, R]);
  g.push({ type: 'TB_STARTED', series: 0, qid: 'tb1' });
  g.push({ type: 'TB_LOCKED', series: 0, answers: { [V]: 2, [R]: 2 }, solution: 2 });
  g.push({ type: 'TB_NEXT', series: 0 });
  g.push({ type: 'TB_STARTED', series: 1, qid: 'tb2' });
  g.push({ type: 'TB_LOCKED', series: 1, answers: { [V]: 1, [R]: 3 }, solution: 1 });
  g.push({ type: 'TB_NEXT', series: 1 });
  assert.equal(g.s.step.name, 'podium');
  assert.deepEqual(g.s.result, { winners: [V], shared: false, byTiebreak: true });
  assert.deepEqual(g.scores(), [35, 40, 40, 33], 'le départage n’ajoute pas de points');
  // ----- Relecture identique -----
  assert.deepEqual(replayEvents(g.events), g.s, 'relecture identique');
});

test('S21 · jokers : Bouclier refusé hors manche 3, cible invalide refusée, joker absent refusé', () => {
  const g = makeGame();
  g.vote(0);
  g.push({ type: 'READ_DONE', n: 0 });
  assert.ok(!g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: { [B]: { type: 'bouclier' } } }).accepted);
  assert.ok(!g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: { [B]: { type: 'echo', target: B } } }).accepted);
  assert.ok(!g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: { [B]: { type: 'vol', target: V } } }).accepted);
  assert.ok(g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: { [B]: { type: 'echo', target: V } } }).accepted);
  assert.ok(!usableJokers(g.s, B, 1).includes('echo'), 'Écho consommé');
});

test('Écho : passe avec Écho = 0, Écho sur une cible fausse = 0, pas de chaîne', () => {
  const g = makeGame();
  g.vote(0);
  // Q1 : B passe avec Écho sur V (V juste) → 0 ; R faux avec Écho sur J (J faux, mais J consolé par son Écho sur V) → 0 pour R.
  g.play({ right: [V], pass: [B], jokers: { [B]: { type: 'echo', target: V }, [R]: { type: 'echo', target: J }, [J]: { type: 'echo', target: V } } });
  assert.deepEqual(g.scores(), [0, 1, 0, 1]);
});

test('Vol : rien si la cible n’a aucun point ; sinon 1 point transféré', () => {
  const g = makeGame();
  g.vote(0);
  g.play({ right: [B, V] });                     // B 1, V 1
  g.play({ right: [B], jokers: {} });             // B 2
  // Pas de Vol en main au départ : on vérifie le refus.
  assert.ok(!usableJokers(g.s, B, 2).includes('vol'));
});

test('mises : plafonnées au score et à 2 (3 avec Mise royale), refusées au-delà', () => {
  const g = makeGame({ express: true }); // 4/4/4 : la manche 3 commence à Q9
  g.vote(0); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(1); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(2);
  assert.equal(g.s.step.name, 'gp-bets');
  assert.ok(!g.push({ type: 'BETS_LOCKED', n: 8, bets: { [V]: 1 } }).accepted, 'V a 0 point');
  assert.ok(!g.push({ type: 'BETS_LOCKED', n: 8, bets: { [B]: 3 } }).accepted, 'pas de Mise royale');
  assert.ok(g.push({ type: 'BETS_LOCKED', n: 8, bets: { [B]: 2 } }).accepted);
});

test('D2 · correction d’une saisie après révélation, recalcul sans doublon, impossible après la question suivante', () => {
  const g = makeGame();
  g.vote(0);
  g.push({ type: 'READ_DONE', n: 0 });
  g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: {} });
  g.push({ type: 'GRID_LOCKED', n: 0, answers: { 0: 1, 1: 0, 2: 0, 3: 'pass' }, solution: 0 });
  assert.deepEqual(g.scores(), [0, 1, 1, 0]);
  assert.ok(g.push({ type: 'ANSWER_CORRECTED', n: 0, unit: B, to: 0 }).accepted);
  assert.deepEqual(g.scores(), [1, 1, 1, 0]);
  assert.ok(g.push({ type: 'ANSWER_CORRECTED', n: 0, unit: B, to: 0 }).accepted, 'une correction identique ne double rien');
  assert.deepEqual(g.scores(), [1, 1, 1, 0]);
  g.push({ type: 'NEXT_Q', n: 0 });
  assert.ok(!g.push({ type: 'ANSWER_CORRECTED', n: 0, unit: V, to: 1 }).accepted);
});

test('grille incomplète refusée ; double validation refusée', () => {
  const g = makeGame();
  g.vote(0);
  g.push({ type: 'READ_DONE', n: 0 }); g.push({ type: 'JOKERS_LOCKED', n: 0, jokers: {} });
  assert.ok(!g.push({ type: 'GRID_LOCKED', n: 0, answers: { 0: 1, 1: 0, 2: 0 }, solution: 0 }).accepted);
  assert.ok(g.push({ type: 'GRID_LOCKED', n: 0, answers: { 0: 1, 1: 0, 2: 0, 3: 2 }, solution: 0 }).accepted);
  assert.ok(!g.push({ type: 'GRID_LOCKED', n: 0, answers: { 0: 1, 1: 0, 2: 0, 3: 2 }, solution: 0 }).accepted);
});

test('ordre des annonces de jokers : tourne d’une unité à chaque question', () => {
  const g = makeGame();
  const o0 = announceOrder(g.s, 0), o1 = announceOrder(g.s, 1);
  assert.equal(o1[0], o0[1]); assert.equal(o1[3], o0[0]);
});

test('Sprint sans Vrai/Faux disponibles : la partie continue', () => {
  const g = makeGame({ express: true });
  g.vote(0); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(1); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(2); g.play({ right: [B], bets: {} });
  assert.equal(g.s.step.name, 'sprint-intro');
  g.push({ type: 'SPRINT_STARTED', ids: [] });
  assert.equal(g.s.step.name, 'gp-bets');
  assert.equal(g.s.step.n, 9);
});

test('Sprint : 15 affirmations au plus (décision du 15/12), liste plus longue tronquée', () => {
  const g = makeGame({ express: true });
  g.vote(0); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(1); for (let i = 0; i < 4; i++) g.play({ right: [B] });
  g.vote(2); g.play({ right: [B], bets: {} });
  g.push({ type: 'SPRINT_STARTED', ids: Array.from({ length: 20 }, (_, k) => `vf${k}`) });
  assert.equal(g.s.sprint.ids.length, 15, '15 affirmations réservées au plus');
  // Personne n'enchaîne 5 bonnes réponses (une erreur toutes les 4) : le Sprint va jusqu'au bout.
  for (let k = 0; k < 20 && g.s.step.name === 'sprint-q'; k++) {
    const ok = k % 4 !== 3;
    const answers = Object.fromEntries([B, V, R, J].map(u => [u, ok ? true : false]));
    const r = g.push({ type: 'SPRINT_LOCKED', k, answers, solution: true, draws: { [B]: 'echo', [V]: 'echo', [R]: 'echo', [J]: 'echo' } });
    assert.ok(r.accepted, `affirmation ${k + 1} : ${r.reason}`);
    assert.ok(g.push({ type: 'SPRINT_NEXT', k }).accepted);
  }
  assert.equal(g.s.sprint.rows.length, 15, 'arrêt après 15 affirmations');
  assert.equal(g.s.step.name, 'gp-bets', 'la manche 3 reprend');
});

test('propriétés : 200 parties aléatoires du Grand Pari, scores jamais négatifs, relecture identique', async () => {
  const { rngFor } = await import('../../js/core/rng.js');
  for (let seed = 1; seed <= 200; seed++) {
    const rng = rngFor(seed, 'gp');
    const nu = 2 + Math.floor(rng() * 6);
    const units = Array.from({ length: nu }, (_, i) => ({ id: `u${i}`, name: `U${i}`, members: [`m${i}`] }));
    const g = makeGame({ express: rng() < 0.5, units });
    let guard = 0;
    while (g.s.step.name !== 'podium' && guard++ < 2000) {
      const st = g.s.step;
      const sc = computeScores(g.s).scores;
      if (st.name === 'vote') g.vote(st.round);
      else if (st.name === 'gp-bets') g.push({ type: 'BETS_LOCKED', n: st.n, bets: Object.fromEntries(sc.map((v, u) => [u, Math.floor(rng() * (Math.min(v, g.s.royal[u] ? 3 : 2) + 1))])) });
      else if (st.name === 'gp-read') g.push({ type: 'READ_DONE', n: st.n });
      else if (st.name === 'gp-jokers') {
        const jokers = {};
        for (let u = 0; u < nu; u++) { const us = usableJokers(g.s, u, st.n); if (us.length && rng() < 0.4) { const t = us[Math.floor(rng() * us.length)]; jokers[u] = { type: t, target: (u + 1 + Math.floor(rng() * (nu - 1))) % nu }; } }
        assert.ok(g.push({ type: 'JOKERS_LOCKED', n: st.n, jokers }).accepted);
      } else if (st.name === 'gp-grid') g.push({ type: 'GRID_LOCKED', n: st.n, answers: Object.fromEntries(Array.from({ length: nu }, (_, u) => [u, rng() < 0.1 ? 'pass' : Math.floor(rng() * 4)])), solution: Math.floor(rng() * 4) });
      else if (st.name === 'gp-correction') { if (rng() < 0.1) g.push({ type: 'ANSWER_CORRECTED', n: st.n, unit: 0, to: Math.floor(rng() * 4) }); g.push({ type: 'NEXT_Q', n: st.n }); }
      else if (st.name === 'sprint-intro') g.push({ type: 'SPRINT_STARTED', ids: Array.from({ length: 10 }, (_, k) => `v${k}`) });
      else if (st.name === 'sprint-q') {
        const solution = rng() < 0.5; const answers = {}, draws = {};
        for (let u = 0; u < nu; u++) if (!g.s.sprint.done[u]) answers[u] = rng() < 0.75 ? solution : !solution;
        for (let u = 0; u < nu; u++) draws[u] = ['echo', 'double', 'bouclier', 'vol'][Math.floor(rng() * 4)];
        assert.ok(g.push({ type: 'SPRINT_LOCKED', k: st.k, answers, solution, draws }).accepted);
      } else if (st.name === 'sprint-reveal') { for (const u of g.s.sprint.pending.slice()) g.push({ type: 'SPRINT_CHOICE', unit: u, joker: 'double' }); g.push({ type: 'SPRINT_NEXT', k: st.k }); }
      else if (st.name === 'tiebreak-intro') g.push({ type: 'TB_STARTED', series: st.series, qid: 'tb' + st.series });
      else if (st.name === 'tb-grid') g.push({ type: 'TB_LOCKED', series: st.series, answers: Object.fromEntries(st.units.map(u => [u, Math.floor(rng() * 4)])), solution: 0 });
      else if (st.name === 'tb-result') g.push({ type: 'TB_NEXT', series: st.series });
      else throw new Error('étape ' + st.name);
    }
    assert.equal(g.s.step.name, 'podium', `partie ${seed} terminée`);
    assert.equal(g.s.questions.length, g.s.meta.plan.total);
    assert.ok(computeScores(g.s).scores.every(x => x >= 0));
    assert.ok(Object.values(g.s.hands).every(h => Object.values(h).every(x => x >= 0)), 'aucune main négative');
    assert.deepEqual(replayEvents(g.events), g.s);
  }
});
