// Import et export CSV des questions (v0.7.0).
// Format commun avec la base `quiz-party-database` (questions.csv) : séparateur « ; », encodage UTF-8 avec BOM,
//   type;id;theme;sous_theme;niveau;question_ou_affirmation;bonne_reponse;leurre_1;leurre_2;leurre_3;explication;variantes
// + deux colonnes facultatives propres au jeu : type_reponse;oral_ok.
// Vrai/Faux : bonne_reponse = VRAI ou FAUX, leurres vides. Variantes séparées par « | ».
// La lecture est tolérante (séparateur « , » ou tabulation, guillemets, en-têtes avec ou sans accents,
// thème donné par son libellé, niveau en mots) ; chaque ligne refusée est signalée avec son numéro.
import { normalize } from '../core/text.js';
import { THEMES } from '../config.js';
import { validateQuestion, FORMAT, FORMAT_VERSION } from './validator.js';

export const CSV_COLUMNS = ['type', 'id', 'theme', 'sous_theme', 'niveau', 'question_ou_affirmation', 'bonne_reponse', 'leurre_1', 'leurre_2', 'leurre_3', 'explication', 'variantes', 'type_reponse', 'oral_ok'];

// En-têtes acceptés (après normalisation : minuscules, sans accents, espaces et tirets → « _ »).
const ALIASES = {
  type: ['type'],
  id: ['id', 'identifiant'],
  theme: ['theme', 'categorie'],
  sous_theme: ['sous_theme', 'soustheme', 'sous_categorie'],
  niveau: ['niveau', 'difficulte', 'level'],
  question_ou_affirmation: ['question_ou_affirmation', 'question', 'enonce', 'affirmation'],
  bonne_reponse: ['bonne_reponse', 'reponse', 'solution', 'reponse_correcte'],
  leurre_1: ['leurre_1', 'leurre1', 'mauvaise_reponse_1', 'choix_2'],
  leurre_2: ['leurre_2', 'leurre2', 'mauvaise_reponse_2', 'choix_3'],
  leurre_3: ['leurre_3', 'leurre3', 'mauvaise_reponse_3', 'choix_4'],
  explication: ['explication', 'anecdote', 'commentaire'],
  variantes: ['variantes', 'variantes_orales'],
  type_reponse: ['type_reponse', 'typereponse'],
  oral_ok: ['oral_ok', 'oralok', 'reponse_libre'],
};
const headerKey = (s) => normalize(s).replace(/ /g, '_');

/** Découpe un texte CSV en lignes de cellules (RFC 4180 : guillemets doublés, retours à la ligne entre guillemets). */
export function parseCsv(text, sep = null) {
  text = String(text ?? '').replace(/^﻿/, '');
  if (!sep) {
    const first = text.split(/\r?\n/, 1)[0] ?? '';
    const count = (c) => first.split(c).length - 1;
    sep = [';', ',', '\t'].sort((a, b) => count(b) - count(a))[0];
  }
  const rows = [];
  let row = [], cell = '', quoted = false, line = 1, rowLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else { if (c === '\n') line++; cell += c; }
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push({ line: rowLine, cells: row }); row = []; cell = ''; line++; rowLine = line;
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push({ line: rowLine, cells: row }); }
  return { sep, rows: rows.filter(r => r.cells.some(c => c.trim() !== '')) };
}

const slug = (s) => normalize(s).replace(/ /g, '-').slice(0, 40).replace(/-+$/, '');
const LEVEL_WORDS = { 1: ['1', 'facile', 'debutant', 'easy'], 2: ['2', 'moyen', 'intermediaire', 'confirme', 'medium'], 3: ['3', 'difficile', 'expert', 'hard'] };
function parseLevel(v) {
  const n = normalize(v);
  for (const [l, words] of Object.entries(LEVEL_WORDS)) if (words.includes(n)) return Number(l);
  return null;
}
const TRUE_WORDS = ['vrai', 'v', 'true', 'oui', '1', 'x'];
const FALSE_WORDS = ['faux', 'f', 'false', 'non', '0'];
function parseBool(v) {
  const n = normalize(v);
  if (TRUE_WORDS.includes(n)) return true;
  if (FALSE_WORDS.includes(n)) return false;
  return null;
}

/** Thème : identifiant ou libellé connu, sinon thème perso « perso-… » avec son libellé. */
export function resolveTheme(value, knownCustom = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const n = normalize(raw);
  const std = THEMES.find(t => t.id === raw || normalize(t.label) === n || normalize(t.id) === n);
  if (std) return { id: std.id };
  const existing = Object.entries(knownCustom).find(([id, t]) => id === raw || normalize(t.label) === n);
  if (existing) return { id: existing[0], label: existing[1].label, custom: true };
  const id = raw.startsWith('perso-') && /^[a-z0-9-]+$/.test(raw) ? raw : `perso-${slug(raw) || 'theme'}`;
  return { id, label: raw.startsWith('perso-') ? raw.slice(6).replace(/-/g, ' ') : raw, custom: true };
}

/**
 * Convertit un CSV en paquet au format quiz-party/questions.
 * Renvoie { data, errors: ['Ligne n : …'], warnings, themes } ; `data` ne contient que les lignes valides.
 */
