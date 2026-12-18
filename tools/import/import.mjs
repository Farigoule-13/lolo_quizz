#!/usr/bin/env node
// Import hors ligne de bases de questions existantes (OpenQuizzDB, Qulture, OpenTriviaQA-FR…) vers le format Quiz Party.
//
// Usage :
//   node tools/import/import.mjs --source oqdb --licence CC-BY-SA-4.0 \
//        --attribution "Questions issues d'OpenQuizzDB (openquizzdb.org)" --url https://www.openquizzdb.org/ \
//        chemin/vers/fichiers-ou-dossier [...]
//
// Le script lit les fichiers JSON, reconnaît les questions quelle que soit leur imbrication, rattache les catégories aux
// thèmes (themes-map.json), applique les filtres de qualité, écarte les doublons, déduit le type de réponse, puis écrit
// data/questions/<source>/<theme>.json, met à jour data/questions/index.json et data/questions/CREDITS.md.
// Un rapport détaillé est écrit dans tools/import/rapport-<source>.md (questions écartées ou à relire).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../../js/core/text.js';
import { hashString } from '../../js/core/rng.js';
import { inferTypeReponse } from '../../js/questions/typeReponse.js';
import { analyzeData } from '../../js/questions/validator.js';
import { qualityCheck, dedupe } from './filters.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '../..');
const THEME_MAP = JSON.parse(fs.readFileSync(path.join(here, 'themes-map.json'), 'utf8'));

// ---------- Reconnaissance des questions dans un JSON quelconque ----------
const K = {
  question: ['question', 'enonce', 'énoncé', 'question_text', 'intitule', 'intitulé', 'texte'],
  choices: ['propositions', 'choix', 'choices', 'options', 'reponses_possibles', 'answers'],
  answer: ['réponse', 'reponse', 'answer', 'bonne_reponse', 'bonne réponse', 'correct_answer', 'correct', 'solution', 'good_answer'],
  explication: ['anecdote', 'explication', 'explanation', 'explications', 'commentaire'],
  category: ['catégorie', 'categorie', 'category', 'theme', 'thème', 'famille', 'rubrique'],
  level: ['niveau', 'level', 'difficulte', 'difficulté', 'difficulty'],
  source: ['source', 'sources', 'reference', 'références', 'url'],
  verified: ['verifie_le', 'verifieLe', 'verified_at', 'date_verification', 'date_de_verification', 'verification_date'],
};
const pickKey = (o, keys) => keys.find(k => Object.prototype.hasOwnProperty.call(o, k));

export function levelFrom(v) {
  if (v == null) return null;
  const s = normalize(String(v));
  if (/^(debutant|facile|easy|1)$/.test(s)) return 1;
  if (/^(confirme|moyen|intermediaire|medium|2)$/.test(s)) return 2;
  if (/^(expert|difficile|hard|3)$/.test(s)) return 3;
  const m = /^(\d)\s*(sur|\/)?\s*5$/.exec(String(v).trim().replace(/\s+/g, ' ')) ?? /^(\d) 5$/.exec(s);
  if (m) { const n = Number(m[1]); return n <= 2 ? 1 : n === 3 ? 2 : 3; }
  return null;
}

/** Parcourt un JSON et renvoie les objets « question » avec leur contexte (catégorie, niveau hérités). */
export function extractRaw(data, file = '') {
  const out = [];
  const meta = { file, category: null, level: null };
  // Métadonnées OpenQuizzDB éventuelles en tête de fichier.
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const cns = data['catégorie-nom-slogan'] ?? data['categorie-nom-slogan'];
    const fr = cns?.fr ?? cns;
    if (fr) meta.category = fr['catégorie'] ?? fr.categorie ?? null;
    meta.quizName = fr?.nom ?? null;
    meta.author = data['rédacteur'] ?? data.redacteur ?? null;
    meta.licence = data.licence ?? null;
  }
  walk(data, { ...meta }, '');
  return out;

  function walk(node, ctx, keyName) {
    if (Array.isArray(node)) { node.forEach(n => walk(n, ctx, keyName)); return; }
    if (!node || typeof node !== 'object') return;
    const lv = levelFrom(keyName);
    const c = { ...ctx, level: lv ?? ctx.level };
    const qk = pickKey(node, K.question), ck = pickKey(node, K.choices);
    if (qk && typeof node[qk] === 'string' && (ck || pickKey(node, K.answer))) {
      out.push(toRaw(node, c));
      return;
    }
    const catKey = pickKey(node, K.category);
    if (catKey && typeof node[catKey] === 'string') c.category = node[catKey];
    for (const [k, v] of Object.entries(node)) if (typeof v === 'object') walk(v, c, k);
  }
}

