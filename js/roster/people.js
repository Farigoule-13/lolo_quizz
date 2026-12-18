// Liste des personnes de la soirée : noms par défaut, doublons, avatars.
import { LIMITS, AVATAR_ICONS, PLAYER_COLORS } from '../config.js';
import { normalize, cleanName } from '../core/text.js';

let counter = 0;
export function newId(prefix) {
  counter = (counter + 1) % 1e6;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function defaultName(i) { return `Joueur ${i + 1}`; }

/** Ajuste la liste à n personnes en conservant les existantes. */
export function resizePeople(people, n) {
  const out = people.slice(0, n);
  for (let i = out.length; i < n; i++) {
    out.push({ id: newId('p'), name: defaultName(i), avatar: { icon: AVATAR_ICONS[i % AVATAR_ICONS.length], color: PLAYER_COLORS[i % PLAYER_COLORS.length] } });
  }
  return out;
}

export function displayName(person, index) {
  const n = cleanName(person?.name, LIMITS.nameMax);
  return n || defaultName(index);
}

/** Renvoie les groupes d'indices dont les noms sont identiques (casse et espaces ignorés). */
export function findDuplicates(names) {
  const map = new Map();
  names.forEach((n, i) => {
    const k = normalize(n);
    if (!k) return;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  });
  return [...map.values()].filter(g => g.length > 1);
}

export function initials(name) {
  const parts = cleanName(name).split(' ').filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}
