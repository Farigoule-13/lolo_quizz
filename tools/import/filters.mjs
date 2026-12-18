// Filtres de qualité appliqués à l'import des bases existantes (voir docs/STRUCTURE_QUESTIONS.md §6).
// Renvoie { action: 'ok' | 'flag' | 'reject', reasons: [] }.
import { normalize } from '../../js/core/text.js';

const DATED = /\b(actuel|actuelle|actuellement|aujourd hui|en ce moment|dernier|derniere|record|le plus recent|la plus recente|cette annee|recemment)\b/;
const BANNED = ['toutes ces reponses', 'aucune de ces reponses', 'a et b', 'toutes les reponses', 'aucune reponse'];

export function qualityCheck(q, { importYear = new Date().getFullYear() } = {}) {
  const reasons = [];
  let action = 'ok';
  const reject = (r) => { reasons.push(r); action = 'reject'; };
  const flag = (r) => { reasons.push(r); if (action === 'ok') action = 'flag'; };

  if (!q.question || q.question.trim().length < 10) reject('énoncé trop court');
  if (!Array.isArray(q.choix) || q.choix.length !== 4) reject('pas exactement 4 propositions');
  else {
    const n = q.choix.map(normalize);
    if (new Set(n).size !== 4) reject('propositions identiques');
    if (n.some(c => BANNED.includes(c))) reject('proposition du type « toutes ces réponses »');
    if (q.choix.some(c => c.length > 60)) flag('proposition de plus de 60 caractères');
  }
  if (![0, 1, 2, 3].includes(q.solution)) reject('solution introuvable parmi les propositions');
  const text = normalize(q.question + ' ' + (q.choix?.[q.solution] ?? ''));
  if (DATED.test(text)) flag('mot daté (la réponse a pu changer)');
  const years = (q.question + ' ' + (q.choix ?? []).join(' ')).match(/\b(19|20)\d{2}\b/g) ?? [];
  if (years.some(y => Number(y) >= importYear - 3)) flag('année récente');
  if (q.question.length > 220) flag('énoncé de plus de 220 caractères');
  if (!q.explication || q.explication.trim().length < 10) flag('explication absente ou trop courte');
  return { action, reasons };
}

/** Repère les doublons et quasi-doublons (même énoncé normalisé). Garde la première occurrence. */
export function dedupe(questions, existing = []) {
  const seen = new Map(existing.map(q => [normalize(q.question), q.id]));
  const kept = [], dropped = [];
  for (const q of questions) {
    const k = normalize(q.question);
    if (seen.has(k)) dropped.push({ id: q.id, doublonDe: seen.get(k) });
    else { seen.set(k, q.id); kept.push(q); }
  }
  return { kept, dropped };
}
