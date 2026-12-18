// Tests de propriétés : parties aléatoires dans tous les modes et toutes les tailles.
import { test, assert } from '../harness.js';
import { replay, scores } from '../../js/core/engine.js';
import { syntheticBank, units } from '../fixtures.js';
import { createSim, randomStrategy } from '../sim.js';

test('propriétés : 300 parties aléatoires (2 modes × 2 configurations × tailles × difficultés)', () => {
  const bank = syntheticBank(40);
  let games = 0;
  for (const mode of ['apero', 'risque'])
    for (const config of ['solo', 'teams'])
      for (const n of config === 'solo' ? [2, 5, 8, 12] : [2, 3, 4, 6])
        for (const difficulty of ['facile', 'moyen', 'difficile', 'melange'])
          for (let seed = 1; seed <= 5 - (n > 6 ? 3 : 0); seed++) {
            const sim = createSim({ bank, mode, config, unitsList: units(n, config), difficulty, seed });
            sim.playAll(randomStrategy(seed * 31 + n));
            const s = sim.state;
            games++;
            const main = s.turns.filter(t => !t.tb);
            const ids = s.turns.map(t => t.qid);
            assert.equal(new Set(ids).size, ids.length, 'aucune question répétée');
            const per = s.meta.units.map((_, u) => main.filter(t => t.unit === u).length);
            assert.equal(new Set(per).size, 1, 'même nombre de questions par unité');
            assert.equal(main.length, s.meta.plan.questions);
            for (let g = 0; g < s.meta.plan.tours; g++) {
              const lv = new Set(main.filter(t => t.tour === g).map(t => t.level));
              assert.equal(lv.size, 1, 'même niveau pour toutes les unités d’un tour');
            }
            assert.ok(scores(s).every(x => x >= 0), 'aucun score négatif');
            assert.deepEqual(replay(sim.events), s, 'relecture identique');
            assert.equal(s.step.name, 'podium');
            assert.ok(s.result.winners.length >= 1);
          }
  assert.ok(games >= 150, `${games} parties jouées`);
});
