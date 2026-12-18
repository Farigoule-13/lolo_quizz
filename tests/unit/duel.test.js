// Tests du Duel (js/core/duel.js) et des thèmes précis (js/questions/duelThemes.js).
import { test, assert } from '../harness.js';
import { duelCreatedEvent, DUEL, blockScores, blockWinner, picker, pickFor, bannedThemes, standingsDuel } from '../../js/core/duel.js';
import { applyEvent, replayEvents } from '../../js/core/game.js';
import { offerThemes, drawTheme, reserveDuel, duelThemeInfo, playCounts, GENERAL_KEY } from '../../js/questions/duelThemes.js';
import { turnPoints } from '../../js/core/engine.js';
import { syntheticBank } from '../fixtures.js';

const U = [{ id: 'a', name: 'Moi', members: [] }, { id: 'b', name: 'Frérot', members: [] }];
function game(express = true) {
  const g = { events: [], s: { meta: null } };
  g.do = (ev, ok = true) => { const r = applyEvent(g.s, ev); assert.equal(r.accepted, ok, `${ev.type} ${r.reason ?? ''}`); if (r.accepted) { g.s = r.state; g.events.push(ev); } return r; };
  g.do(duelCreatedEvent({ gameId: 'g', config: 'solo', units: U, difficulty: 'melange', express, seed: 's', composition: 'c' }));
  return g;
}
const ids = (label, n) => [0, 1].map(u => Array.from({ length: n }, (_, i) => `${label}-${u}-${i}`));
/** Joue un bloc : `plan[u]` = liste d'aides (2, 4, 0) ou null (erreur) pour chaque question de l'unité u. */
function playBlock(g, plan) {
  const per = g.s.meta.plan.perPart, k = [0, 0];
  for (let i = 0; i < per * 2; i++) {
    const turn = g.s.step.turn, t = g.s.turns[turn];
    g.do({ type: 'READY', turn });
    const a = plan[t.unit][k[t.unit]++];
    g.do({ type: 'AID_CHOSEN', turn, aid: a?.aid ?? 4 });
    if ((a?.aid ?? 4) === 0) { g.do({ type: 'ORAL_DONE', turn }); g.do({ type: 'ORAL_JUDGED', turn, ok: !!a?.ok }); }
    else g.do({ type: 'ANSWERED', turn, choice: 0, correct: !!a?.ok });
    g.do({ type: 'NEXT', turn });
  }
  assert.equal(g.s.step.name, 'round-end');
}
const all = (aid, ok, n = 3) => Array(n).fill({ aid, ok });
function round(g, r, themes, plan) {
  g.do({ type: 'ROUND_STARTED', round: r, part: 0, themes, ids: ids(`m${r}`, 3) });
  playBlock(g, plan);
  g.do({ type: 'CONTINUE', round: r, part: 0 });
}
function finalPart(g, part, plan) {
  const P = g.s.parts[part];
  g.do({ type: 'ROUND_STARTED', round: 2, part, themes: P.assigned, ids: ids(`p${part}`, 3) });
  playBlock(g, plan);
  g.do({ type: 'CONTINUE', round: 2, part });
}

test('Duel : barème Duo 1 / Carré 3 / Cash 5, erreur 0', () => {
  const g = game();
  round(g, 0, [GENERAL_KEY, GENERAL_KEY], [[{ aid: 2, ok: true }, { aid: 4, ok: true }, { aid: 0, ok: true }], [{ aid: 0, ok: false }, { aid: 4, ok: false }, { aid: 2, ok: true }]]);
  assert.deepEqual(blockScores(g.s, 0), [9, 1]);
  assert.equal(turnPoints(g.s, g.s.turns.find(t => t.aid === 0 && t.oralOk)), 5);
});

