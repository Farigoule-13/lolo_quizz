// Réglages par mode (v0.8.0) : longueur, durée des séries, barème et thèmes autorisés.
// Les valeurs par défaut sont celles des règles ; un réglage choisi est enregistré dans l'événement GAME_CREATED,
// si bien qu'une partie se relit toujours à l'identique, et qu'une ancienne sauvegarde garde les valeurs d'origine.

/** Pour chaque mode : choix proposés dans « Personnaliser ». `def` = valeur par défaut (index pour les barèmes). */
export const MODE_OPTIONS = {
  apero: {
    length: { label: 'Nombre de questions', values: [12, 20, 30, 40], def: 30, unit: (v) => `${v}` },
  },
  risque: {
    length: { label: 'Nombre de questions', values: [12, 20, 30, 40], def: 30, unit: (v) => `${v}` },
    scale: { label: 'Barème : deux choix · quatre choix · sans indice', values: [[1, 2, 4], [1, 3, 5], [1, 2, 3]], def: 0 },
  },
  grandpari: {
    length: { label: 'Questions par manche', values: [4, 7, 10], def: 10, unit: (v) => `${v}` },
    scale: { label: 'Points des manches 1 · 2 · 3', values: [[1, 2, 3], [1, 1, 1], [1, 2, 4]], def: 0 },
  },
  relais: {
    length: { label: 'Manches', values: [1, 2, 3], def: 3, unit: (v) => `${v}` },
    series: { label: 'Durée d’une série', values: [30, 45, 60], def: 45, unit: (v) => `${v} s` },
  },
  duel: {
    length: { label: 'Questions par manche', values: [3, 4, 6], def: 6, unit: (v) => `${v}` },
    scale: { label: 'Barème : Duo · Carré · Cash', values: [[1, 3, 5], [1, 2, 4]], def: 0 },
  },
  fauteuil: {
    length: { label: 'Questions par manche de finale', values: [3, 4, 6], def: 6, unit: (v) => `${v}` },
    scale: { label: 'Barème : Duo · Carré · Cash', values: [[1, 3, 5], [1, 2, 4]], def: 0 },
  },
};
/** Modes dont les thèmes peuvent être restreints (Tous en scène est géré par le service connecté). */
export const THEME_FILTER_MODES = ['apero', 'risque', 'grandpari', 'relais', 'duel', 'fauteuil'];

/**
 * Réglages effectifs d'un mode à partir des choix bruts (`raw`) et de l'ancien interrupteur « express ».
 * Renvoie { length, series, scale, scaleIndex, themesOff, express } ; les champs sans objet valent null.
 */
export function optionsFor(mode, raw = {}, express = false) {
  const spec = MODE_OPTIONS[mode] ?? {};
  const pick = (o, v) => (o ? (o.values.includes(v) ? v : o.def) : null);
  const length = spec.length ? (raw.length != null ? pick(spec.length, raw.length) : express ? spec.length.values[0] : spec.length.def) : null;
  const series = pick(spec.series, raw.series);
  const scaleIndex = spec.scale ? (Number.isInteger(raw.scale) && spec.scale.values[raw.scale] ? raw.scale : spec.scale.def) : null;
  const scale = spec.scale ? spec.scale.values[scaleIndex] : null;
  const themesOff = THEME_FILTER_MODES.includes(mode) && Array.isArray(raw.themesOff) ? [...new Set(raw.themesOff)] : [];
  return { length, series, scale, scaleIndex, themesOff, express: spec.length ? length === spec.length.values[0] : !!express };
}

/** Libellé court d'un barème : « 1 · 2 · 4 ». */
export const scaleLabel = (v) => v.join(' · ');
