// Tests du Fauteuil classique (D18 du 15/12) : qualifications, barrage, finale, champion et règne.
import { test, assert } from '../harness.js';
import { fauteuilCreatedEvent, FAUTEUIL, blockScores, qualifScores, standingsDuel, picker, pickFor, perOfRound } from '../../js/core/duel.js';
import { applyEvent, replayEvents, scoresAny } from '../../js/core/game.js';
import { reserveDuel } from '../../js/questions/duelThemes.js';
import { turnPoints } from '../../js/core/engine.js';
import { syntheticBank } from '../fixtures.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, name: `J${i + 1}`, members: [`p${i}`] }));
function game({ n = 4, champion = null, reign = 0, express = true } = {}) {
  const g = { events: [], s: { meta: null } };
  g.do = (ev, ok = true) => { const r = applyEvent(g.s, ev); assert.equal(r.accepted, ok, `${ev.type} ${r.reason ?? ''}`); if (r.accepted) { g.s = r.state; g.events.push(ev); } return r; };
  g.do(fauteuilCreatedEvent({ gameId: 'g', config: 'solo', units: mk(n), difficulty: 'melange', express, seed: 'f', composition: 'c', champion, reign }));
  return g;
}
/** Tableaux « par unité » : une liste d'ids pour chaque joueur, null pour les autres. */
function byUnit(g, players, fn) { return g.s.meta.units.map((_, u) => (players.includes(u) ? fn(u) : null)); }
/** Joue tous les tours en cours. `plan[u]` = liste de { aid, ok } (null = Carré raté). */
function playAll(g, plan) {
  const k = {};
  while (g.s.step.name === 'handoff') {
    const turn = g.s.step.turn, t = g.s.turns[turn];
    g.do({ type: 'READY', turn });
    if (t.tb) { g.do({ type: 'ORAL_DONE', turn }); g.do({ type: 'ORAL_JUDGED', turn, ok: !!plan[t.unit] }); g.do({ type: 'NEXT', turn }); continue; }
    const a = plan[t.unit]?.[(k[t.unit] = (k[t.unit] ?? -1) + 1)] ?? null;
    const aid = a?.aid ?? 4;
    g.do({ type: 'AID_CHOSEN', turn, aid });
    if (aid === 0) { g.do({ type: 'ORAL_DONE', turn }); g.do({ type: 'ORAL_JUDGED', turn, ok: !!a?.ok }); }
    else g.do({ type: 'ANSWERED', turn, choice: 0, correct: !!a?.ok });
    g.do({ type: 'NEXT', turn });
  }
}
const all = (aid, ok, n = 3) => Array(n).fill({ aid, ok });
/** Score d'une manche : `pts` Carrés réussis (3 pts chacun) sur 3 questions. */
const carres = (pts) => [0, 1, 2].map(i => (i < pts ? { aid: 4, ok: true } : null));
function qualifRound(g, r, plan) {
  const players = g.s.meta.contenders;
  const theme = r === 0 ? 'quiz-general::*' : 't::A';
  g.do({ type: 'ROUND_STARTED', round: r, part: 0, themes: byUnit(g, players, () => theme), ids: byUnit(g, players, u => Array.from({ length: perOfRound(g.s, r) }, (_, i) => `m${r}-${u}-${i}`)) });
  playAll(g, plan);
  assert.equal(g.s.step.name, 'round-end');
  g.do({ type: 'CONTINUE', round: r, part: 0 });
}
function finalPart(g, part, plan, pick = [0, 1]) {
  g.do({ type: 'THEMES_OFFERED', part, proposals: [`x${part}a`, `x${part}b`, `x${part}c`, `x${part}d`] });
  g.do({ type: 'PICKED', part, stage: 0, theme: `x${part}${'abcd'[pick[0]]}` });
  g.do({ type: 'PICKED', part, stage: 1, theme: `x${part}${'abcd'[pick[1]]}` });
  const P = g.s.parts[part];
  g.do({ type: 'ROUND_STARTED', round: 2, part, themes: P.assigned, ids: byUnit(g, g.s.fin, u => Array.from({ length: 3 }, (_, i) => `p${part}-${u}-${i}`)) });
  playAll(g, plan);
  g.do({ type: 'CONTINUE', round: 2, part });
}
const tb = (g, rightUnits) => {
  const units = g.s.step.units ?? g.s.fin;
  g.do({ type: 'TB_STARTED', series: g.s.step.series, ids: byUnit(g, units, u => `tb${g.s.step.series}-${u}`) });
  playAll(g, Object.fromEntries(rightUnits.map(u => [u, true])));
};

