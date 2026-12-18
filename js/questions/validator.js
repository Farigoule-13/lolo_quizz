// Validation d'un paquet de questions (format quiz-party/questions v1, ou tableau nu du CCH).
// Analyse d'abord, applique ensuite : la banque active n'est jamais modifiée par cette fonction.
import { normalize } from '../core/text.js';
import { THEMES } from '../config.js';

export const FORMAT = 'quiz-party/questions';
export const FORMAT_VERSION = 1;
const ID_RE = /^[a-z0-9-]{3,60}$/;
const TYPES_REPONSE = ['date', 'nombre', 'lieu', 'personne', 'titre', 'mot', 'autre'];
const BANNED_CHOICES = ['toutes ces reponses', 'aucune de ces reponses', 'a et b', 'toutes les reponses'];

/** Analyse un texte JSON. Renvoie { ok, pack, valid[], errors[], warnings[] }. */
export function analyzeText(text, existingIds = new Set()) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const m = /position (\d+)/.exec(e.message);
    let where = '';
    if (m) {
      const pos = Number(m[1]);
      const before = text.slice(0, pos);
      const line = before.split('\n').length;
      const col = pos - before.lastIndexOf('\n');
      where = ` ligne ${line}, colonne ${col}`;
    }
    return { ok: false, pack: null, valid: [], errors: [`Fichier illisible${where} : ${e.message}`], warnings: [] };
  }
  return analyzeData(data, existingIds);
}

export function analyzeData(data, existingIds = new Set()) {
  const errors = [], warnings = [];
  let pack, questions;
  if (Array.isArray(data)) {
    pack = { id: 'prive-anonyme', nom: 'Paquet importé', langue: 'fr', prive: true, licence: null };
    questions = data;
  } else if (data && typeof data === 'object') {
    if (data.format !== FORMAT) return fail(`Format inconnu (« ${data.format ?? 'absent'} »), attendu « ${FORMAT} ».`);
    if (data.formatVersion > FORMAT_VERSION) return fail(`Format ${data.formatVersion} non pris en charge par cette version. Mettez à jour Quiz Party.`);
    pack = { ...(data.paquet ?? {}) };
    if (!pack.id) pack.id = 'paquet-sans-id';
    questions = Array.isArray(data.questions) ? data.questions : null;
    if (!questions) return fail('Le champ « questions » est absent ou n’est pas une liste.');
    if (!pack.prive && !pack.licence) warnings.push('Paquet sans licence : il sera traité comme privé.');
  } else {
    return fail('Le fichier ne contient ni paquet ni liste de questions.');
  }

  const seen = new Set();
  const textsSeen = new Map();
  const valid = [];
  questions.forEach((q, i) => {
    const where = `Question n°${i + 1}${q && q.id ? ` (${q.id})` : ''}`;
    const e = validateQuestion(q);
    if (e.length) { errors.push(`${where} : ${e.join(' ; ')}`); return; }
    if (seen.has(q.id) || existingIds.has(q.id)) { errors.push(`${where} : identifiant « ${q.id} » déjà utilisé`); return; }
    seen.add(q.id);
    const key = normalize(q.type === 'vf' ? q.affirmation : q.question);
    if (textsSeen.has(key)) warnings.push(`${where} : ressemble à « ${textsSeen.get(key)} »`);
    else textsSeen.set(key, q.id);
    if ((q.question ?? q.affirmation ?? '').length > 220) warnings.push(`${where} : énoncé de plus de 220 caractères`);
    valid.push(normalizeQuestion(q, pack));
  });
  const ok = valid.length > 0;
  if (!ok && !errors.length) errors.push('Aucune question valide.');
  return { ok, pack, valid, errors, warnings };

  function fail(msg) { return { ok: false, pack: null, valid: [], errors: [msg], warnings: [] }; }
}

export function validateQuestion(q) {
  const e = [];
  if (!q || typeof q !== 'object') return ['entrée illisible'];
  const type = q.type ?? 'qcm';
  if (!['qcm', 'vf'].includes(type)) e.push(`type « ${type} » inconnu`);
  if (typeof q.id !== 'string' || !ID_RE.test(q.id)) e.push('identifiant manquant ou invalide (minuscules, chiffres, tirets)');
  if (typeof q.theme !== 'string' || !q.theme.trim()) e.push('thème manquant');
  if (![1, 2, 3].includes(q.niveau)) e.push(`niveau « ${q.niveau} » invalide, attendu 1, 2 ou 3`);
  if (typeof q.explication !== 'string' || q.explication.trim().length < 3) e.push('explication manquante');
  if (q.typeReponse !== undefined && !TYPES_REPONSE.includes(q.typeReponse)) e.push(`typeReponse « ${q.typeReponse} » inconnu`);
  if (type === 'qcm') {
    if (typeof q.question !== 'string' || q.question.trim().length < 5) e.push('énoncé manquant');
    if (!Array.isArray(q.choix) || q.choix.length !== 4) e.push('il faut exactement 4 choix');
    else {
      if (q.choix.some(c => typeof c !== 'string' || !c.trim())) e.push('un choix est vide');
      const norm = q.choix.map(normalize);
      if (new Set(norm).size !== 4) e.push('deux choix sont identiques');
      if (norm.some(n => BANNED_CHOICES.includes(n))) e.push('choix du type « toutes ces réponses » interdit (les choix sont mélangés)');
    }
    if (![0, 1, 2, 3].includes(q.solution)) e.push(`solution « ${q.solution} » invalide, attendu 0 à 3`);
  } else if (type === 'vf') {
    if (typeof q.affirmation !== 'string' || q.affirmation.trim().length < 5) e.push('affirmation manquante');
    if (typeof q.solution !== 'boolean') e.push('solution attendue : true ou false');
  }
  return e;
}

export function normalizeQuestion(q, pack) {
  const known = THEMES.some(t => t.id === q.theme);
  return {
    ...q,
    type: q.type ?? 'qcm',
    theme: q.theme,
    themeConnu: known,
    typeReponse: q.typeReponse ?? 'autre',
    paquet: pack.id,
  };
}
