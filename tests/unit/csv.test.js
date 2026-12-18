// Import et export CSV (v0.7.0) : format commun avec la base, lecture tolérante, erreurs par ligne, aller-retour.
import { test, assert } from '../harness.js';
import { parseCsv, csvToPack, questionsToCsv, resolveTheme, packIdFromFileName } from '../../js/questions/csv.js';
import { analyzeData } from '../../js/questions/validator.js';
import { buildBank } from '../../js/questions/bank.js';
import { voteProposals } from '../../js/questions/draw.js';
import { syntheticPack } from '../fixtures.js';

const HEAD = 'type;id;theme;sous_theme;niveau;question_ou_affirmation;bonne_reponse;leurre_1;leurre_2;leurre_3;explication;variantes';

test('CSV : guillemets, point-virgule et retour à la ligne dans une cellule, BOM, CRLF', () => {
  const { sep, rows } = parseCsv('﻿a;b;c\r\n"x;1";"il dit ""oui""";"deux\nlignes"\r\n\r\nz;;\r\n');
  assert.equal(sep, ';');
  assert.deepEqual(rows.map(r => r.cells), [['a', 'b', 'c'], ['x;1', 'il dit "oui"', 'deux\nlignes'], ['z', '', '']]);
  assert.deepEqual(rows.map(r => r.line), [1, 2, 5], 'numéros de ligne du fichier');
  assert.equal(parseCsv('a,b,c\n1,2,3').sep, ',');
  assert.equal(parseCsv('a\tb\tc\n1\t2\t3').sep, '\t');
});

test('CSV : ligne de la base (format questions.csv) lue telle quelle, VF reconnu', () => {
  const csv = [HEAD,
    'qcm;qp-oq-621-4;films;Animation;3;Dans Bee Movie, avec quelle humaine l’abeille Barry se lie-t-elle d’amitié ?;Vanessa;Jenny;Emma;Clara;Barry parle à des humains, dont Vanessa Bloom.;Vanessa Bloom|Mme Bloom',
    'vf;vf-1;sport;;1;Un match de football dure 90 minutes hors prolongations.;VRAI;;;;Deux mi-temps de 45 minutes.;',
  ].join('\n');
  const r = csvToPack(csv, { packId: 'prive-test' });
  assert.deepEqual(r.errors, []);
  const [q, v] = r.data.questions;
  assert.equal(q.id, 'qp-oq-621-4'); assert.equal(q.sousTheme, 'Animation'); assert.equal(q.niveau, 3);
  assert.equal(q.choix[q.solution], 'Vanessa'); assert.deepEqual(q.variantes, ['Vanessa Bloom', 'Mme Bloom']);
  assert.equal(v.type, 'vf'); assert.equal(v.solution, true); assert.equal(v.affirmation.startsWith('Un match'), true);
  assert.ok(analyzeData(r.data).ok, 'le paquet produit passe le validateur');
});

test('CSV : saisie « maison » tolérante (virgules, en-têtes accentués, libellés de thème, niveaux en mots, sans id)', () => {
  const csv = 'Thème,Question,Réponse,Leurre 1,Leurre 2,Leurre 3,Niveau,Explication\n'
    + 'Films,Qui réalise Jurassic Park ?,Steven Spielberg,James Cameron,George Lucas,Ridley Scott,facile,Sorti en 1993.\n'
    + 'Famille Martin,Où mamie est-elle née ?,Brest,Lorient,Quimper,Vannes,Moyen,Elle le raconte à chaque Noël.\n'
    + 'Famille Martin,Quel est le prénom du chien ?,Filou,Rex,Médor,Pataud,3,Adopté en 2019.';
  const r = csvToPack(csv, { packId: 'prive-famille', packName: 'Famille' });
  assert.deepEqual(r.errors, []);
  const qs = r.data.questions;
  assert.deepEqual(qs.map(q => q.theme), ['films', 'perso-famille-martin', 'perso-famille-martin']);
  assert.deepEqual(qs.map(q => q.niveau), [1, 2, 3]);
  assert.deepEqual(qs.map(q => q.id), ['prive-famille-1', 'prive-famille-2', 'prive-famille-3'], 'identifiants générés');
  assert.deepEqual(r.data.paquet.themes, { 'perso-famille-martin': { label: 'Famille Martin', icon: '⭐' } });
  const bank = buildBank([{ pack: r.data.paquet, questions: analyzeData(r.data).valid }]);
  assert.equal(bank.themes.find(t => t.id === 'perso-famille-martin').label, 'Famille Martin', 'libellé lisible dans la banque');
});