test('Fauteuil : questions de qualification selon le nombre de prétendants', () => {
  assert.deepEqual([2, 3, 4, 5, 8, 9, 12].map(c => FAUTEUIL.qualifPer(c)), [6, 6, 6, 3, 3, 2, 2]);
  assert.deepEqual([2, 4, 5, 11].map(c => FAUTEUIL.qualifPer(c, true)), [3, 3, 2, 2]);
  const ev = fauteuilCreatedEvent({ gameId: 'g', config: 'solo', units: mk(6), difficulty: 'melange', seed: 'x', composition: 'c', champion: 2 });
  assert.deepEqual(ev.contenders, [0, 1, 3, 4, 5]);
  assert.equal(ev.plan.perQualif, 3); assert.equal(ev.plan.perPart, 6);
  assert.throws(() => fauteuilCreatedEvent({ gameId: 'g', config: 'solo', units: mk(2), difficulty: 'melange', seed: 'x', composition: 'c' }), 'à 2 : Duel');
});

test('Fauteuil sans champion : les 2 meilleurs en finale, le premier choisit, le vainqueur s’assoit', () => {
  const g = game({ n: 4 });
  qualifRound(g, 0, { 0: carres(3), 1: carres(1), 2: carres(2), 3: carres(0) });
  assert.equal(g.s.turns.length, 12, '4 prétendants × 3 questions');
  assert.deepEqual(g.s.turns.slice(0, 4).map(t => t.pos), [0, 1, 2, 3]);
  qualifRound(g, 1, { 0: carres(1), 1: carres(1), 2: carres(1), 3: carres(3) });
  assert.deepEqual(qualifScores(g.s), [12, 6, 9, 9], 'totaux');
  // J3 et J4 à égalité pour la 2ᵉ place : barrage.
  assert.equal(g.s.step.name, 'tiebreak-intro'); assert.equal(g.s.step.kind, 'qualif');
  assert.deepEqual(g.s.step.units.slice().sort(), [2, 3]);
  tb(g, [2, 3]); // les deux trouvent : on recommence
  assert.equal(g.s.step.name, 'tiebreak-intro'); assert.equal(g.s.step.series, 1);
  tb(g, [3]);
  assert.deepEqual(g.s.fin, [0, 3]); assert.equal(g.s.chooser, 0); assert.equal(g.s.chooserBy, 'qualif');
  assert.equal(g.s.step.name, 'offer');
  assert.equal(picker(g.s, 0, 0), 0); assert.equal(pickFor(g.s, 0, 0), 3, 'le maître impose le thème de l’adversaire');
  finalPart(g, 0, { 0: all(4, true), 3: all(2, true) });
  assert.equal(g.s.turns.filter(t => t.round === 2).every(t => [0, 3].includes(t.unit)), true, 'seuls les finalistes jouent la finale');
  finalPart(g, 1, { 0: all(4, false), 3: all(4, true) });
  finalPart(g, 2, { 0: all(4, true), 3: all(2, false) });
  assert.equal(g.s.step.name, 'podium');
  assert.deepEqual([0, 3].map(u => blockScores(g.s, 2)[u]), [18, 12], 'total de la finale');
  assert.deepEqual(g.s.result.winners, [0]); assert.equal(g.s.result.kept, false);
  assert.deepEqual(standingsDuel(g.s).map(r => r.unit), [0, 3], 'podium : les deux finalistes');
  assert.deepEqual(replayEvents(g.events), g.s, 'relecture identique');
});

test('Fauteuil avec champion : le champion ne joue pas les qualifications, valide, choisit, et garde le Fauteuil à égalité', () => {
  const g = game({ n: 4, champion: 1, reign: 2 });
  assert.deepEqual(g.s.meta.contenders, [0, 2, 3]);
  qualifRound(g, 0, { 0: carres(1), 2: carres(3), 3: carres(2) });
  assert.ok(g.s.turns.every(t => t.unit !== 1), 'le champion ne joue pas les qualifications');
  assert.deepEqual(scoresAny(g.s).length, 4);
  qualifRound(g, 1, { 0: carres(1), 2: carres(0), 3: carres(0) });
  assert.deepEqual(g.s.fin, [1, 2], 'champion contre le meilleur prétendant');
  assert.equal(g.s.chooser, 1); assert.equal(g.s.chooserBy, 'champion');
  for (let p = 0; p < 3; p++) finalPart(g, p, { 1: all(4, true), 2: all(4, true) });
  assert.equal(g.s.step.name, 'podium', 'pas de mort subite : le champion garde le Fauteuil');
  assert.deepEqual(g.s.result.winners, [1]); assert.ok(g.s.result.kept); assert.ok(g.s.result.byTieRule);
});

