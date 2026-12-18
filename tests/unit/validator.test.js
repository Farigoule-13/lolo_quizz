import { test, assert } from '../harness.js';
import { analyzeText } from '../../js/questions/validator.js';

const good = { id: 'monde-001', theme: 'histoire-geo', niveau: 1, question: 'Quelle ville est la capitale du Portugal ?', choix: ['Porto', 'Lisbonne', 'Faro', 'Braga'], solution: 1, explication: 'Lisbonne se situe sur l’estuaire du Tage.' };
const pack = (qs, extra = {}) => JSON.stringify({ format: 'quiz-party/questions', formatVersion: 1, paquet: { id: 'p', nom: 'P', licence: 'CC-BY-SA-4.0', ...extra }, questions: qs });

test('paquet valide accepté', () => {
  const r = analyzeText(pack([good]));
  assert.ok(r.ok); assert.equal(r.valid.length, 1); assert.deepEqual(r.errors, []);
});

test('tableau nu du CCH accepté comme paquet privé', () => {
  const r = analyzeText(JSON.stringify([good]));
  assert.ok(r.ok); assert.ok(r.pack.prive);
});

test('S13 · JSON illisible : message avec position', () => {
  const r = analyzeText('{"format": "quiz-party/questions",\n "questions": [ }');
  assert.ok(!r.ok); assert.ok(/illisible/.test(r.errors[0]));
});

test('entrées invalides refusées une par une, les valides gardées', () => {
  const bad = [
    { ...good, id: 'a-1', solution: 4 },
    { ...good, id: 'a-2', choix: ['A', 'a', 'B', 'C'] },
    { ...good, id: 'a-3', niveau: 5 },
    { ...good, id: 'a-4', explication: '' },
    { ...good, id: 'a-5', choix: ['A', 'B', 'C'] },
    { ...good, id: 'a-6', choix: ['A', 'B', 'C', 'Toutes ces réponses'] },
    { ...good, id: 'A B' },
    good,
    { ...good },
  ];
  const r = analyzeText(pack(bad));
  assert.equal(r.valid.length, 1);
  assert.equal(r.errors.length, 8);
  assert.ok(r.errors.some(e => /déjà utilisé/.test(e)));
});

test('identifiant déjà présent dans la banque active refusé', () => {
  const r = analyzeText(pack([good]), new Set(['monde-001']));
  assert.ok(!r.ok);
});

test('version de format trop récente refusée, paquet sans licence signalé', () => {
  assert.ok(!analyzeText(JSON.stringify({ format: 'quiz-party/questions', formatVersion: 9, questions: [] })).ok);
  const r = analyzeText(JSON.stringify({ format: 'quiz-party/questions', formatVersion: 1, paquet: { id: 'x' }, questions: [good] }));
  assert.ok(r.warnings.some(w => /licence/.test(w)));
});

test('Vrai/Faux : solution booléenne exigée', () => {
  const vf = { id: 'vf-1', type: 'vf', theme: 'histoire-geo', niveau: 1, affirmation: 'Le Rhône prend sa source en Suisse.', solution: true, explication: 'Glacier du Rhône.' };
  assert.ok(analyzeText(pack([vf])).ok);
  assert.ok(!analyzeText(pack([{ ...vf, solution: 'vrai' }])).ok);
});
