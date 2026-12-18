// Écrans du Contre-la-montre : passage de main, série chronométrée, pause (D6), correction de fin de série,
// départage par mini-relais. Le vote, le podium et la pause générale viennent de play.js.
import { h, btn, announce, unitBadge, dialog, toast } from '../dom.js';
import { app, dispatch, persistGame, personName, startTiebreak, contestQuestion } from '../../app.js';
import { themeInfo } from '../../questions/bank.js';
import { choiceOrder } from '../../questions/draw.js';
import { RL, seriesScore, scoresRelais } from '../../core/relais.js';
import { sfx, vibrate } from '../../fx/audio.js';
import { act, gameBar, scoreList } from './shared.js';

const LEVEL_DOTS = { 1: '●', 2: '●●', 3: '●●●' };
let tick = null;
export function stopRelaisTimer() { if (tick) { clearInterval(tick); tick = null; } }

export function relaisScreen() {
  const s = app.game.state;
  switch (s.step.name) {
    case 'handoff': return handoff(s);
    case 'series': return series(s);
    case 'series-paused': return paused(s);
    case 'series-end': return seriesEnd(s);
    case 'tiebreak-intro': return tiebreakIntro(s);
    default: return h('main', { class: 'screen' }, h('p', {}, 'Étape inconnue.'));
  }
}

function label(s, x) { return x.tb != null ? `Départage · mini-relais ${x.tb + 1}/${RL.tbSeriesMax}` : `Manche ${x.round + 1}/${s.meta.plan.rounds}`; }
const secs = (ms) => Math.ceil(ms / 1000);

/** Relais en équipe : le téléphone passe de main en main, un coéquipier par question. */
function relayer(s, x, k) {
  const u = s.meta.units[x.unit];
  if (s.meta.config !== 'teams' || !u.members?.length) return null;
  const m = u.members;
  return personName(m[(k + x.round + 1 + m.length) % m.length]);
}

/** Temps restant de la série en cours, d'après l'échéance de cette session ou la dernière sauvegarde. */
export function relaisRemaining(s) {
  const x = s.series[s.step.s], rl = app.game.ui.rl;
  if (!rl || rl.s !== x.index) return x.remainingMs;
  const fromClock = rl.deadline ? rl.deadline - Date.now() : rl.remaining ?? x.remainingMs;
  return Math.max(0, Math.min(x.remainingMs, fromClock));
}

/** Appelée par gameScreen quand la partie passe en pause pendant une série (D6). */
export function pauseSeries() {
  const s = app.game.state;
  if (s.step.name !== 'series') return;
  const x = s.series[s.step.s];
  const remainingMs = Math.round(relaisRemaining(s));
  stopRelaisTimer();
  app.game.ui.rl = null;
  dispatch({ type: 'RL_PAUSED', s: x.index, k: x.answers.length, remainingMs });
}

function handoff(s) {
  const x = s.series[s.step.s], u = s.meta.units[x.unit];
  const theme = x.tb != null ? null : themeInfo(app.bank, s.rounds[x.round].theme);
  const first = relayer(s, x, 0);
  const sc = scoresRelais(s)[x.unit];
  return h('main', { class: 'screen' },
    gameBar(label(s, x)),
    h('div', { class: 'spotlight' },
      h('div', { class: 'emblem', style: { color: u.color }, 'aria-hidden': 'true' }, u.emblem),
      h('p', { class: 'big' }, `${u.name}, à vous !`),
      h('p', {}, `${secs(x.totalMs)} secondes, ${x.ids.length} questions au plus.`),
      theme ? h('p', { class: 'tag', style: { marginTop: '12px' } }, `${theme.icon} ${theme.label}`) : null,
      x.tb == null ? h('p', { class: 'muted' }, `Score : ${sc} pt${sc > 1 ? 's' : ''}`) : null),
    h('ul', { class: 'list-plain small' },
      h('li', {}, 'Touchez une réponse : la question suivante arrive aussitôt. Correction à la fin de la série.'),
      h('li', {}, '1 point par bonne réponse. « Passer » ne coûte rien, sauf du temps.'),
      s.meta.config === 'teams' ? h('li', {}, `Relais : le téléphone passe de main en main dans l’équipe${first ? `, en commençant par ${first}` : ''}.`) : null,
      h('li', {}, 'Une pause compte la question affichée comme passée.')),
    h('p', { class: 'center muted' }, 'Passez le téléphone, sans regarder.'),
    h('div', { class: 'bottom' }, btn('Partez !', () => { sfx.tap(); app.game.ui.rl = null; act({ type: 'READY', s: x.index }); }, { cls: 'btn btn-primary' })));
}

