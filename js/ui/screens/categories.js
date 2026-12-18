// Choix des catégories (v1.0.0-rc.2) : préréglages en un geste, soirée à thème (collection), puis bascule fine par
// thème (rubriques repliables) et par catégorie. Une question peut appartenir à plusieurs catégories : elle reste
// jouable tant qu'une de ses catégories est active.
// Le réglage est commun à tous les modes (themesOff) ; il est mémorisé sur l'appareil et enregistré dans chaque partie.
import { h, btn, toast } from '../dom.js';
import { app, go, saveSettings } from '../../app.js';
import { THEMES } from '../../config.js';
import { offFilter, countByCategory, activePreset, toggleCategory, setTheme, expandThemes, presetOff, catKey, isColKey, activeCollection, setCollection } from '../../questions/categories.js';
import { topbar } from './setup.js';

const MIN_QCM = 120; // en dessous, une partie de 30 questions en Mélangé risque de manquer de stock
const openThemes = new Set(); // rubriques de thème dépliées (gardées d'un affichage à l'autre)

export function currentOff() { return app.draft?.themesOff ?? app.settings.themesOff ?? []; }

export async function setOff(list) {
  const off = [...new Set(list)];
  if (app.draft) app.draft.themesOff = off;
  await saveSettings({ themesOff: off });
  app.render();
}

/** Résumé court : « 🎄 Noël · Soirée grand public · 89/103 catégories ». */
export function categorySummary(off = currentOff()) {
  const cats = app.categories;
  if (!cats) return off.length ? `${off.length} thème(s) exclu(s)` : 'Tous les thèmes';
  const expanded = expandThemes(cats, off);
  const on = cats.categories.filter(c => !expanded.includes(catKey(c.id))).length;
  const p = activePreset(cats, expanded);
  const col = activeCollection(cats, expanded);
  return `${col ? `${col.icon} ${col.label} · ` : ''}${p ? `${p.icon} ${p.label} · ` : ''}${on}/${cats.categories.length} catégories`;
}

