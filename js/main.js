// Point d'entrée : démarrage, routage des écrans, pause automatique, service worker.
import { app, boot, persistGame } from './app.js';
import { homeScreen, playersScreen, teamsScreen, modeScreen, explainScreen } from './ui/screens/setup.js';
import { gameScreen, stopTimer } from './ui/screens/play.js';
import { settingsScreen, creditsScreen, rulesScreen } from './ui/screens/misc.js';
import { joinScreen, liveScreen, stopLiveTimers } from './ui/screens/live.js';
import { duelHistoryScreen } from './ui/screens/duel.js';
import { questionsScreen, packScreen, qeditScreen } from './ui/screens/editor.js';
import { cardsScreen } from './ui/screens/cards.js';
import { statsScreen } from './ui/screens/stats.js';
import { categoriesScreen } from './ui/screens/categories.js';
import { devScreen, bancScreen, bancListScreen, bancStatsScreen, bancJoinScreen } from './ui/screens/dev.js';
import { h } from './ui/dom.js';

const SCREENS = {
  home: homeScreen, players: playersScreen, teams: teamsScreen, mode: modeScreen, explain: explainScreen,
  game: gameScreen, join: joinScreen, live: liveScreen, duelHistory: duelHistoryScreen, settings: settingsScreen, credits: creditsScreen, rules: rulesScreen,
  questions: questionsScreen, pack: packScreen, qedit: qeditScreen, cards: cardsScreen, stats: statsScreen,
  categories: categoriesScreen, dev: devScreen, banc: bancScreen, bancList: bancListScreen, bancStats: bancStatsScreen, bancJoin: bancJoinScreen,
};

function render() {
  stopTimer();
  stopLiveTimers();
  const root = document.getElementById('app');
  const make = SCREENS[app.screen] ?? homeScreen;
  let view;
  try { view = make(); }
  catch (e) {
    console.error(e);
    view = h('main', { class: 'screen' }, h('h2', {}, 'Oups…'), h('p', {}, 'Un écran n’a pas pu s’afficher. La partie est sauvegardée.'),
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { app.screen = 'home'; render(); } }, 'Retour à l’accueil'));
  }
  root.replaceChildren(view);
  const focusTarget = root.querySelector('h1, h2, .big, .question-text');
  if (focusTarget) { focusTarget.setAttribute('tabindex', '-1'); focusTarget.focus({ preventScroll: true }); }
}
app.render = render;

// Pause automatique quand la page devient invisible (appel, verrouillage, autre application).
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && app.game && app.screen === 'game' && app.game.state.step.name !== 'podium') {
    app.game.ui.paused = true;
    persistGame();
    render();
  }
});

boot().then(() => {
  document.getElementById('boot')?.remove();
  // Lien ou QR code d'un salon Tous en scène : ?salon=ABCD
  const code = new URLSearchParams(location.search).get('salon');
  if (code && /^[A-Za-z]{4}$/.test(code)) { app.screen = 'join'; app.params = { code: code.toUpperCase(), auto: true }; }
  // Lien ou QR code du banc de validation (mode développeur) : ?banc=ABCD
  const banc = new URLSearchParams(location.search).get('banc');
  if (banc && /^[A-Za-z]{4}$/.test(banc)) { app.screen = 'bancJoin'; app.params = { code: banc.toUpperCase() }; }
  // Accès direct au mode développeur : ?dev
  if (new URLSearchParams(location.search).has('dev')) { app.screen = 'dev'; app.params = {}; }
  render();
}).catch((e) => {
  console.error(e);
  document.getElementById('app').textContent = 'Quiz Party n’a pas pu démarrer : ' + e.message;
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