test('CSV : lignes refusées signalées avec leur numéro, sans bloquer les autres', () => {
  const csv = [HEAD,
    'qcm;;films;;2;Question correcte ?;A;B;C;D;Une explication.;',
    'qcm;;films;;5;Niveau impossible ?;A;B;C;D;Une explication.;',
    'qcm;;films;;2;Deux choix identiques ?;A;A;C;D;Une explication.;',
    'vf;;films;;2;Une affirmation ambiguë.;PEUT-ÊTRE;;;;Une explication.;',
    ';;;;2;Sans thème ?;A;B;C;D;Une explication.;',
    'qcm;;films;;2;Sans explication ?;A;B;C;D;;',
  ].join('\n');
  const r = csvToPack(csv, { packId: 'prive-x' });
  assert.equal(r.data.questions.length, 1);
  assert.deepEqual(r.errors.map(e => e.split(' :')[0]), ['Ligne 3', 'Ligne 4', 'Ligne 5', 'Ligne 6', 'Ligne 7']);
  assert.ok(r.errors[1].includes('identiques')); assert.ok(r.errors[4].includes('explication'));
  assert.ok(csvToPack('nom;age\nx;3').errors[0].startsWith('Colonnes manquantes'), 'en-tête inconnu');
});

test('CSV : export puis réimport identique (QCM, VF, variantes, oral désactivé, guillemets)', () => {
  const qs = [
    { id: 'p-1', type: 'qcm', theme: 'perso-bureau', niveau: 2, question: 'Qui a dit « On n’est pas des "pros" ; on s’amuse » ?', choix: ['Léa', 'Marc', 'Inès', 'Tom'], solution: 2, explication: 'Au séminaire,\nen 2025.', variantes: ['Inès D.'], oralOk: false, typeReponse: 'personne' },
    { id: 'p-2', type: 'vf', theme: 'sport', niveau: 1, affirmation: 'Le Tour de France passe par Paris.', solution: true, explication: 'Arrivée sur les Champs-Élysées.' },
  ];
  const csv = questionsToCsv(qs);
  assert.ok(csv.startsWith('﻿type;id;theme;'), 'BOM et en-tête');
  const r = csvToPack(csv, { packId: 'prive-bureau', knownThemes: { 'perso-bureau': { label: 'Bureau', icon: '⭐' } } });
  assert.deepEqual(r.errors, []);
  const [a, b] = r.data.questions;
  assert.equal(a.question, qs[0].question); assert.equal(a.choix[a.solution], 'Inès');
  assert.deepEqual([...a.choix].sort(), [...qs[0].choix].sort());
  assert.equal(a.explication, 'Au séminaire,\nen 2025.'); assert.equal(a.oralOk, false); assert.equal(a.typeReponse, 'personne'); assert.deepEqual(a.variantes, ['Inès D.']);
  assert.equal(a.theme, 'perso-bureau');
  assert.equal(b.type, 'vf'); assert.equal(b.solution, true);
  assert.equal(questionsToCsv(r.data.questions.map(q => ({ ...q }))).split('\r\n').length, csv.split('\r\n').length);
  // Thème perso exporté par son libellé : réimporté sans connaître le paquet d'origine, il garde son libellé.
  const lab = csvToPack(questionsToCsv(qs, { themes: { 'perso-bureau': { label: 'Le Bureau', icon: '⭐' } } }), { packId: 'prive-b' });
  assert.equal(lab.data.questions[0].theme, 'perso-le-bureau');
  assert.equal(lab.data.paquet.themes['perso-le-bureau'].label, 'Le Bureau');
});

test('CSV : thèmes, noms de fichiers, et thème perso proposé au vote dès qu’il a assez de questions', () => {
  assert.deepEqual(resolveTheme('Histoire et géographie'), { id: 'histoire-geo' });
  assert.deepEqual(resolveTheme('series-tv'), { id: 'series-tv' });
  assert.equal(resolveTheme('Nos vacances !').id, 'perso-nos-vacances');
  assert.equal(packIdFromFileName('quiz-party-prive-famille.csv'), 'prive-famille');
  assert.equal(packIdFromFileName('Quiz de Noël 2026.CSV'), 'prive-quiz-de-noel-2026');
  const perso = { pack: { id: 'prive-v', prive: true, themes: { 'perso-vacances': { label: 'Vacances', icon: '⭐' } } },
    questions: Array.from({ length: 12 }, (_, i) => ({ id: `v-${i}`, type: 'qcm', theme: 'perso-vacances', niveau: 2, question: `Q${i} ?`, choix: ['a', 'b', 'c', 'd'], solution: 0, explication: 'x' })) };
  const bank = buildBank([syntheticPack(5, ['films']), perso]);
  let seen = false;
  for (let seed = 0; seed < 20 && !seen; seed++) seen = voteProposals(bank, { seed, round: 0, difficulty: 'melange', tours: 10, units: 1, excluded: new Set(), played: [] }).includes('perso-vacances');
  assert.ok(seen, 'le thème perso est proposé au vote');
  assert.ok(!voteProposals(bank, { seed: 1, round: 0, difficulty: 'melange', tours: 13, units: 1, excluded: new Set(), played: [] }).includes('perso-vacances'), 'pas assez de questions : pas proposé');
});