function toRaw(o, ctx) {
  const get = (keys) => { const k = pickKey(o, keys); return k ? o[k] : undefined; };
  let choices = get(K.choices);
  if (choices && !Array.isArray(choices) && typeof choices === 'object') choices = Object.values(choices);
  const lvRaw = get(K.level);
  const src = get(K.source);
  return {
    ref: o.id ?? o.ID ?? null,
    question: String(get(K.question) ?? '').trim(),
    choices: Array.isArray(choices) ? choices.map(c => (typeof c === 'object' ? (c.texte ?? c.text ?? c.label ?? '') : c)).map(c => String(c).trim()) : [],
    answer: get(K.answer),
    explication: String(get(K.explication) ?? '').trim(),
    category: get(K.category) ?? ctx.category,
    level: levelFrom(lvRaw) ?? ctx.level,
    sourceRef: Array.isArray(src) ? src.join(' ; ') : (typeof src === 'string' ? src : null),
    verified: get(K.verified) ?? null,
    file: ctx.file, quizName: ctx.quizName, author: ctx.author,
  };
}

/** Trouve l'index de la bonne réponse. Renvoie { choices, solution } ou null. */
export function resolveAnswer(raw) {
  let choices = raw.choices.filter(c => c !== '');
  let a = raw.answer;
  if (Array.isArray(a)) a = a[0];
  if (a && typeof a === 'object') a = a.texte ?? a.text ?? a.label;
  if (typeof a === 'number' && Number.isInteger(a)) {
    if (a >= 0 && a < choices.length) return { choices, solution: a };
    return null;
  }
  if (typeof a === 'string') {
    const s = a.trim();
    if (/^[A-Da-d]$/.test(s) && choices.length === 4 && !choices.some(c => normalize(c) === normalize(s))) return { choices, solution: s.toUpperCase().charCodeAt(0) - 65 };
    const idx = choices.findIndex(c => normalize(c) === normalize(s));
    if (idx >= 0) return { choices, solution: idx };
    if (choices.length === 3 && s) return { choices: [...choices, s], solution: 3 };
  }
  return null;
}

export function themeFor(category) {
  const k = normalize(category ?? '');
  if (!k) return { theme: 'culture-generale', mapped: false };
  if (THEME_MAP[k]) return { theme: THEME_MAP[k], mapped: true };
  const partial = Object.keys(THEME_MAP).find(key => !key.startsWith('_') && (k.includes(key) || key.includes(k)));
  return partial ? { theme: THEME_MAP[partial], mapped: true } : { theme: 'culture-generale', mapped: false };
}

