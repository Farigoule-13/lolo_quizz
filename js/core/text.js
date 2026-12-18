// Normalisation de texte : doublons de noms, choix identiques, quasi-doublons de questions.
export function normalize(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function cleanName(s, max = 20) {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}
