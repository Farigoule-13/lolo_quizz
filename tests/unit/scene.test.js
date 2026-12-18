// Tests du moteur « Tous en scène » (js/live/scene-engine.js), horloge simulée.
import { test, assert } from '../harness.js';
import { createSalon, handle, SCENE, viewFor, ranking } from '../../js/live/scene-engine.js';

const Q = (i, sol = 0) => ({ id: `t-${i}`, question: `Question ${i} ?`, choix: ['A', 'B', 'C', 'D'], solution: sol, explication: 'x', theme: 'sciences-nature', niveau: 2, typeReponse: 'nombre' });

function salon(n = 4, opts = {}) {
  const T = { now: 1000 };
  let s = createSalon({ code: 'ABCD', seed: 'graine', units: Array.from({ length: n }, (_, i) => ({ id: `u${i}`, name: `Équipe ${i + 1}` })), settings: opts, hostToken: 'tok0', now: T.now });
  const send = (u, msg, { expectError = false } = {}) => {
    const r = handle(s, msg, { now: T.now, token: `tok${u}` });
    if (!expectError && r.error) throw new Error(`${msg.type} (${u}) : ${r.error}`);
    if (expectError && !r.error) throw new Error(`${msg.type} (${u}) : erreur attendue`);
    s = r.state; return r;
  };
  const tick = (ms) => { T.now += ms; s = handle(s, { type: 'tick' }, { now: T.now }).state; };
  const api = { T, send, tick, get s() { return s; }, set s(v) { s = v; } };
  for (let u = 0; u < n; u++) send(u, { type: 'join', unit: u });
  return api;
}
function startRound(g, round) {
  g.send(0, { type: 'proposals', round, proposals: [{ id: 'sciences-nature', label: 'Sciences' }, { id: 'histoire-geo', label: 'Histoire' }] });
  for (let u = 0; u < g.s.units.length; u++) g.send(u, { type: 'vote', theme: 'sciences-nature' });
  const per = g.s.plan.perRound[round];
  g.send(0, { type: 'questions', round, list: Array.from({ length: per }, (_, i) => Q(round * 100 + i, 0)) });
}
const noJokers = (g) => { for (let u = 0; u < g.s.units.length; u++) g.send(u, { type: 'joker', joker: null }); };

test('Tous en scène : on ne démarre qu’avec tous les sièges pris, et seul l’hôte démarre', () => {
  const T = { now: 0 };
  let s = createSalon({ code: 'X', seed: 's', units: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], hostToken: 'h', now: 0 });
  s = handle(s, { type: 'join', unit: 0 }, { now: 0, token: 'h' }).state;
  assert.ok(handle(s, { type: 'start' }, { now: 0, token: 'h' }).error, 'siège libre');
  assert.ok(handle(s, { type: 'join', unit: 0 }, { now: 0, token: 'intrus' }).error, 'siège déjà pris');
  s = handle(s, { type: 'join', unit: 1 }, { now: 0, token: 'b' }).state;
  assert.ok(handle(s, { type: 'start' }, { now: 0, token: 'b' }).error, 'pas l’hôte');
  assert.equal(handle(s, { type: 'start' }, { now: 0, token: 'h' }).state.phase, 'vote-proposals');
});

test('Tous en scène : vote, jokers fermés dès que tous ont choisi, manche 1 à 1 point', () => {
  const g = salon(3); g.send(0, { type: 'start' });
  startRound(g, 0);
  assert.equal(g.s.rounds[0].theme, 'sciences-nature');
  assert.equal(g.s.phase, 'joker');
  noJokers(g);
  assert.equal(g.s.phase, 'question');
  g.send(0, { type: 'answer', choice: 0 }); g.send(1, { type: 'answer', choice: 2 });
  g.send(1, { type: 'answer', choice: 0 }, { expectError: true }); // double validation refusée
  g.send(2, { type: 'answer', choice: 0 });
  assert.equal(g.s.phase, 'reveal');
  assert.deepEqual(g.s.scores, [1, 0, 1]);
});

test('Tous en scène : délai de 15 s, absent = 0 ; la vue ne contient jamais la solution avant la révélation', () => {
  const g = salon(2); g.send(0, { type: 'start' }); startRound(g, 0); noJokers(g);
  const v = viewFor(g.s, 1, g.T.now);
  assert.ok(!JSON.stringify(v.question).includes('solution'), 'solution absente');
  assert.equal(v.reveal, undefined);
  g.send(0, { type: 'answer', choice: 0 });
  g.tick(SCENE.answerMs);
  assert.equal(g.s.phase, 'reveal'); assert.deepEqual(g.s.scores, [1, 0]);
  assert.equal(viewFor(g.s, 1, g.T.now).reveal.solution, 0);
});