/** Convertit des enregistrements bruts. Renvoie { questions, rejected, flagged, unmapped }. */
export function convert(raws, { source, importYear }) {
  const questions = [], rejected = [], flagged = [], unmapped = new Map();
  for (const r of raws) {
    const res = resolveAnswer(r);
    const { theme, mapped } = themeFor(r.category);
    if (!mapped) unmapped.set(r.category ?? '(aucune)', (unmapped.get(r.category ?? '(aucune)') ?? 0) + 1);
    const base = {
      id: `${source}-${theme}-${hashString(normalize(r.question)).toString(36)}`,
      type: 'qcm', theme, niveau: r.level ?? 2,
      question: r.question,
      choix: res?.choices ?? r.choices, solution: res?.solution ?? -1,
      explication: r.explication || '',
      typeReponse: res ? inferTypeReponse(r.question, res.choices[res.solution]) : 'autre',
      origine: { source, ref: [r.quizName, r.ref].filter(Boolean).join(' #') || path.basename(r.file), modifie: false },
    };
    if (r.sourceRef) base.source = r.sourceRef;
    if (r.verified) base.verifieLe = String(r.verified).slice(0, 10);
    if (!base.explication) base.explication = `Réponse : ${base.choix[base.solution] ?? '?'}.`; // les sources sans anecdote restent valides, mais signalées
    const qc = qualityCheck({ ...base, explication: r.explication }, { importYear });
    if (qc.action === 'reject' || !res) { rejected.push({ question: r.question, reasons: res ? qc.reasons : ['réponse introuvable', ...qc.reasons] }); continue; }
    if (qc.action === 'flag') flagged.push({ id: base.id, question: r.question, reasons: qc.reasons });
    questions.push(base);
  }
  return { questions, rejected, flagged, unmapped };
}

// ---------- Programme principal ----------
function parseArgs(argv) {
  const a = { files: [] };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v.startsWith('--')) a[v.slice(2)] = (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) ? true : argv[++i];
    else a.files.push(v);
  }
  return a;
}

function listJson(p) {
  const st = fs.statSync(p);
  if (st.isDirectory()) return fs.readdirSync(p).flatMap(f => listJson(path.join(p, f)));
  return p.toLowerCase().endsWith('.json') ? [p] : [];
}