export function categoriesScreen() {
  const cats = app.categories;
  const back = () => go(app.params.back ?? 'home', app.params.backParams ?? {});
  if (!cats) {
    return h('main', { class: 'screen' }, topbar('🎯 Catégories', back),
      h('p', {}, 'Cette banque de questions ne fournit pas de catégories fines (fichier categories.json absent).'),
      h('p', { class: 'muted small' }, 'Les thèmes entiers restent réglables dans « Personnaliser », avant une partie.'));
  }
  const off = expandThemes(cats, currentOff());
  const offSet = new Set(off);
  const isOff = offFilter(cats, off);
  const col = activeCollection(cats, off);
  const colKeys = off.filter(isColKey);
  // Stock affiché : questions de la collection choisie (ou de toute la banque), principales et secondaires.
  const counts = countByCategory(cats, app.bank, col ? (q) => !col.questions.has(q.id) : null);
  const available = app.bank.qcm.filter(q => !isOff(q)).length;
  const onCats = cats.categories.filter(c => !offSet.has(catKey(c.id)));
  const preset = activePreset(cats, off);
  const multi = cats.secondary?.size ?? 0;

  const change = async (next) => {
    const nextOn = cats.categories.filter(c => !next.includes(catKey(c.id)));
    if (!nextOn.length) { toast('Gardez au moins une catégorie.'); return; }
    await setOff(next);
  };

  return h('main', { class: 'screen cat-screen' },
    topbar('🎯 Catégories', back),
    h('p', { class: 'cat-summary', 'aria-live': 'polite' },
      h('strong', {}, `${onCats.length}/${cats.categories.length} catégories`), ` · ${available} questions à choix disponibles`,
      col ? h('span', { class: 'tag', style: { marginLeft: '8px' } }, `${col.icon} ${col.label}`) : null,
      preset ? h('span', { class: 'tag', style: { marginLeft: '8px' } }, `${preset.icon} ${preset.label}`) : null),
    available < MIN_QCM ? h('div', { class: 'banner danger small', role: 'alert' },
      h('p', {}, `Attention : ${available} questions seulement. Une partie longue risque de manquer de questions ; ajoutez des catégories ou jouez en express.`)) : null,

    h('section', { class: 'card stack' },
      h('h3', {}, 'En un geste'),
      h('div', { class: 'cat-presets', role: 'group', 'aria-label': 'Préréglages' },
        cats.presets.map(p => btn(h('span', {}, h('span', { class: 'cat-preset-title' }, `${p.icon} ${p.label}`), h('span', { class: 'small muted cat-preset-desc' }, p.description)),
          () => change(presetOff(p, off)), { cls: 'btn cat-preset', repeat: true, 'aria-pressed': String(preset?.id === p.id) }))),
      h('div', { class: 'row' },
        btn('⇄ Inverser la sélection', () => change([...cats.categories.filter(c => !offSet.has(catKey(c.id))).map(c => catKey(c.id)), ...colKeys]), { cls: 'btn btn-small btn-ghost', repeat: true }),
        btn('✓ Tout réactiver', () => change([...colKeys]), { cls: 'btn btn-small btn-ghost', repeat: true, disabled: off.length === colKeys.length }))),

    cats.collections.length ? h('section', { class: 'card stack' },
      h('h3', {}, '🎉 Soirée à thème'),
      h('p', { class: 'small muted' }, 'Choisissez une collection : seules ses questions sont tirées, parmi les catégories actives.'),
      h('div', { class: 'cat-chips', role: 'group', 'aria-label': 'Collections' },
        btn(h('span', {}, h('span', { 'aria-hidden': 'true' }, col ? '' : '✓ '), 'Aucune'), () => change(setCollection(off, null)),
          { cls: 'btn btn-small cat-chip' + (col ? ' btn-ghost' : ''), repeat: true, 'aria-pressed': String(!col) }),
        cats.collections.map(c => {
          const on = col?.id === c.id;
          return btn(h('span', {}, h('span', { 'aria-hidden': 'true' }, on ? '✓ ' : ''), `${c.icon} ${c.label}`, h('span', { class: 'cat-count' }, ` ${c.questions.size}`)),
            () => change(setCollection(off, on ? null : c.id)),
            { cls: 'btn btn-small cat-chip' + (on ? '' : ' btn-ghost'), repeat: true, 'aria-pressed': String(on), title: c.description,
              'aria-label': `${c.label}, ${c.questions.size} questions : ${on ? 'choisie' : 'non choisie'}` });
        }))) : null,

    THEMES.filter(t => cats.categories.some(c => c.theme === t.id)).map(t => {
      const list = cats.categories.filter(c => c.theme === t.id);
      const nOn = list.filter(c => !offSet.has(catKey(c.id))).length;
      return h('section', { class: 'card stack cat-theme' },
        h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
          h('h3', { class: 'grow' }, `${t.icon} ${t.label}`, h('span', { class: 'small muted' }, ` · ${nOn}/${list.length}`)),
          btn(nOn === list.length ? 'Aucune' : 'Toutes', () => change(setTheme(cats, off, t.id, nOn !== list.length)),
            { cls: 'btn btn-small btn-ghost', repeat: true, 'aria-label': nOn === list.length ? `Aucune catégorie en ${t.label} (tout désactiver)` : `Toutes les catégories en ${t.label} (tout activer)` })),
        h('details', { class: 'cat-details', open: openThemes.has(t.id), ontoggle: (e) => { if (e.target.open) openThemes.add(t.id); else openThemes.delete(t.id); } },
        h('summary', { class: 'cat-summary-toggle' }, openThemes.has(t.id) ? 'Masquer les catégories' : `Voir les ${list.length} catégories`),
        h('div', { class: 'cat-chips', role: 'group', 'aria-label': t.label }, list.map(c => {
          const on = !offSet.has(catKey(c.id));
          const n = counts.get(c.id) ?? { qcm: 0, vf: 0 };
          return btn(h('span', {}, h('span', { 'aria-hidden': 'true' }, on ? '✓ ' : '✗ '), `${c.icon} ${c.label}`,
            h('span', { class: 'cat-count' }, ` ${n.qcm + n.vf}`), c.palmares ? h('span', { class: 'cat-flag', title: 'Palmarès ou liste générée' }, ' 🏆') : null),
          () => change(toggleCategory(cats, off, c.id)),
          { cls: 'btn btn-small cat-chip' + (on ? '' : ' btn-ghost off'), repeat: true, 'aria-pressed': String(on), 'aria-label': `${c.label}, ${n.qcm + n.vf} questions : ${on ? 'activée' : 'désactivée'}` });
        }))));
    }),
    h('p', { class: 'small muted' }, '🏆 = palmarès ou liste tirée d’une source (prix, Nobel, UNESCO, musée). '
      + (multi ? `Certaines questions appartiennent à plusieurs catégories (${multi} dans cette banque) : elles restent tirées tant qu’une de leurs catégories est active. ` : '')
      + 'Les réglages valent pour tous les modes : vote, Quiz général, thèmes du Duel et Sprint. Ils sont mémorisés sur cet appareil.'),
    btn('✓ Terminé', back, { cls: 'btn btn-primary btn-block', repeat: true }));
}