test('Tous en scène : Réduction (2 choix dont la bonne), Blocage (premier annoncé), Double, Vol', () => {
  const g = salon(4); g.send(0, { type: 'start' }); startRound(g, 0);
  g.send(0, { type: 'joker', joker: { type: 'reduction' } });
  g.T.now += 10; g.send(1, { type: 'joker', joker: { type: 'blocage', target: 3 } });
  g.T.now += 10; g.send(2, { type: 'joker', joker: { type: 'blocage', target: 3 } }); // rendu
  g.T.now += 10; g.send(3, { type: 'joker', joker: { type: 'double' } });           // bloqué : rendu
  const q = g.s.q;
  assert.equal(g.s.phase, 'question');
  assert.equal(q.blockedBy[3], 1);
  assert.equal(g.s.hands[2].blocage, 2, 'Blocage rendu'); assert.equal(g.s.hands[3].double, 2, 'Double rendu');
  assert.equal(g.s.hands[1].blocage, 1);
  assert.equal(q.reductions[0].length, 2); assert.ok(q.reductions[0].includes(0));
  const wrong = [1, 2, 3].find(c => !q.reductions[0].includes(c));
  g.send(0, { type: 'answer', choice: wrong }, { expectError: true });
  g.send(3, { type: 'answer', choice: 0 }, { expectError: true });
  g.send(0, { type: 'answer', choice: 0 }); g.send(1, { type: 'answer', choice: 0 }); g.send(2, { type: 'answer', choice: 0 });
  assert.deepEqual(g.s.scores, [1, 1, 1, 0]);
  // Question suivante : Double pour 0, Vol de 1 sur 0.
  g.send(0, { type: 'next' });
  g.send(0, { type: 'joker', joker: { type: 'double' } }); g.T.now += 5;
  g.send(1, { type: 'joker', joker: { type: 'vol', target: 0 } }); g.send(2, { type: 'joker', joker: null }); g.send(3, { type: 'joker', joker: null });
  for (let u = 0; u < 4; u++) g.send(u, { type: 'answer', choice: u === 1 ? 3 : 0 });
  // 0 gagne 1 x2 = 2, volé par 1 ; 1 faux.
  assert.deepEqual(g.s.scores, [1, 3, 2, 1]);
  assert.equal(g.s.history[1].details[1].volGain, 2);
});

test('Tous en scène : Vol sans effet si la cible ne gagne rien, joker consommé', () => {
  const g = salon(2); g.send(0, { type: 'start' }); startRound(g, 0);
  g.send(0, { type: 'joker', joker: { type: 'vol', target: 1 } }); g.send(1, { type: 'joker', joker: null });
  g.send(0, { type: 'answer', choice: 0 }); g.send(1, { type: 'answer', choice: 1 });
  assert.deepEqual(g.s.scores, [1, 0]); assert.equal(g.s.hands[0].vol, 1);
});

test('Tous en scène : manche 2, bonus +3/+2/+1 par ordre de réception, ex æquo sous 100 ms', () => {
  const g = salon(4); g.send(0, { type: 'start' });
  startRound(g, 0);
  for (let i = 0; i < 10; i++) { noJokers(g); for (let u = 0; u < 4; u++) g.send(u, { type: 'answer', choice: 1 }); g.send(0, { type: 'next' }); if (g.s.phase === 'loges') break; }
  assert.equal(g.s.phase, 'vote-proposals'); assert.equal(g.s.round, 1);
  startRound(g, 1); noJokers(g);
  g.T.now += 1000; g.send(2, { type: 'answer', choice: 0 });
  g.T.now += 50; g.send(0, { type: 'answer', choice: 0 });  // ex æquo avec 2
  g.T.now += 400; g.send(3, { type: 'answer', choice: 0 });
  g.T.now += 10; g.send(1, { type: 'answer', choice: 2 });
  const d = g.s.history.at(-1).details;
  assert.deepEqual([d[0].bonus, d[2].bonus, d[3].bonus, d[1].bonus], [3, 3, 2, 0]);
  assert.deepEqual(g.s.scores, [5, 0, 5, 4]);
});