function series(s) {
  stopRelaisTimer();
  const g = app.game, x = s.series[s.step.s], k = x.answers.length;
  const q = app.bank.byId.get(x.ids[k]);
  if (!g.ui.rl || g.ui.rl.s !== x.index || !g.ui.rl.deadline) g.ui.rl = { s: x.index, deadline: Date.now() + relaisRemaining(s), remaining: relaisRemaining(s) };
  const rl = g.ui.rl;
  const fill = h('div', { class: 'fill' });
  const txt = h('span', {});
  const timer = h('div', { class: 'timer relais-timer', role: 'timer', 'aria-label': 'Temps restant de la série' }, h('div', { class: 'bar' }, fill), txt);
  let lastSaved = 0, lastSec = null, ended = false;
  const timeUp = () => {
    if (ended) return; ended = true; stopRelaisTimer();
    g.ui.rl = null; sfx.ko(); vibrate(60); toast('Temps écoulé !');
    act({ type: 'RL_TIME_UP', s: x.index, k });
  };
  const update = () => {
    const ms = Math.max(0, rl.deadline - Date.now());
    rl.remaining = ms;
    const sec = secs(ms);
    txt.textContent = `${sec} s`;
    fill.style.width = `${(ms / x.totalMs) * 100}%`;
    timer.classList.toggle('hurry', ms <= 10000);
    if (sec !== lastSec) { if (sec <= 5 && sec > 0) sfx.tick(); if (sec === 10) announce('Dix secondes'); lastSec = sec; }
    if (Date.now() - lastSaved > 1000) { lastSaved = Date.now(); persistGame(); }
    if (ms <= 0) timeUp();
  };
  update();
  tick = setInterval(update, 100);
  if (!q) return h('main', { class: 'screen' }, gameBar(label(s, x)), timer, h('p', { class: 'warn' }, 'Question introuvable dans la banque de ce téléphone.'),
    btn('Passer', () => answer('pass'), { cls: 'btn btn-primary' }));
  const order = choiceOrder(s.meta.seed, q.id);
  const u = s.meta.units[x.unit];
  const who = relayer(s, x, k);
  function answer(choice) {
    if (ended) return; ended = true;
    stopRelaisTimer();
    const remainingMs = Math.max(0, Math.round(rl.deadline - Date.now()));
    rl.remaining = remainingMs;
    sfx.tap();
    act({ type: 'RL_ANSWER', s: x.index, k, choice, correct: choice !== 'pass' && choice === q.solution, remainingMs });
  }
  const theme = themeInfo(app.bank, q.theme);
  return h('main', { class: 'screen' },
    gameBar(label(s, x)),
    h('div', { class: 'row' }, unitBadge(u), h('span', { class: 'tag' }, `Question ${k + 1}/${x.ids.length}`), h('span', { class: 'tag' }, `${theme.icon} ${LEVEL_DOTS[q.niveau] ?? ''}`)),
    timer,
    who ? h('p', { class: 'relayer', 'aria-live': 'polite' }, `À toi, `, h('strong', {}, who), ' !') : null,
    h('p', { class: 'question-text', id: 'q-text' }, q.question),
    h('div', { class: 'choices', role: 'group', 'aria-labelledby': 'q-text' }, order.map((idx, i) =>
      btn(h('span', { class: 'row', style: { flexWrap: 'nowrap' } }, h('span', { class: 'num', 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, h('span', { class: 'sr-only' }, `Réponse ${i + 1} : `), q.choix[idx])),
        () => answer(idx), { cls: 'btn choice' }))),
    h('div', { class: 'center', style: { marginTop: '12px' } }, btn('↷ Passer', () => answer('pass'), { cls: 'btn btn-ghost' })));
}

function paused(s) {
  const x = s.series[s.step.s];
  return h('main', { class: 'screen' },
    gameBar(label(s, x)),
    h('div', { class: 'spotlight' },
      h('p', { class: 'big' }, '⏸ Série en pause'),
      h('p', {}, `Chrono figé : ${secs(x.remainingMs)} s restantes.`),
      h('p', { class: 'muted' }, `La question ${x.answers.length} comptait comme passée : une nouvelle question vous attend.`)),
    h('div', { class: 'bottom' }, btn('Reprendre la série', () => { app.game.ui.rl = null; act({ type: 'RL_RESUMED', s: x.index }); }, { cls: 'btn btn-primary' })));
}

function seriesEnd(s) {
  const g = app.game, x = s.series[s.step.s], u = s.meta.units[x.unit];
  const pts = seriesScore(x);
  if (!g.ui.rlAnnounced?.[x.index]) {
    (g.ui.rlAnnounced ??= {})[x.index] = true;
    if (pts) { sfx.ok(); vibrate(30); } else sfx.ko();
    announce(`Fin de la série : ${pts} bonne${pts > 1 ? 's' : ''} réponse${pts > 1 ? 's' : ''}.`);
    persistGame();
  }
  const shown = x.answers.length + (x.timeUp && x.answers.length < x.ids.length ? 1 : 0);
  const rows = x.ids.slice(0, shown).map((id, k) => {
    const q = app.bank.byId.get(id), a = x.answers[k];
    const v = !a ? { t: '⏱', c: 'pass', l: 'temps écoulé' } : a.correct ? { t: '✓', c: 'ok', l: 'juste' } : a.choice === 'pass' ? { t: '↷', c: 'pass', l: 'passée' } : a.choice === 'interrupted' ? { t: '⏸', c: 'pass', l: 'interrompue' } : { t: '✗', c: 'ko', l: 'fausse' };
    return h('li', { class: `rl-row ${v.c}` },
      h('span', { class: 'rl-mark', 'aria-label': v.l }, v.t),
      h('span', { class: 'grow stack', style: { gap: '2px' } },
        h('span', { class: 'small' }, q?.question ?? id),
        q ? h('strong', {}, q.choix[q.solution]) : null,
        q && a && typeof a.choice === 'number' && !a.correct ? h('span', { class: 'small muted' }, `Votre réponse : ${q.choix[a.choice]}`) : null),
      q ? btn('⚑', async () => {
        const yes = await dialog('Contester cette question ?', 'Elle ne sera plus jamais posée sur ce téléphone et sera signalée dans le rapport exportable (Réglages). Les points restent acquis.', [{ label: 'Oui, la retirer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (yes) { await contestQuestion(q.id); toast('Question retirée de ce téléphone'); }
      }, { cls: 'iconbtn', repeat: true, 'aria-label': `Contester la question ${k + 1}` }) : null);
  });
  const tbRows = x.tb != null ? s.series.filter(y => y.tb === x.tb && y.done) : [];
  return h('main', { class: 'screen' },
    gameBar(label(s, x)),
    h('div', { class: 'spotlight reveal' },
      h('p', { class: 'muted' }, x.timeUp ? '⏱ Temps écoulé' : x.answers.length >= x.ids.length ? '🏁 Série terminée' : 'Fin de la série'),
      h('p', {}, unitBadge(u)),
      h('p', { class: 'big', 'aria-label': `${pts} bonnes réponses sur ${shown || 0}` }, `${pts} / ${shown || 0}`),
      h('p', { class: 'muted small' }, `${secs(x.remainingMs)} s restantes`)),
    h('h3', {}, 'Correction'),
    rows.length ? h('ol', { class: 'list-plain rl-list' }, rows) : h('p', { class: 'muted' }, 'Aucune question affichée.'),
    x.tb == null ? scoreList({ [x.unit]: `+${pts}` }) : h('ul', { class: 'scores' }, [...tbRows, x].filter((y, i, arr) => arr.indexOf(y) === i).map(y => h('li', {}, unitBadge(s.meta.units[y.unit]), h('span', { class: 'pts' }, String(seriesScore(y)))))),
    h('div', { class: 'bottom' }, btn('Au suivant', () => act({ type: 'RL_NEXT', s: x.index }), { cls: 'btn btn-primary' })));
}

function tiebreakIntro(s) {
  const st = s.step;
  return h('main', { class: 'screen' },
    gameBar('Départage'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'ÉGALITÉ !'),
      h('p', {}, `Mini-relais ${st.series + 1}/${RL.tbSeriesMax} : ${secs(RL.tbMs)} s et ${RL.tbPerSeries} questions au plus, chacun son tour.`)),
    h('div', { class: 'stack' }, st.units.map(i => unitBadge(s.meta.units[i]))),
    h('p', { class: 'muted' }, 'Le meilleur score gagne. Les ex æquo recommencent ; après trois mini-relais, la victoire est partagée.'),
    h('div', { class: 'bottom' }, btn('Lancer le départage', () => { startTiebreak(); app.render(); }, { cls: 'btn btn-primary' })));
}
