// Tests de la chaîne d'import (Node uniquement). Les exemples ci-dessous imitent des structures plausibles ;
// ils ne remplacent pas un essai sur les vrais fichiers des sources.
import { test, assert } from '../harness.js';
import { extractRaw, resolveAnswer, convert, levelFrom, themeFor } from '../../tools/import/import.mjs';
import { qualityCheck } from '../../tools/import/filters.mjs';
import { inferTypeReponse } from '../../js/questions/typeReponse.js';

const oqdbLike = {
  'fournisseur': 'Exemple', 'licence': 'CC BY-SA', 'rédacteur': 'Auteur',
  'catégorie-nom-slogan': { fr: { 'catégorie': 'Géographie', nom: 'Capitales', slogan: '' } },
  quizz: { fr: {
    'débutant': [{ id: 1, question: 'Quelle ville est la capitale du Portugal ?', propositions: ['Porto', 'Lisbonne', 'Faro', 'Braga'], 'réponse': 'Lisbonne', anecdote: 'Lisbonne se situe sur l’estuaire du Tage.' }],
    'confirmé': [{ id: 2, question: 'Quelle ville est la capitale de l’Australie ?', propositions: ['Sydney', 'Canberra', 'Melbourne', 'Perth'], 'réponse': 'Canberra', anecdote: 'Canberra a été construite pour départager Sydney et Melbourne.' }],
    'expert': [{ id: 3, question: 'Quelle question invalide ?', propositions: ['A', 'B', 'C', 'D'], 'réponse': 'Z', anecdote: '' }],
  } },
};

const qultureLike = { questions: [
  { question: 'Combien de cordes compte un violon classique ?', choices: ['Trois', 'Quatre', 'Cinq', 'Six'], answer: 1, explanation: 'Sol, ré, la, mi.', category: 'Musique', difficulty: 'facile', sources: ['https://fr.wikipedia.org/wiki/Violon'], verified_at: '2026-08-26T10:00:00Z' },
] };

test('import : questions trouvées dans une structure imbriquée, niveau hérité de la clé', () => {
  const raws = extractRaw(oqdbLike, 'a.json');
  assert.equal(raws.length, 3);
  assert.deepEqual(raws.map(r => r.level), [1, 2, 3]);
  assert.equal(raws[0].category, 'Géographie');
});

test('import : réponse retrouvée par son texte, par index ou par lettre', () => {
  assert.equal(resolveAnswer({ choices: ['a', 'b', 'c', 'd'], answer: 'C' }).solution, 2);
  assert.equal(resolveAnswer({ choices: ['Porto', 'Lisbonne', 'x', 'y'], answer: ' lisbonne ' }).solution, 1);
  assert.equal(resolveAnswer({ choices: ['a', 'b', 'c', 'd'], answer: 3 }).solution, 3);
  const r = resolveAnswer({ choices: ['a', 'b', 'c'], answer: 'd' });
  assert.equal(r.choices.length, 4); assert.equal(r.solution, 3);
  assert.equal(resolveAnswer({ choices: ['a', 'b', 'c', 'd'], answer: 'z' }), null);
});

test('import : conversion complète, question invalide écartée, thème et type déduits', () => {
  const raws = [...extractRaw(oqdbLike, 'a.json'), ...extractRaw(qultureLike, 'b.json')];
  const { questions, rejected } = convert(raws, { source: 'test', importYear: 2026 });
  assert.equal(questions.length, 3);
  assert.equal(rejected.length, 1);
  assert.ok(questions.every(q => q.theme === 'histoire-geo' || q.theme === 'musique'));
  assert.equal(questions.find(q => /Portugal/.test(q.question)).typeReponse, 'lieu');
  assert.equal(questions.find(q => /violon/.test(q.question)).typeReponse, 'nombre');
  assert.equal(questions.find(q => /violon/.test(q.question)).verifieLe, '2026-08-26');
});

test('niveaux : débutant/confirmé/expert, facile/moyen/difficile, échelle sur 5', () => {
  assert.deepEqual(['débutant', 'confirmé', 'expert', 'Facile', 'moyen', 'Difficile', '1 / 5', '3 / 5', '5 / 5'].map(levelFrom), [1, 2, 3, 1, 2, 3, 1, 2, 3]);
});

test('thèmes : catégories connues et inconnues', () => {
  assert.equal(themeFor('Cinéma').theme, 'films');
  assert.equal(themeFor('Séries TV').theme, 'series-tv');
  assert.ok(!themeFor('Brocante').mapped);
});

test('filtres : mots datés et années récentes signalés, « toutes ces réponses » écarté', () => {
  const q = { question: 'Qui est actuellement le capitaine de l’équipe ?', choix: ['A', 'B', 'C', 'D'], solution: 0, explication: 'Une explication.' };
  assert.equal(qualityCheck(q).action, 'flag');
  assert.equal(qualityCheck({ ...q, question: 'Quel film est sorti en 2025 au cinéma ?' }, { importYear: 2026 }).action, 'flag');
  assert.equal(qualityCheck({ ...q, question: 'Laquelle est juste parmi celles-ci ?', choix: ['A', 'B', 'C', 'Toutes ces réponses'] }).action, 'reject');
});

test('type de réponse : date, personne, titre', () => {
  assert.equal(inferTypeReponse('En quelle année a eu lieu la prise de la Bastille ?', '1789'), 'date');
  assert.equal(inferTypeReponse('Qui a peint La Joconde ?', 'Léonard de Vinci'), 'personne');
  assert.equal(inferTypeReponse('Quel film a remporté la Palme d’or ?', 'X'), 'titre');
});
