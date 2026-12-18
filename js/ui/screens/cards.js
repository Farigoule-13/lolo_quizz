// Cartes à imprimer pour Le Grand Pari (v0.8.0) : une planche A4 de 8 cartes par joueur ou équipe
// (réponses 1 à 4, VRAI, FAUX, PASSE, carte du nom), et en option une planche jokers et mises.
// Encre économe (fond blanc), la couleur de l'équipe est toujours doublée de son emblème et de son nom.
import { h, btn } from '../dom.js';
import { app, go, buildUnits } from '../../app.js';
import { topbar } from './setup.js';

const BASIC = [
  { big: '1', sub: '☝ Réponse 1' }, { big: '2', sub: '✌ Réponse 2' }, { big: '3', sub: 'Réponse 3' }, { big: '4', sub: 'Réponse 4' },
  { big: 'VRAI', sub: '👍 Sprint Vrai/Faux', word: true }, { big: 'FAUX', sub: '👎 Sprint Vrai/Faux', word: true },
  { big: 'PASSE', sub: '✊ Je ne réponds pas', word: true },
];
const EXTRA = [
  { big: 'ÉCHO', sub: 'Faux, mais l’unité désignée a juste : +1', word: true },
  { big: 'DOUBLE', sub: 'Juste : points de base doublés', word: true },
  { big: 'BOUCLIER', sub: 'Manche 3 : mise perdue non débitée', word: true },
  { big: 'VOL', sub: 'Juste et la cible se trompe : 1 point volé', word: true },
  { big: 'MISE 0', sub: 'Manche 3', word: true }, { big: 'MISE 1', sub: 'Manche 3', word: true },
  { big: 'MISE 2', sub: 'Manche 3', word: true }, { big: 'MISE 3', sub: 'Mise royale (palier 5 du Sprint)', word: true },
];

function unitsToPrint() {
  if (app.params.from === 'game' && app.game?.state?.meta) return app.game.state.meta.units;
  return app.draft ? buildUnits(app.draft) : [];
}

function card(u, c) {
  return h('div', { class: 'pcard', style: `--team: ${u.color}` },
    h('div', { class: 'pcard-band' }, h('span', { class: 'pcard-emblem', 'aria-hidden': 'true' }, u.emblem), h('span', { class: 'pcard-name' }, u.name)),
    h('div', { class: 'pcard-big' + (c.word ? ' word' : '') }, c.big),
    h('div', { class: 'pcard-sub' }, c.sub));
}
function nameCard(u) {
  return h('div', { class: 'pcard pcard-id', style: `--team: ${u.color}` },
    h('div', { class: 'pcard-big' }, u.emblem), h('div', { class: 'pcard-name big' }, u.name), h('div', { class: 'pcard-sub' }, 'Quiz Party · Le Grand Pari'));
}
const sheet = (cards, label) => h('section', { class: 'sheet', 'aria-label': label }, cards);

export function cardsScreen() {
  const units = unitsToPrint();
  const extra = !!app.params.extra;
  const sheets = units.flatMap(u => [
    sheet([...BASIC.map(c => card(u, c)), nameCard(u)], `Planche de ${u.name}`),
    extra ? sheet(EXTRA.map(c => card(u, c)), `Jokers et mises de ${u.name}`) : null,
  ]).filter(Boolean);
  return h('main', { class: 'screen cards-screen' },
    h('div', { class: 'noprint stack' },
      topbar('🖨 Cartes à imprimer', () => go(app.params.back ?? 'mode', { custom: true, allowSeen: app.params.allowSeen })),
      h('p', {}, `Le Grand Pari · ${units.length} planche${units.length > 1 ? 's' : ''} A4${extra ? ' + jokers et mises' : ''}, ${sheets.length} page${sheets.length > 1 ? 's' : ''}. Découpez selon les pointillés.`),
      h('p', { class: 'small muted' }, 'Au signal « MONTREZ ! », chacun lève sa carte au lieu de ses doigts : pratique pour les grandes tablées et les équipes. Sur iPhone : Partager → Imprimer, ou « Enregistrer en PDF ».'),
      h('label', { class: 'toggle' }, h('span', {}, 'Ajouter les jokers et les mises'),
        h('input', { type: 'checkbox', checked: extra, onchange: (e) => { app.params.extra = e.target.checked; app.render(); } })),
      !units.length ? h('p', { class: 'warn' }, 'Aucun joueur ni équipe : préparez d’abord la soirée.') : null,
      btn('🖨 Imprimer', () => window.print(), { cls: 'btn btn-primary btn-block', repeat: true, disabled: !units.length })),
    h('div', { class: 'sheets' }, sheets));
}
