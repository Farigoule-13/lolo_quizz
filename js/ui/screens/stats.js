// Écran « La soirée » (v0.9.0) : parties jouées, palmarès, série de victoires, records par mode, thèmes joués.
import { h, btn } from '../dom.js';
import { app, go } from '../../app.js';
import { topbar } from './setup.js';
import { MODES_INFO } from '../../config.js';
import { computeStats } from '../../core/stats.js';
import { themeInfo } from '../../questions/bank.js';
import { duelThemeInfo } from '../../questions/duelThemes.js';

const MEDALS = ['🥇', '🥈', '🥉'];
const themeName = (t) => { const i = t.includes('::') ? duelThemeInfo(app.bank, t) : themeInfo(app.bank, t); return `${i.icon} ${i.label}`; };
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

export function statsScreen() {
  const st = computeStats(app.soiree);
  const since = app.soiree?.startedAt ? new Date(app.soiree.startedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : null;
  const modes = Object.entries(st.byMode).sort((a, b) => b[1] - a[1]);
  const records = Object.entries(st.records);
  return h('main', { class: 'screen' },
    topbar('📊 La soirée', () => go(app.params.back ?? 'home')),
    !st.games ? h('p', { class: 'muted' }, 'Aucune partie terminée ce soir. Les statistiques apparaîtront après la première.') : [
      h('section', { class: 'card stack' },
        h('p', { style: { margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.6rem' } }, plural(st.games, 'partie')),
        h('p', {}, `${plural(st.questions, 'question')} posée${st.questions > 1 ? 's' : ''}${since ? ` depuis ${since}` : ''}.`),
        h('ul', { class: 'list-plain small' }, modes.map(([m, n]) => h('li', {}, `${MODES_INFO[m]?.icon ?? '🎲'} ${MODES_INFO[m]?.label ?? m} : ${n}`)))),
      st.wins.some(w => w.wins) ? h('section', { class: 'card stack' }, h('h3', {}, 'Palmarès'),
        h('ol', { class: 'scores', 'aria-label': 'Palmarès de la soirée' }, st.wins.filter(w => w.wins).map((w, i) => h('li', { class: i === 0 ? 'lead' : '' },
          h('span', { class: 'rank', 'aria-hidden': 'true' }, MEDALS[i] ?? String(i + 1)), h('span', { class: 'grow' }, w.name),
          h('span', { class: 'small muted' }, w.games ? `${plural(w.wins, 'victoire')} / ${w.games}` : plural(w.wins, 'victoire')),
          h('span', { class: 'pts', 'aria-label': plural(w.wins, 'victoire') }, String(w.wins))))),
        st.streak ? h('p', {}, `🔥 ${st.streak.name} : ${st.streak.n} victoires d’affilée`) : null,
        h('p', { class: 'small muted' }, 'Une victoire partagée compte pour chacun. Une équipe est reconnue à ses membres.')) : null,
      records.length ? h('section', { class: 'card stack' }, h('h3', {}, 'Records par mode'),
        h('ul', { class: 'list-plain' }, records.map(([m, r]) => h('li', {}, `${MODES_INFO[m]?.icon ?? '🎲'} ${MODES_INFO[m]?.label ?? m} : `, h('strong', {}, `${r.score} pts`), ` · ${r.name}`))),
        h('p', { class: 'small muted' }, 'Scores comparables seulement à réglages égaux (longueur, barème).')) : null,
      st.themes.length ? h('section', { class: 'card stack' }, h('h3', {}, 'Thèmes les plus joués'),
        h('ul', { class: 'list-plain small' }, st.themes.slice(0, 8).map(t => h('li', {}, `${themeName(t.theme)} · ${plural(t.n, 'partie')}`)))) : null,
    ],
    h('div', { class: 'bottom' }, btn('Retour', () => go(app.params.back ?? 'home'), { cls: 'btn btn-block', repeat: true })));
}