function toRound3(g) {
  g.send(0, { type: 'start' });
  for (let r = 0; r < 2; r++) {
    startRound(g, r);
    for (;;) {
      if (g.s.phase === 'joker') noJokers(g);
      for (let u = 0; u < g.s.units.length; u++) g.send(u, { type: 'answer', choice: 1 });
      g.send(0, { type: 'next' });
      if (g.s.phase === 'loges') { while (g.s.phase === 'loges') g.send(g.s.loges.order[g.s.loges.turn], { type: 'pick', index: g.s.loges.taken.findIndex(x => x == null) }); g.send(0, { type: 'next' }); }
      if (g.s.phase === 'vote-proposals') break;
    }
  }
  startRound(g, 2);
}

test('Tous en scène : Loges avant Q12, dernier choisit en premier, contenus ajoutés à la main', () => {
  const g = salon(3); g.send(0, { type: 'start' }); startRound(g, 0);
  for (let i = 0; i < 10; i++) { noJokers(g); for (let u = 0; u < 3; u++) g.send(u, { type: 'answer', choice: u === 2 ? 0 : 1 }); g.send(0, { type: 'next' }); }
  startRound(g, 1); noJokers(g); for (let u = 0; u < 3; u++) g.send(u, { type: 'answer', choice: 1 });
  g.send(0, { type: 'next' });
  assert.equal(g.s.phase, 'loges');
  assert.equal(g.s.loges.contents.length, 6);
  assert.equal(g.s.loges.contents.filter(c => c.length === 2).length, 1, 'une seule loge Rappel');
  assert.equal(g.s.loges.order.at(-1), 2, 'le premier choisit en dernier');
  const first = g.s.loges.order[0];
  const before = Object.values(g.s.hands[first]).reduce((a, b) => a + b, 0);
  g.send(2, { type: 'pick', index: 0 }, { expectError: true });
  g.send(first, { type: 'pick', index: 3 });
  g.send(g.s.loges.order[1], { type: 'pick', index: 3 }, { expectError: true });
  assert.equal(Object.values(g.s.hands[first]).reduce((a, b) => a + b, 0), before + g.s.loges.contents[3].length);
  g.tick(SCENE.logeMs); // choix automatique
  g.tick(SCENE.logeMs);
  assert.equal(g.s.phase, 'loges-done');
  assert.equal(g.s.loges.picks.filter(p => p.auto).length, 2);
});

test('Tous en scène : buzzer — faux départ, premier buzz, bonne réponse à 3 points', () => {
  const g = salon(3); toRound3(g); noJokers(g);
  assert.equal(g.s.phase, 'buzz');
  const base = g.s.scores.slice();
  g.send(1, { type: 'buzz' }, { expectError: true }); // avant le TOP
  g.tick(SCENE.topDelayMs);
  g.send(1, { type: 'buzz' }, { expectError: true }); // pénalité de faux départ
  g.T.now += 200; g.send(2, { type: 'buzz' });
  g.T.now += 150; g.send(0, { type: 'buzz' });
  g.tick(0);
  assert.equal(g.s.phase, 'buzz-hold'); assert.equal(g.s.q.buzz.holder, 2);
  g.send(0, { type: 'answer', choice: 0 }, { expectError: true });
  g.send(2, { type: 'answer', choice: 0 });
  assert.equal(g.s.phase, 'reveal');
  assert.equal(g.s.scores[2] - base[2], 3);
});

test('Tous en scène : erreur au buzzer, choix barré, la main passe une seule fois', () => {
  const g = salon(3); toRound3(g); noJokers(g);
  const base = g.s.scores.slice();
  g.tick(SCENE.topDelayMs);
  g.send(0, { type: 'buzz' }); g.T.now += 300; g.send(1, { type: 'buzz' }); g.T.now += 300; g.send(2, { type: 'buzz' });
  g.tick(0);
  g.send(0, { type: 'answer', choice: 2 });
  assert.equal(g.s.q.buzz.holder, 1); assert.deepEqual(g.s.q.buzz.struck, [2]);
  g.send(1, { type: 'answer', choice: 2 }, { expectError: true });
  g.send(1, { type: 'answer', choice: 3 });
  assert.equal(g.s.phase, 'reveal', 'la main ne passe pas une seconde fois');
  assert.deepEqual(g.s.scores, base);
});

test('Tous en scène : buzz simultanés (< 100 ms) → question à tous pour 1 point', () => {
  const g = salon(3); toRound3(g); noJokers(g);
  const base = g.s.scores.slice();
  g.tick(SCENE.topDelayMs);
  g.send(0, { type: 'buzz' }); g.T.now += 60; g.send(1, { type: 'buzz' });
  g.tick(100);
  assert.equal(g.s.phase, 'question'); assert.ok(g.s.q.simultaneous);
  for (let u = 0; u < 3; u++) g.send(u, { type: 'answer', choice: u === 1 ? 1 : 0 });
  assert.deepEqual(g.s.scores.map((x, i) => x - base[i]), [1, 0, 1]);
});

