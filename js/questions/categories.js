// Catégories (v1.0.0-rc.2, base v1.2.0) : chaque question de la banque a une catégorie principale, déduite de son
// couple (thème, sous-thème) par data/questions/categories.json (fichier produit par la base, tools/categories.py),
// et parfois une ou deux catégories secondaires (champ « secondaires », révision 2 du fichier).
// Une catégorie désactivée est notée « cat:<id> » dans themesOff, à côté des thèmes entiers ; une collection choisie
// (soirée à thème) est notée « col:<id> ». Le même réglage passe donc dans GAME_CREATED, les sauvegardes et les
// rejouages, sans changer le moteur.
//
// Règle de tirage : une question est jouable si au moins une de ses catégories est active. Si une collection est
// choisie, elle doit en plus appartenir à la collection. Un fichier de la v1.1.0 (révision 1) reste lu : chaque
// question n'a alors que sa catégorie principale, et aucune collection n'est proposée.

export const CAT_PREFIX = 'cat:';
export const COL_PREFIX = 'col:';
export const catKey = (id) => CAT_PREFIX + id;
export const colKey = (id) => COL_PREFIX + id;
export const isCatKey = (k) => typeof k === 'string' && k.startsWith(CAT_PREFIX);
export const isColKey = (k) => typeof k === 'string' && k.startsWith(COL_PREFIX);

/** Fichier categories.json → { categories, presets, collections, index, byId, secondary, colById } ; null si invalide. */
export function parseCategories(data) {
  if (!data || data.format !== 'quiz-party/categories' || !Array.isArray(data.categories)) return null;
  const categories = data.categories.filter(c => c && typeof c.id === 'string' && typeof c.theme === 'string')
    .map(c => ({ id: c.id, label: String(c.label ?? c.id), icon: String(c.icon ?? '•'), theme: c.theme, palmares: !!c.palmares, sousThemes: Array.isArray(c.sousThemes) ? c.sousThemes.map(String) : [] }));
  const index = new Map(), byId = new Map();
  for (const c of categories) { byId.set(c.id, c); for (const s of c.sousThemes) index.set(`${c.theme}::${s}`, c.id); }
  const presets = (Array.isArray(data.presets) ? data.presets : []).filter(p => p && typeof p.id === 'string')
    .map(p => ({ id: p.id, label: String(p.label ?? p.id), icon: String(p.icon ?? ''), description: String(p.description ?? ''), off: (p.off ?? []).filter(id => byId.has(id)) }));
  const secondary = new Map();
  if (data.secondaires && typeof data.secondaires === 'object') {
    for (const [qid, list] of Object.entries(data.secondaires)) {
      if (Array.isArray(list)) secondary.set(qid, list.filter(id => byId.has(id)));
    }
  }
  const collections = (Array.isArray(data.collections) ? data.collections : [])
    .filter(c => c && typeof c.id === 'string' && Array.isArray(c.questions))
    .map(c => ({ id: c.id, label: String(c.label ?? c.id), icon: String(c.icon ?? '•'), description: String(c.description ?? ''), questions: new Set(c.questions.map(String)) }));
  const colById = new Map(collections.map(c => [c.id, c]));
  return { categories, presets, collections, index, byId, secondary, colById };
}

/** Catégorie principale d'une question, ou null (paquets privés, sous-thème non classé). */
export function categoryOf(cats, q) {
  return cats?.index.get(`${q.theme}::${q.sousTheme || ''}`) ?? null;
}

/** Toutes les catégories d'une question, la principale en premier ; [] si elle n'est pas classée. */
export function categoriesOf(cats, q) {
  const main = categoryOf(cats, q);
  if (!main) return [];
  const extra = cats.secondary?.get(q.id);
  return extra?.length ? [main, ...extra.filter(id => id !== main)] : [main];
}

/** Collection choisie dans themesOff (« col:<id> »), si elle existe dans le fichier ; sinon null. */
export function activeCollection(cats, themesOff = []) {
  const k = themesOff.find(isColKey);
  return k ? cats?.colById?.get(k.slice(COL_PREFIX.length)) ?? null : null;
}

/** Prédicat « question exclue » d'après themesOff (thèmes entiers, catégories, collection). */
export function offFilter(cats, themesOff = []) {
  const themes = new Set(), catsOff = new Set();
  for (const k of themesOff) {
    if (isCatKey(k)) catsOff.add(k.slice(CAT_PREFIX.length));
    else if (!isColKey(k)) themes.add(k);
  }
  const col = activeCollection(cats, themesOff);
  return (q) => {
    if (themes.has(q.theme)) return true;
    if (col && !col.questions.has(q.id)) return true;
    if (!catsOff.size || !cats) return false;
    const list = categoriesOf(cats, q);
    return list.length > 0 && list.every(id => catsOff.has(id)); // exclue seulement si toutes ses catégories sont désactivées
  };
}

/** Nombre de questions (QCM, V/F) par catégorie, secondaires comprises, pour l'écran de choix. */
export function countByCategory(cats, bank, isOff = null) {
  const c = new Map();
  for (const q of bank.byId.values()) {
    if (isOff && isOff(q)) continue;
    for (const id of categoriesOf(cats, q)) {
      const e = c.get(id) ?? { qcm: 0, vf: 0 };
      e[q.type === 'vf' ? 'vf' : 'qcm']++;
      c.set(id, e);
    }
  }
  return c;
}

/** Préréglage actif (même ensemble de catégories désactivées, aucun thème entier exclu), ou null. */
export function activePreset(cats, themesOff = []) {
  if (!cats) return null;
  const keys = themesOff.filter(k => !isColKey(k));
  if (keys.some(k => !isCatKey(k))) return null;
  const off = new Set(keys.map(k => k.slice(CAT_PREFIX.length)));
  return cats.presets.find(p => p.off.length === off.size && p.off.every(id => off.has(id))) ?? null;
}

const colsOf = (themesOff = []) => themesOff.filter(isColKey);

/** Bascule d'une catégorie ; renvoie le nouveau themesOff (les thèmes entiers exclus sont dépliés en catégories). */
export function toggleCategory(cats, themesOff, id) {
  const cur = expandThemes(cats, themesOff);
  const k = catKey(id);
  return cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k];
}

/** Toutes les catégories d'un thème, activées ou désactivées d'un coup. */
export function setTheme(cats, themesOff, theme, on) {
  const ids = cats.categories.filter(c => c.theme === theme).map(c => catKey(c.id));
  const cur = expandThemes(cats, themesOff).filter(k => !ids.includes(k));
  return on ? cur : [...cur, ...ids];
}

/** Choisit une collection (ou aucune avec null) en gardant les catégories. */
export function setCollection(themesOff = [], id = null) {
  const rest = themesOff.filter(k => !isColKey(k));
  return id ? [...rest, colKey(id)] : rest;
}

/** Thèmes entiers exclus → leurs catégories (pour garder une seule notation dans l'écran de choix). */
export function expandThemes(cats, themesOff = []) {
  const out = new Set();
  for (const k of themesOff) {
    if (isCatKey(k) || isColKey(k)) out.add(k);
    else {
      const ids = cats.categories.filter(c => c.theme === k);
      if (ids.length) ids.forEach(c => out.add(catKey(c.id))); else out.add(k);
    }
  }
  return [...out];
}

/** Clés d'un préréglage ; la collection éventuellement choisie est conservée. */
export const presetOff = (preset, themesOff = []) => [...preset.off.map(catKey), ...colsOf(themesOff)];
