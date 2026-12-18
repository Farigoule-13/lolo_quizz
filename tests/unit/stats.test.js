// Statistiques de soirée (v0.9.0) : palmarès, série, records, thèmes, parties anciennes sans détail.
import { test, assert } from '../harness.js';
import { computeStats } from '../../js/core/stats.js';
import { recordGame, newSoiree } from '../../js/core/soiree.js';

test('statistiques : palmarès, série de victoires, records par mode, thèmes joués', () => {
  const s = newSoiree();
  s.people = [{ id: 'pa', name: 'Léa' }, { id: 'pb', name: 'Tom' }, { id: 'pc', name: 'Inès' }];
  const keys = ['pa', 'pb', 'pc'], names = ['Léa', 'Tom', 'Inès'];
  const play = (mode, winnerIdx, scores, themes) => recordGame(s, { compoKey: 'c', compoLabel: '3 joueurs', unitKeys: keys, winnerIdx, mode, questionIds: [`${mode}-${s.history.length}`],
    detail: { keys, names, scores, themes, questions: 1 } });
  s.history.push({ mode: 'apero', compoKey: 'c', winners: ['pc'], at: 1 }); // partie d'avant la v0.9.0, sans détail
  play('apero', [0], [12, 8, 5], ['films', 'sport']);
  play('risque', [0], [30, 22, 18], ['films']);
  play('apero', [0], [9, 11, 4], ['musique']);     // gagnante au départage malgré un score inférieur
  play('duel', [1, 2], [20, 20, 0], ['films::Animation']);
  const st = computeStats(s);
  assert.equal(st.games, 5);
  assert.deepEqual(st.byMode, { apero: 3, risque: 1, duel: 1 });
  assert.deepEqual(st.wins.map(w => [w.name, w.wins, w.games]), [['Léa', 3, 4], ['Inès', 2, 5], ['Tom', 1, 4]], 'victoire partagée comptée pour chacun ; ancienne partie : comptée pour son seul vainqueur connu');
  assert.deepEqual(st.streak, { key: 'pa', name: 'Léa', n: 3 });
  assert.deepEqual(st.records.apero, { score: 12, name: 'Léa', at: s.history[1].at });
  assert.equal(st.records.risque.score, 30);
  assert.deepEqual(st.themes[0], { theme: 'films', n: 2 });
  assert.equal(st.questions, 4);
});

test('statistiques : soirée vide ou absente', () => {
  assert.equal(computeStats(newSoiree()).games, 0);
  assert.deepEqual(computeStats(null).wins, []);
  assert.equal(computeStats(null).streak, null);
});
