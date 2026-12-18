// Banque active : index des questions par identifiant, thème et niveau.
import { THEMES, QUIZ_GENERAL } from '../config.js';

export function buildBank(packs) {
  const byId = new Map();
  const packsInfo = [];
  const labels = {}; // thèmes perso : libellés déclarés par les paquets privés (paquet.themes)
  for (const p of packs) {
    packsInfo.push({ ...p.pack, count: p.questions.length });
    for (const [id, t] of Object.entries(p.pack.themes ?? {})) labels[id] ??= t;
    for (const q of p.questions) if (!byId.has(q.id)) byId.set(q.id, q);
  }
  const qcm = [...byId.values()].filter(q => q.type === 'qcm');
  const themeIds = new Set(qcm.map(q => q.theme));
  const themes = [
    ...THEMES.filter(t => themeIds.has(t.id)),
    ...[...themeIds].filter(id => !THEMES.some(t => t.id === id)).map(id => ({ id, label: labels[id]?.label ?? id.replace(/^perso-/, '').replace(/-/g, ' '), icon: labels[id]?.icon ?? '⭐', prive: true })),
  ];
  const vf = [...byId.values()].filter(q => q.type === 'vf');
  return { byId, qcm, vf, themes, packs: packsInfo, size: qcm.length };
}

export function themeInfo(bank, id) {
  if (id === QUIZ_GENERAL.id) return QUIZ_GENERAL;
  return bank.themes.find(t => t.id === id) ?? { id, label: id, icon: '⭐' };
}

/** Questions disponibles (non exclues) pour un thème et un niveau (null = tous niveaux). */
export function pool(bank, theme, level, excluded) {
  return bank.qcm.filter(q =>
    (theme === QUIZ_GENERAL.id || q.theme === theme) &&
    (level == null || q.niveau === level) &&
    !excluded.has(q.id));
}

export function countByLevel(bank, theme, excluded) {
  const c = { 1: 0, 2: 0, 3: 0 };
  for (const q of pool(bank, theme, null, excluded)) c[q.niveau]++;
  return c;
}