export function writeIndexAndCredits() {
  const qdir = path.join(ROOT, 'data/questions');
  const packs = [];
  for (const dir of fs.readdirSync(qdir, { withFileTypes: true }).filter(d => d.isDirectory())) {
    for (const f of fs.readdirSync(path.join(qdir, dir.name)).filter(f => f.endsWith('.json')).sort()) {
      const data = JSON.parse(fs.readFileSync(path.join(qdir, dir.name, f), 'utf8'));
      packs.push({ fichier: `./${dir.name}/${f}`, id: data.paquet.id, paquet: data.paquet, n: data.questions.length });
    }
  }
  fs.writeFileSync(path.join(qdir, 'index.json'), JSON.stringify({ format: 'quiz-party/index', formatVersion: 1, paquets: packs.map(p => ({ fichier: p.fichier, id: p.id })) }, null, 2) + '\n');
  const bySource = new Map();
  for (const p of packs) { const k = p.paquet.attribution ?? p.paquet.id; if (!bySource.has(k)) bySource.set(k, { paquet: p.paquet, n: 0, files: [] }); const e = bySource.get(k); e.n += p.n; e.files.push(p.fichier); }
  let md = '# Crédits des questions\n\nCe fichier est généré par `tools/import/import.mjs`. Les questions reprises de bases existantes restent sous la licence de leur source ; les adaptations sont signalées par `origine.modifie` dans chaque question.\n\n';
  for (const [k, e] of bySource) {
    md += `## ${k}\n\n- Licence : ${e.paquet.licence ?? 'non précisée'}\n- Source : ${e.paquet.sourceUrl ?? '—'}\n- Importé le : ${e.paquet.importeLe ?? '—'}\n- Questions : ${e.n}\n- Fichiers : ${e.files.join(', ')}\n\n`;
  }
  if (!bySource.size) md += '_Aucune banque publique installée pour le moment._\n';
  fs.writeFileSync(path.join(qdir, 'CREDITS.md'), md);
  return packs;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args['index-only']) { writeIndexAndCredits(); console.log('Index et crédits régénérés.'); return; }
  if (!args.source || !args.files.length) {
    console.error('Usage : node tools/import/import.mjs --source <oqdb|qulture|otqa> --licence <spdx> --attribution "<texte>" --url <url> <fichiers ou dossiers JSON>');
    process.exit(2);
  }
  const source = args.source.replace(/[^a-z0-9-]/g, '');
  const importYear = Number(args.year ?? new Date().getFullYear());
  const raws = [];
  const unreadable = [];
  for (const f of args.files.flatMap(listJson)) {
    try { raws.push(...extractRaw(JSON.parse(fs.readFileSync(f, 'utf8')), f)); }
    catch (e) { unreadable.push(`${f} : ${e.message}`); }
  }
  const { questions, rejected, flagged, unmapped } = convert(raws, { source, importYear });
  // Doublons : dans l'import et avec la banque existante.
  const qdir = path.join(ROOT, 'data/questions');
  const existing = [];
  for (const dir of fs.existsSync(qdir) ? fs.readdirSync(qdir, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== source) : [])
    for (const f of fs.readdirSync(path.join(qdir, dir.name)).filter(f => f.endsWith('.json')))
      existing.push(...JSON.parse(fs.readFileSync(path.join(qdir, dir.name, f), 'utf8')).questions);
  const { kept, dropped } = dedupe(questions, existing);
  // Écriture par thème.
  const today = new Date().toISOString().slice(0, 10);
  const outDir = path.join(qdir, source);
  fs.mkdirSync(outDir, { recursive: true });
  const byTheme = new Map();
  kept.forEach(q => { if (!byTheme.has(q.theme)) byTheme.set(q.theme, []); byTheme.get(q.theme).push(q); });
  const stats = [];
  for (const [theme, qs] of byTheme) {
    const pack = {
      format: 'quiz-party/questions', formatVersion: 1,
      paquet: { id: `${source}-${theme}`, nom: theme, langue: 'fr', version: '1.0.0', prive: false, licence: args.licence ?? null, attribution: args.attribution ?? null, sourceUrl: args.url ?? null, importeLe: today },
      questions: qs.sort((a, b) => a.niveau - b.niveau || a.id.localeCompare(b.id)),
    };
    const check = analyzeData(pack);
    if (check.errors.length) { console.error(`Paquet ${theme} : ${check.errors.length} erreur(s) de validation`, check.errors.slice(0, 5)); process.exit(1); }
    fs.writeFileSync(path.join(outDir, `${theme}.json`), JSON.stringify(pack, null, 1) + '\n');
    const lv = [1, 2, 3].map(l => qs.filter(q => q.niveau === l).length);
    stats.push(`| ${theme} | ${qs.length} | ${lv.join(' / ')} |`);
  }
  writeIndexAndCredits();
  // Rapport.
  let md = `# Rapport d'import « ${source} » — ${today}\n\n`;
  md += `- Questions lues : ${raws.length}\n- Retenues : ${kept.length}\n- Écartées (invalides) : ${rejected.length}\n- Doublons écartés : ${dropped.length}\n- À relire (signalées) : ${flagged.length}\n- Fichiers illisibles : ${unreadable.length}\n\n`;
  md += `| Thème | Questions | Niveaux 1 / 2 / 3 |\n|---|---|---|\n${stats.join('\n')}\n\n`;
  if (unmapped.size) md += `## Catégories non reconnues (rangées en culture-generale)\n\n${[...unmapped].map(([c, n]) => `- ${c} : ${n}`).join('\n')}\n\nAjoutez-les à tools/import/themes-map.json puis relancez l'import.\n\n`;
  if (flagged.length) md += `## À relire\n\n${flagged.map(f => `- \`${f.id}\` ${f.question} — ${f.reasons.join(', ')}`).join('\n')}\n\n`;
  if (rejected.length) md += `## Écartées\n\n${rejected.map(r => `- ${r.question || '(vide)'} — ${r.reasons.join(', ')}`).join('\n')}\n\n`;
  if (unreadable.length) md += `## Fichiers illisibles\n\n${unreadable.map(u => `- ${u}`).join('\n')}\n`;
  const reportPath = path.join(here, `rapport-${source}.md`);
  fs.writeFileSync(reportPath, md);
  console.log(`${kept.length} questions retenues sur ${raws.length} lues · ${rejected.length} écartées · ${dropped.length} doublons · ${flagged.length} à relire`);
  console.log(`Rapport : ${path.relative(ROOT, reportPath)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
