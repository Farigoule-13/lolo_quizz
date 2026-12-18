#!/usr/bin/env node
// Valide toute la banque publique : node tools/validate-questions.mjs
// Contrôle chaque paquet listé dans data/questions/index.json, les identifiants en double entre paquets,
// et affiche la répartition par thème et par niveau.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeData } from '../js/questions/validator.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const qdir = path.join(ROOT, 'data/questions');
const idx = JSON.parse(fs.readFileSync(path.join(qdir, 'index.json'), 'utf8'));
let errors = 0;
const ids = new Set();
const table = {};
for (const p of idx.paquets) {
  const file = path.join(qdir, p.fichier);
  const r = analyzeData(JSON.parse(fs.readFileSync(file, 'utf8')), ids);
  r.valid.forEach(q => { ids.add(q.id); (table[q.theme] ??= [0, 0, 0])[q.niveau - 1]++; });
  if (r.errors.length) { errors += r.errors.length; console.log(`✗ ${p.fichier} : ${r.errors.length} erreur(s)`); r.errors.slice(0, 10).forEach(e => console.log('   ' + e)); }
  else console.log(`✓ ${p.fichier} : ${r.valid.length} questions${r.warnings.length ? ` (${r.warnings.length} avertissement(s))` : ''}`);
}
console.log('\nThème                 niv.1  niv.2  niv.3  total');
for (const [t, [a, b, c]] of Object.entries(table).sort()) console.log(`${t.padEnd(20)} ${String(a).padStart(6)} ${String(b).padStart(6)} ${String(c).padStart(6)} ${String(a + b + c).padStart(6)}`);
console.log(`\nTotal : ${ids.size} questions · ${errors} erreur(s)`);
process.exit(errors ? 1 : 0);
