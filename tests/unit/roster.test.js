import { test, assert } from '../harness.js';
import { resizePeople, findDuplicates, displayName } from '../../js/roster/people.js';
import { shuffleTeams, swapMembers, moveMember, teamsProblems, spokesperson, compositionKey } from '../../js/roster/teams.js';
import { rngFor } from '../../js/core/rng.js';

test('noms par défaut « Joueur n » et conservation des noms saisis', () => {
  let p = resizePeople([], 3);
  assert.deepEqual(p.map(x => x.name), ['Joueur 1', 'Joueur 2', 'Joueur 3']);
  p[0].name = 'Léa';
  p = resizePeople(p, 5);
  assert.equal(p[0].name, 'Léa'); assert.equal(p.length, 5);
  assert.equal(displayName({ name: '   ' }, 1), 'Joueur 2');
});

test('doublons détectés sans tenir compte de la casse ni des espaces', () => {
  assert.deepEqual(findDuplicates(['Léa', ' léa ', 'Tom', 'LEA']), [[0, 1, 3]]);
  assert.deepEqual(findDuplicates(['Inès', 'Tom']), []);
});

test('mélange : 8 personnes en 4 équipes de 2, 7 en 3 équipes avec écart ≤ 1', () => {
  for (const [n, k] of [[8, 4], [7, 3], [12, 5], [2, 2]]) {
    const people = resizePeople([], n);
    const teams = shuffleTeams(rngFor(1, n), people, k);
    const sizes = teams.map(t => t.members.length);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.equal(sizes.reduce((a, b) => a + b, 0), n);
    assert.deepEqual(teamsProblems(teams), []);
  }
});

test('échange : équilibre conservé ; déplacement : déséquilibre signalé ; équipe vide refusée', () => {
  const people = resizePeople([], 4);
  let teams = shuffleTeams(rngFor(2), people, 2);
  const [a] = teams[0].members, [b] = teams[1].members;
  const swapped = swapMembers(teams, a, b);
  assert.ok(swapped[0].members.includes(b) && swapped[1].members.includes(a));
  const moved = moveMember(teams, a, teams[1].id);
  assert.ok(teamsProblems(moved).includes('desequilibre'));
  const empty = moveMember(moveMember(teams, teams[0].members[0], teams[1].id), teams[0].members[1], teams[1].id);
  assert.ok(teamsProblems(empty).includes('vide'));
});

test('porte-parole tournant et clé de composition indépendante de l’ordre', () => {
  const t = { members: ['a', 'b'] };
  assert.deepEqual([0, 1, 2].map(i => spokesperson(t, i)), ['a', 'b', 'a']);
  assert.equal(compositionKey('teams', [{ members: ['b', 'a'] }, { members: ['c'] }]), compositionKey('teams', [{ members: ['c'] }, { members: ['a', 'b'] }]));
});