test('Tous en scène : personne ne buzze → réponse dévoilée sans points ; réouverture après erreur unique', () => {
  const g = salon(3); toRound3(g); noJokers(g);
  const base = g.s.scores.slice();
  g.tick(SCENE.topDelayMs + SCENE.buzzWindowMs);
  assert.equal(g.s.phase, 'reveal'); assert.deepEqual(g.s.scores, base);
  g.send(0, { type: 'next' }); noJokers(g);
  g.tick(SCENE.topDelayMs); g.send(0, { type: 'buzz' }); g.tick(SCENE.tieMs);
  g.send(0, { type: 'answer', choice: 1 });
  assert.equal(g.s.phase, 'buzz'); assert.ok(g.s.q.buzz.reopen);
  g.send(0, { type: 'buzz' }, { expectError: true });
  g.T.now += 500; g.send(2, { type: 'buzz' }); g.tick(SCENE.tieMs);
  assert.equal(g.s.q.buzz.holder, 2);
  g.tick(SCENE.holdMs); // temps écoulé = faux
  assert.equal(g.s.phase, 'reveal');
});

test('Tous en scène : déconnexion de l’hôte → pause, nouvel hôte, reprise du temps restant', () => {
  const g = salon(3); g.send(0, { type: 'start' }); startRound(g, 0); noJokers(g);
  g.T.now += 5000;
  g.send(0, { type: 'connected', value: false });
  assert.ok(g.s.paused); assert.equal(g.s.host, 1);
  g.send(1, { type: 'answer', choice: 0 }, { expectError: true });
  g.tick(60000); assert.equal(g.s.phase, 'question', 'chrono figé');
  g.send(1, { type: 'resume' });
  assert.equal(g.s.deadline - g.T.now, 10000);
});

test('Tous en scène : partie express complète, égalité finale départagée au buzzer, fin partagée après 3 séries', () => {
  const g = salon(2, { express: true });
  g.send(0, { type: 'start' });
  for (let r = 0; r < 3; r++) {
    startRound(g, r);
    for (;;) {
      if (g.s.phase === 'joker') noJokers(g);
      if (g.s.phase === 'buzz') { g.tick(SCENE.topDelayMs + SCENE.buzzWindowMs); }
      else for (let u = 0; u < 2; u++) g.send(u, { type: 'answer', choice: 0 });
      g.send(0, { type: 'next' });
      if (g.s.phase === 'loges') { while (g.s.phase === 'loges') g.tick(SCENE.logeMs); g.send(0, { type: 'next' }); }
      if (g.s.phase !== 'joker' && g.s.phase !== 'question' && g.s.phase !== 'buzz') break;
    }
  }
  assert.equal(g.s.questions.length, 12);
  assert.equal(g.s.phase, 'tb-await');
  for (let i = 0; i < 3; i++) {
    g.send(1, { type: 'tbquestion', question: Q(900 + i, 1) });
    g.tick(SCENE.topDelayMs + SCENE.buzzWindowMs);
    assert.equal(g.s.phase, 'tb-reveal');
    g.send(0, { type: 'next' });
  }
  assert.equal(g.s.phase, 'podium'); assert.ok(g.s.result.shared);
  assert.equal(ranking(g.s)[0].rank, ranking(g.s)[1].rank);
});

test('Tous en scène : départage gagné au buzzer', () => {
  const g = salon(2, { express: true });
  g.send(0, { type: 'start' });
  for (let r = 0; r < 3; r++) {
    startRound(g, r);
    for (;;) {
      if (g.s.phase === 'joker') noJokers(g);
      if (g.s.phase === 'buzz') g.tick(SCENE.topDelayMs + SCENE.buzzWindowMs);
      else for (let u = 0; u < 2; u++) g.send(u, { type: 'answer', choice: 0 });
      g.send(0, { type: 'next' });
      if (g.s.phase === 'loges') { while (g.s.phase === 'loges') g.tick(SCENE.logeMs); g.send(0, { type: 'next' }); }
      if (!['joker', 'question', 'buzz'].includes(g.s.phase)) break;
    }
  }
  g.send(0, { type: 'tbquestion', question: Q(990, 2) });
  g.tick(SCENE.topDelayMs); g.send(1, { type: 'buzz' }); g.tick(SCENE.tieMs);
  g.send(1, { type: 'answer', choice: 2 });
  g.send(0, { type: 'next' });
  assert.equal(g.s.phase, 'podium'); assert.deepEqual(g.s.result.winners, [1]); assert.ok(g.s.result.byTiebreak);
});