test('Duel : le gagnant des manches 1 et 2 choisit ; parties 1-2 il impose le thème adverse, partie 3 chacun le sien', () => {
  const g = game();
  round(g, 0, [GENERAL_KEY, GENERAL_KEY], [all(4, true), all(2, true)]);
  round(g, 1, ['t::A', 't::A'], [all(2, true), all(2, false)]);
  assert.equal(g.s.chooser, 0); assert.equal(g.s.chooserBy, 'manches'); assert.equal(g.s.step.name, 'offer');
  g.do({ type: 'THEMES_OFFERED', part: 0, proposals: ['t::B', 't::C', 't::D', 't::E'] });
  assert.equal(picker(g.s, 0, 0), 0); assert.equal(pickFor(g.s, 0, 0), 1);
  g.do({ type: 'PICKED', part: 0, stage: 0, theme: 't::B' });
  g.do({ type: 'PICKED', part: 0, stage: 1, theme: 't::B' }, false); // déjà pris
  g.do({ type: 'PICKED', part: 0, stage: 1, theme: 't::Z' }, false); // non proposé
  g.do({ type: 'PICKED', part: 0, stage: 1, theme: 't::C' });
  assert.deepEqual(g.s.parts[0].assigned, ['t::C', 't::B'], 'J2 reçoit le thème imposé, J1 le sien');
  assert.deepEqual(g.s.removed, ['t::D', 't::E'], 'les deux non choisis sont retirés');
  assert.ok(bannedThemes(g.s).has('t::D') && bannedThemes(g.s).has('t::A'));
  finalPart(g, 0, [all(4, true), all(4, true)]);
  g.do({ type: 'THEMES_OFFERED', part: 1, proposals: ['t::F', 't::G', 't::H', 't::I'] });
  g.do({ type: 'PICKED', part: 1, stage: 0, theme: 't::F' }); g.do({ type: 'PICKED', part: 1, stage: 1, theme: 't::G' });
  finalPart(g, 1, [all(4, true), all(4, true)]);
  g.do({ type: 'THEMES_OFFERED', part: 2, proposals: ['t::J', 't::K', 't::L', 't::M'] });
  assert.equal(picker(g.s, 2, 0), 0); assert.equal(pickFor(g.s, 2, 0), 0, 'partie 3 : J1 choisit le sien');
  assert.equal(picker(g.s, 2, 1), 1); assert.equal(pickFor(g.s, 2, 1), 1, 'puis J2 choisit le sien');
  g.do({ type: 'PICKED', part: 2, stage: 0, theme: 't::J' }); g.do({ type: 'PICKED', part: 2, stage: 1, theme: 't::L' });
  assert.deepEqual(g.s.parts[2].assigned, ['t::J', 't::L']);
  finalPart(g, 2, [all(0, true), all(4, true)]);
  assert.equal(g.s.step.name, 'podium'); assert.deepEqual(g.s.result.winners, [0]);
  assert.deepEqual(standingsDuel(g.s).map(r => r.score), [9 + 9 + 15, 27], 'le classement final = manche 3');
  assert.deepEqual(replayEvents(g.events), g.s);
});

test('Duel : une manche chacun (ou deux égalités) → chifoumi ; une victoire + une égalité suffit', () => {
  const g = game();
  round(g, 0, [GENERAL_KEY, GENERAL_KEY], [all(4, true), all(2, true)]);
  round(g, 1, ['t::A', 't::A'], [all(2, true), all(4, true)]);
  assert.equal(g.s.step.name, 'shifoumi');
  g.do({ type: 'SHIFOUMI', winner: 1 });
  assert.equal(g.s.chooser, 1); assert.equal(g.s.chooserBy, 'chifoumi');
  const h = game();
  round(h, 0, [GENERAL_KEY, GENERAL_KEY], [all(4, true), all(4, true)]);
  round(h, 1, ['t::A', 't::A'], [all(2, false), all(2, true)]);
  assert.equal(h.s.chooser, 1, 'égalité puis victoire de J2');
  assert.equal(blockWinner(h.s, 0), null);
});