test('Fauteuil avec champion : le challenger qui gagne prend le Fauteuil', () => {
  const g = game({ n: 3, champion: 0 });
  qualifRound(g, 0, { 1: carres(2), 2: carres(1) });
  qualifRound(g, 1, { 1: carres(0), 2: carres(0) });
  assert.deepEqual(g.s.fin, [0, 1]);
  finalPart(g, 0, { 0: all(2, true), 1: all(4, true) });
  finalPart(g, 1, { 0: all(2, true), 1: all(4, true) });
  finalPart(g, 2, { 0: all(2, true), 1: all(4, true) });
  assert.deepEqual(g.s.result.winners, [1]); assert.equal(g.s.result.kept, false);
});

test('Fauteuil : barrage — trop de gagnants rejouent seuls ; égalité de finalistes → chifoumi ; validation et double appui', () => {
  const g = game({ n: 5 });
  // Tout le monde à 0 : 5 unités à égalité pour 2 places.
  qualifRound(g, 0, {}); qualifRound(g, 1, {});
  assert.deepEqual(g.s.step.units.length, 5); assert.equal(g.s.qual.need, 2);
  tb(g, [0, 1, 2]); // 3 trouvent pour 2 places : eux seuls rejouent
  assert.deepEqual(g.s.step.units.slice().sort(), [0, 1, 2]);
  tb(g, []); // personne : on recommence
  assert.deepEqual(g.s.step.units.slice().sort(), [0, 1, 2]);
  tb(g, [2]); // J3 passe ; reste 1 place pour J1 et J2
  assert.deepEqual(g.s.qual.sure, [2]); assert.deepEqual(g.s.step.units.slice().sort(), [0, 1]);
  const before = g.s.seq;
  g.do({ type: 'TB_STARTED', series: g.s.step.series, ids: [null, null, null, null, null] }, false);
  tb(g, [1]);
  assert.deepEqual(g.s.fin.slice().sort(), [1, 2]);
  assert.equal(g.s.step.name, 'shifoumi', 'finalistes à égalité aux qualifications : chifoumi');
  g.do({ type: 'SHIFOUMI', winner: 0 }, false); // non finaliste
  g.do({ type: 'SHIFOUMI', winner: 2 });
  g.do({ type: 'SHIFOUMI', winner: 1 }, false); // double appui
  assert.equal(g.s.chooser, 2);
  assert.ok(g.s.seq > before);
  assert.deepEqual(replayEvents(g.events), g.s);
});

test('Fauteuil : barrage sans fin → tirage au sort reproductible ; plus de questions → tirage aussi', () => {
  const g = game({ n: 3, champion: 2 });
  qualifRound(g, 0, {}); qualifRound(g, 1, {});
  for (let i = 0; i < FAUTEUIL.barrageMax; i++) tb(g, [0, 1]);
  assert.equal(g.s.step.name, 'offer'); assert.equal(g.s.qual.drawn.length, 1);
  const h = game({ n: 3, champion: 2 });
  qualifRound(h, 0, {}); qualifRound(h, 1, {});
  h.do({ type: 'TB_SHARED', series: 0 });
  assert.equal(h.s.step.name, 'offer'); assert.deepEqual(h.s.fin[0], 2);
  assert.deepEqual(replayEvents(h.events), h.s);
});

test('Fauteuil : barème Duo/Carré/Cash et réservation de questions de même niveau pour 5 joueurs', () => {
  const g = game({ n: 3 });
  qualifRound(g, 0, { 0: [{ aid: 2, ok: true }, { aid: 4, ok: true }, { aid: 0, ok: true }] });
  assert.equal(blockScores(g.s, 0)[0], 9);
  assert.equal(turnPoints(g.s, g.s.turns.find(t => t.aid === 0 && t.oralOk)), 5);
  const bank = syntheticBank(12);
  const key = `${bank.qcm[0].theme}::*`;
  const r = reserveDuel(bank, { seed: 's', label: 'm1', keys: Array(5).fill(key), difficulty: 'melange', count: 3, excluded: new Set() });
  assert.equal(r.ids.length, 5);
  for (let t = 0; t < 3; t++) assert.equal(new Set(r.levels.map(l => l[t])).size, 1, 'même niveau pour tous à chaque question');
  assert.equal(new Set(r.ids.flat()).size, 15, 'questions toutes différentes');
});
