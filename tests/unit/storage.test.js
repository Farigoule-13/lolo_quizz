import { test, assert } from '../harness.js';
import { memoryBackend } from '../../js/storage/db.js';
import { newSoiree, recordGame, mergeSeenEver, migrateSoiree } from '../../js/core/soiree.js';

test('stockage mémoire : écrire, lire, effacer', async () => {
  const db = memoryBackend();
  await db.set('a', { x: 1 });
  assert.deepEqual(await db.get('a'), { x: 1 });
  await db.del('a');
  assert.equal(await db.get('a'), undefined);
});

test('victoires comptées par composition, sans mélanger les compositions', () => {
  const s = newSoiree();
  recordGame(s, { compoKey: 'teams:A|B', compoLabel: '2 équipes', unitKeys: ['A', 'B'], winnerIdx: [1], mode: 'apero', questionIds: ['q1'] });
  recordGame(s, { compoKey: 'teams:A|B', compoLabel: '2 équipes', unitKeys: ['A', 'B'], winnerIdx: [1], mode: 'risque', questionIds: ['q2'] });
  recordGame(s, { compoKey: 'solo:x|y', compoLabel: '2 joueurs', unitKeys: ['x', 'y'], winnerIdx: [0, 1], mode: 'apero', questionIds: ['q3'] });
  assert.equal(s.compositions['teams:A|B'].wins.B, 2);
  assert.equal(s.compositions['teams:A|B'].games, 2);
  assert.equal(s.compositions['solo:x|y'].wins.x, 1);
  assert.deepEqual(Object.keys(s.seenSoiree).sort(), ['q1', 'q2', 'q3']);
});

test('historique entre soirées conservé', () => {
  const e = mergeSeenEver({ a: 1 }, ['b'], 5);
  assert.deepEqual(e, { a: 1, b: 5 });
});

test('migration tolérante d’une ancienne sauvegarde', () => {
  const m = migrateSoiree({ people: [{ id: 'p1', name: 'Léa' }] });
  assert.ok(m.compositions && m.seenSoiree && m.history);
  assert.equal(migrateSoiree(null), null);
});