test('Duel : égalité en finale → mort subite en Cash', () => {
  const g = game();
  round(g, 0, [GENERAL_KEY, GENERAL_KEY], [all(4, true), all(2, true)]);
  round(g, 1, ['t::A', 't::A'], [all(4, true), all(2, true)]);
  for (let p = 0; p < 3; p++) {
    g.do({ type: 'THEMES_OFFERED', part: p, proposals: [`x${p}a`, `x${p}b`, `x${p}c`] });
    g.do({ type: 'PICKED', part: p, stage: 0, theme: `x${p}a` }); g.do({ type: 'PICKED', part: p, stage: 1, theme: `x${p}b` });
    finalPart(g, p, [all(4, true), all(4, true)]);
  }
  assert.equal(g.s.step.name, 'tiebreak-intro');
  g.do({ type: 'TB_STARTED', series: 0, ids: ['q0', 'q1'] });
  for (const ok of [true, true]) { const turn = g.s.step.turn; g.do({ type: 'READY', turn }); assert.equal(g.s.step.name, 'question', 'pas de choix d’aide : Cash'); g.do({ type: 'ORAL_DONE', turn }); g.do({ type: 'ORAL_JUDGED', turn, ok }); g.do({ type: 'NEXT', turn }); }
  assert.equal(g.s.step.name, 'tiebreak-intro', 'deux bonnes réponses : on recommence');
  g.do({ type: 'TB_STARTED', series: 1, ids: ['q2', 'q3'] });
  const res = [];
  for (const ok of [false, true]) { const turn = g.s.step.turn; res.push(g.s.turns[turn].unit); g.do({ type: 'READY', turn }); g.do({ type: 'ORAL_DONE', turn }); g.do({ type: 'ORAL_JUDGED', turn, ok }); g.do({ type: 'NEXT', turn }); }
  assert.equal(g.s.step.name, 'podium'); assert.deepEqual(g.s.result.winners, [res[1]]); assert.ok(g.s.result.byTiebreak);
  assert.deepEqual(blockScores(g.s, 2), [27, 27], 'la mort subite ne change pas les scores');
});

test('Duel : thèmes précis proposés d’abord, les moins joués en premier, repli sur les grands thèmes', () => {
  const bank = syntheticBank(4);
  bank.qcm.forEach((q, i) => { q.sousTheme = i % 4 === 0 ? 'Rares' : i % 2 ? 'Sous A' : 'Sous B'; });
  const ex = new Set();
  const counts = playCounts([{ themes: [`${bank.qcm[1].theme}::Sous A`] }]);
  const o = offerThemes(bank, { seed: 's', label: 'p0', need: 3, excluded: ex, counts }, 4);
  assert.equal(o.list.length, 4);
  assert.ok(o.list.slice(0, o.precise).every(k => !k.endsWith('::*')), 'précis d’abord');
  const banned = new Set(o.list);
  const o2 = offerThemes(bank, { seed: 's', label: 'p1', need: 3, excluded: ex, banned, played: new Set() }, 4);
  assert.ok(o2.list.every(k => !banned.has(k)), 'aucun thème écarté reproposé');
  const d = drawTheme(bank, { seed: 's', label: 'm2', need: 6, excluded: ex });
  assert.ok(d && !d.endsWith('::*'));
  const r = reserveDuel(bank, { seed: 's', label: 'm2', keys: [d, d], difficulty: 'melange', count: 3, excluded: ex });
  assert.deepEqual(r.levels[0], r.levels[1], 'même niveau question par question');
  assert.equal(new Set([...r.ids[0], ...r.ids[1]]).size, 6, 'questions toutes différentes');
  assert.equal(duelThemeInfo(bank, GENERAL_KEY).label, 'Quiz général');
  assert.equal(duelThemeInfo(bank, d).label, d.split('::')[1]);
});