export function csvToPack(text, { packId, packName, knownThemes = {} } = {}) {
  const errors = [], warnings = [];
  const { rows } = parseCsv(text);
  if (!rows.length) return { data: null, errors: ['Fichier vide.'], warnings, themes: {} };
  const header = rows[0].cells.map(headerKey);
  const col = {};
  for (const [key, names] of Object.entries(ALIASES)) {
    const i = header.findIndex(h => names.includes(h));
    if (i >= 0) col[key] = i;
  }
  const missing = ['theme', 'question_ou_affirmation', 'bonne_reponse'].filter(k => col[k] == null);
  if (missing.length) return { data: null, errors: [`Colonnes manquantes : ${missing.join(', ')}. Première ligne attendue : ${CSV_COLUMNS.slice(0, 12).join(';')}`], warnings, themes: {} };
  if (col.niveau == null) warnings.push('Colonne « niveau » absente : niveau 2 (Moyen) pour toutes les questions.');

  const themes = { ...knownThemes };
  const questions = [];
  const ids = new Set();
  const base = `${slug(packId ?? 'perso') || 'perso'}`.slice(0, 40);
  rows.slice(1).forEach((r, k) => {
    const get = (key) => (col[key] != null ? (r.cells[col[key]] ?? '').trim() : '');
    const where = `Ligne ${r.line}`;
    const answer = get('bonne_reponse');
    const leurres = [get('leurre_1'), get('leurre_2'), get('leurre_3')];
    let type = normalize(get('type'));
    if (!type) type = parseBool(answer) != null && leurres.every(l => !l) ? 'vf' : 'qcm';
    if (!['qcm', 'vf'].includes(type)) { errors.push(`${where} : type « ${get('type')} » inconnu (qcm ou vf)`); return; }
    const theme = resolveTheme(get('theme'), themes);
    if (!theme) { errors.push(`${where} : thème manquant`); return; }
    if (theme.custom && !themes[theme.id]) themes[theme.id] = { label: theme.label, icon: '⭐' };
    let niveau = col.niveau == null ? 2 : parseLevel(get('niveau'));
    if (niveau == null) { errors.push(`${where} : niveau « ${get('niveau')} » invalide (1, 2, 3 ou facile, moyen, difficile)`); return; }
    let id = get('id');
    if (!id) { let n = k + 1; do id = `${base}-${n++}`; while (ids.has(id)); }
    const q = { id, type, theme: theme.id, niveau, explication: get('explication') };
    if (get('sous_theme')) q.sousTheme = get('sous_theme');
    if (type === 'qcm') {
      q.question = get('question_ou_affirmation');
      q.choix = [answer, ...leurres];
      q.solution = 0;
      const variantes = get('variantes').split('|').map(s => s.trim()).filter(Boolean);
      if (variantes.length) q.variantes = variantes;
      const oral = get('oral_ok');
      if (oral) { const b = parseBool(oral); if (b == null) warnings.push(`${where} : oral_ok « ${oral} » ignoré`); else q.oralOk = b; }
    } else {
      q.affirmation = get('question_ou_affirmation');
      q.solution = parseBool(answer);
      if (q.solution == null) { errors.push(`${where} : réponse « ${answer} » invalide pour un Vrai/Faux (VRAI ou FAUX)`); return; }
    }
    const tr = get('type_reponse');
    if (tr) q.typeReponse = tr;
    const e = validateQuestion(q);
    if (e.length) { errors.push(`${where} : ${e.join(' ; ')}`); return; }
    if (ids.has(q.id)) { errors.push(`${where} : identifiant « ${q.id} » en double dans le fichier`); return; }
    ids.add(q.id);
    questions.push(q);
  });
  const paquet = { id: packId ?? 'prive-csv', nom: packName ?? packId ?? 'Paquet CSV', langue: 'fr', prive: true, licence: null, themes: pickThemes(themes, questions) };
  return { data: { format: FORMAT, formatVersion: FORMAT_VERSION, paquet, questions }, errors, warnings, themes };
}
function pickThemes(themes, questions) {
  const used = new Set(questions.map(q => q.theme));
  return Object.fromEntries(Object.entries(themes).filter(([id]) => used.has(id)));
}

const esc = (v, sep) => {
  const s = String(v ?? '');
  return /["\r\n]/.test(s) || s.includes(sep) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Exporte des questions au format CSV commun (BOM, « ; », fins de ligne CRLF pour Excel).
 * Les thèmes perso (`themes`) sont écrits par leur libellé, que l'import sait relire : rien ne se perd à l'aller-retour. */
export function questionsToCsv(questions, { themes = {} } = {}) {
  const sep = ';';
  const lines = [CSV_COLUMNS.join(sep)];
  for (const q of questions) {
    const vf = q.type === 'vf';
    const right = vf ? (q.solution ? 'VRAI' : 'FAUX') : q.choix[q.solution];
    const wrong = vf ? ['', '', ''] : q.choix.filter((_, i) => i !== q.solution);
    const cells = [q.type ?? 'qcm', q.id, themes[q.theme]?.label ?? q.theme, q.sousTheme ?? '', q.niveau, vf ? q.affirmation : q.question, right, ...wrong,
      q.explication ?? '', (q.variantes ?? []).join('|'), q.typeReponse && q.typeReponse !== 'autre' ? q.typeReponse : '',
      q.oralOk === false ? 'non' : q.oralOk === true ? 'oui' : ''];
    lines.push(cells.map(c => esc(c, sep)).join(sep));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}

/** Identifiant de paquet tiré d'un nom de fichier (« quiz-party-prive-famille.csv » → « prive-famille »). */
export function packIdFromFileName(name) {
  const base = String(name ?? '').replace(/\.[a-z0-9]+$/i, '').replace(/^quiz-party-/, '');
  const s = slug(base);
  return s ? (s.startsWith('prive-') ? s : `prive-${s}`) : 'prive-csv';
}
