// Écrans de jeu : vote, passage de main, aide, question, validation orale, correction, départage, podium.
import { h, btn, dialog, toast, announce, unitBadge } from '../dom.js';
import { app, go, dispatch, persistGame, currentProposals, lockVote, startTiebreak, speakerFor, validatorFor, rematch, standingsAny as standings, scoresAny as scores, isCommon, isRelais, isDuel, contestQuestion, personName, unitKey, compositionLabel, startDraftFromSoiree, teamsMatchPeople, reshuffleTeams } from '../../app.js';
import { themeInfo } from '../../questions/bank.js';
import { choiceOrder, twoChoices } from '../../questions/draw.js';
import { turnPoints } from '../../core/engine.js';
import { MODES_INFO, RISK_AIDS, DIFFICULTIES } from '../../config.js';
import { sfx, vibrate } from '../../fx/audio.js';
import { gpScreen, stopGpTimers } from './gp.js';
import { relaisScreen, stopRelaisTimer, pauseSeries } from './relais.js';
import { duelScreen, duelBlockLabel, blockLine, themeLabel as duelTheme } from './duel.js';
import { getMode, aidsOf } from '../../modes/registry.js';
import { perOfRound, isFauteuil, qualifScores, contendersOf } from '../../core/duel.js';
import { act, gameBar, scoreList } from './shared.js';

const FINGERS = ['☝', '✌', '3', '4'];
const LEVEL_DOTS = { 1: '●', 2: '●●', 3: '●●●' };

export function gameScreen() {
  const g = app.game;
  if (!g) { go('home'); return h('main'); }
  const s = g.state;
  if (g.ui.paused && isRelais(s) && s.step.name === 'series') pauseSeries();
  if (g.ui.paused && s.step.name !== 'podium') return pauseScreen();
  if (isRelais(s) && !['vote', 'podium'].includes(s.step.name)) return relaisScreen();
  if (isDuel(s) && !['handoff', 'aid', 'question', 'judge', 'correction', 'podium'].includes(s.step.name)) return duelScreen();
  if (isCommon(s) && !['vote', 'podium'].includes(s.step.name)) return gpScreen();
  switch (s.step.name) {
    case 'vote': return g.ui.urne ? urneScreen() : voteScreen();
    case 'handoff': return handoffScreen();
    case 'aid': return aidScreen();
    case 'question': return questionScreen();
    case 'judge': return judgeScreen();
    case 'correction': return correctionScreen();
    case 'tiebreak-intro': return tiebreakScreen();
    case 'podium': return podiumScreen();
    default: return h('main', { class: 'screen' }, h('p', {}, 'Étape inconnue.'));
  }
}


// ---------- Barre de partie ----------
function roundLabel(s, round) { return `Manche ${round + 1}/${s.meta.plan.rounds}`; }
function questionNumber(s, t) { return s.turns.filter(x => !x.tb && x.index <= t.index).length; }
/** Libellé d'un tour pour la barre de partie. */
function turnLabel(s, t) {
  if (t.tb) return t.tb.kind === 'qualif' ? 'Barrage' : isDuel(s) ? 'Mort subite' : 'Départage';
  if (isDuel(s)) return `${duelBlockLabel(s, t.round, t.part)} · Q${t.tour + 1}/${perOfRound(s, t.round)}`;
  return `Question ${questionNumber(s, t)}/${s.meta.plan.questions}`;
}

// ---------- Vote ----------
function voteScreen() {
  const g = app.game, s = g.state, round = s.step.round;
  const proposals = currentProposals();
  const people = s.meta.units.reduce((a, u) => a + (u.members?.length || 1), 0);
  if (!proposals.length) return noStockScreen();
  g.ui.votes ??= {};
  const counts = g.ui.votes[round] ??= Object.fromEntries(proposals.map(p => [p, 0]));
  const total = () => proposals.reduce((a, p) => a + (counts[p] ?? 0), 0);
  const totalEl = h('p', { class: 'muted', 'aria-live': 'polite' });
  const refreshTotal = () => { totalEl.textContent = `${total()} voix sur ${people} personne${people > 1 ? 's' : ''}${total() === people ? ' ✓' : ''}`; };
  refreshTotal();
  const row = (p, i) => {
    const th = themeInfo(app.bank, p);
    const out = h('output', { 'aria-label': `Voix pour ${th.label}` }, String(counts[p]));
    const set = (v) => { counts[p] = Math.max(0, Math.min(people, v)); out.textContent = String(counts[p]); refreshTotal(); persistGame(); };
    return h('div', { class: 'card vote-row' },
      h('span', { class: 'label' }, `${i + 1} · ${th.icon} ${th.label}`),
      h('div', { class: 'ctrl row', style: { flexWrap: 'nowrap', gap: '6px' } },
        btn('−', () => set(counts[p] - 1), { repeat: true, 'aria-label': `Une voix de moins pour ${th.label}` }),
        h('span', { style: { fontFamily: 'var(--font-display)', minWidth: '2ch', textAlign: 'center' } }, out),
        btn('+', () => set(counts[p] + 1), { repeat: true, 'aria-label': `Une voix de plus pour ${th.label}` })));
  };
  return h('main', { class: 'screen' },
    gameBar(roundLabel(s, round)),
    round > 0 ? h('section', { class: 'stack' }, h('h3', {}, `Fin de la manche ${round}`), scoreList()) : null,
    h('h2', {}, `${roundLabel(s, round)} · Quel thème ?`),
    h('p', {}, 'Levez la main pour votre thème ! Une voix par personne. Égalité : tirage au sort.'),
    proposals.length < 4 ? h('p', { class: 'warn small' }, proposals.length === 1
      ? 'Seul « Quiz général » a encore assez de questions jamais vues ce soir à cette difficulté.'
      : 'Certains thèmes n’ont plus assez de questions jamais vues ce soir à cette difficulté.') : null,
    proposals.map(row), totalEl,
    h('div', { class: 'bottom' },
      btn('Valider le vote', () => onLock(proposals, counts), { cls: 'btn btn-primary', repeat: true }),
      btn('🗳 Voter en secret (Urne)', () => { g.ui.urne = { round, idx: 0, counts: Object.fromEntries(proposals.map(p => [p, 0])), proposals, hidden: true }; persistGame(); app.render(); }, { cls: 'btn btn-block', repeat: true })),
  );
}

function onLock(proposals, counts) {
  const r = lockVote(proposals, { ...counts });
  if (!r.ok) { toast('Impossible de réserver les questions de ce thème. Choisissez-en un autre.'); return; }
  delete app.game.ui.urne;
  persistGame();
  const th = themeInfo(app.bank, r.winner);
  if (r.tied.length > 1) return wheel(r.tied, th);
  sfx.reveal(); announce(`Thème choisi : ${th.label}`);
  toast(`Thème : ${th.icon} ${th.label}`);
  app.render();
}

function wheel(tied, winner) {
  const labels = tied.map(id => themeInfo(app.bank, id));
  const box = h('div', { class: 'wheel', 'aria-live': 'polite' }, '');
  const overlay = h('div', { class: 'overlay' }, h('div', { class: 'dialog center' }, h('h2', {}, 'ÉGALITÉ ! Tirage au sort…'), box));
  document.body.append(overlay);
  const reduce = app.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, steps = reduce ? 0 : 12;
  const tick = () => {
    if (steps-- > 0) { const l = labels[i++ % labels.length]; box.textContent = `${l.icon} ${l.label}`; sfx.tick(); setTimeout(tick, 60 + (12 - steps) * 10); return; }
    box.textContent = `${winner.icon} ${winner.label}`;
    sfx.reveal(); announce(`Tirage au sort : ${winner.label}`);
    setTimeout(() => { overlay.remove(); app.render(); }, 1200);
  };
  tick();
}

function urneScreen() {
  const g = app.game, s = g.state, u = g.ui.urne;
  const voters = s.meta.units.flatMap(unit => (unit.members?.length ? unit.members.map(id => personName(id) || unit.name) : [unit.name]));
  if (u.idx >= voters.length) {
    return h('main', { class: 'screen' }, gameBar('Urne'),
      h('h2', {}, 'Tout le monde a voté'),
      h('div', { class: 'bottom' }, btn('Dépouiller le vote', () => onLock(u.proposals, u.counts), { cls: 'btn btn-primary' })));
  }
  const who = voters[u.idx];
  if (u.hidden) {
    return h('main', { class: 'screen' }, gameBar(`Urne · ${u.idx + 1}/${voters.length}`),
      h('div', { class: 'spotlight' }, h('p', { class: 'muted' }, 'Vote secret'), h('p', { class: 'big' }, `À ${who} de voter`), h('p', { class: 'muted' }, 'Passez le téléphone, sans regarder.')),
      h('div', { class: 'bottom' }, btn(`Je suis ${who}`, () => { u.hidden = false; persistGame(); app.render(); }, { cls: 'btn btn-primary' })));
  }
  return h('main', { class: 'screen' }, gameBar(`Urne · ${u.idx + 1}/${voters.length}`),
    h('h2', {}, `${who}, votre thème ?`),
    h('div', { class: 'choices' }, u.proposals.map((p, i) => {
      const th = themeInfo(app.bank, p);
      return btn(h('span', {}, h('span', { class: 'num' }, String(i + 1)), ` ${th.icon} ${th.label}`), () => { u.counts[p]++; u.idx++; u.hidden = true; persistGame(); toast('Vote enregistré ✓'); app.render(); }, { cls: 'btn choice' });
    })));
}

function noStockScreen() {
  const g = app.game;
  return h('main', { class: 'screen' }, gameBar(),
    h('div', { class: 'banner danger' }, h('p', {}, 'Plus assez de questions jamais vues ce soir pour cette manche.')),
    h('div', { class: 'bottom' },
      !g.ui.allowSeen ? btn('Reprendre des questions déjà vues ce soir', () => { g.ui.allowSeen = true; persistGame(); app.render(); }, { cls: 'btn btn-primary' }) : null,
      btn('Retour à l’accueil', () => go('home'), { cls: 'btn btn-block' })));
}

// ---------- Passage de main ----------
function handoffScreen() {
  const s = app.game.state, turn = s.step.turn, t = s.turns[turn];
  const u = s.meta.units[t.unit];
  const speaker = speakerFor(s, turn);
  const sc = scores(s)[t.unit];
  const label = t.tb ? `${t.tb.kind === 'qualif' ? 'Barrage' : isDuel(s) ? 'Mort subite' : 'Départage'} · série ${t.tb.series + 1}` : isDuel(s) ? turnLabel(s, t) : `${roundLabel(s, t.round)} · Tour ${t.tour + 1}/${s.meta.plan.tours}`;
  const theme = !t.theme ? null : isDuel(s) ? { icon: '', label: duelTheme(t.theme) } : themeInfo(app.bank, t.theme);
  return h('main', { class: 'screen' },
    gameBar(label),
    h('div', { class: 'spotlight' },
      h('div', { class: 'emblem', style: { color: u.color }, 'aria-hidden': 'true' }, u.emblem),
      h('p', { class: 'big' }, `Lumière sur ${u.name} !`),
      s.meta.config === 'teams' && speaker ? h('p', {}, `Porte-parole : `, h('strong', {}, speaker)) : null,
      h('p', { class: 'muted' }, `Score : ${sc} pt${sc > 1 ? 's' : ''}`),
      theme ? h('p', { class: 'tag', style: { marginTop: '12px' } }, `${theme.icon} ${theme.label} · ${LEVEL_DOTS[t.level] ?? ''}`) : null),
    isFauteuil(s) && s.meta.champion != null && (t.round < 2 || t.tb?.kind === 'qualif') ? h('p', { class: 'center small' }, `👑 ${s.meta.units[s.meta.champion].name} lit la question et valide les Cash.`) : null,
    h('p', { class: 'center muted' }, 'Passez le téléphone, sans regarder la question.'),
    h('div', { class: 'bottom' }, btn('Prêts !', () => { sfx.tap(); act({ type: 'READY', turn }); }, { cls: 'btn btn-primary' })));
}

function questionHeader(s, t) {
  const u = s.meta.units[t.unit];
  const q = app.bank.byId.get(t.qid);
  const theme = isDuel(s) && t.theme ? { icon: '', label: duelTheme(t.theme) } : themeInfo(app.bank, q?.theme ?? t.theme);
  const label = turnLabel(s, t);
  return [
    gameBar(label),
    h('div', { class: 'row' }, unitBadge(u), h('span', { class: 'tag' }, `${theme.icon} ${theme.label}`), h('span', { class: 'tag', 'aria-label': `Niveau ${q?.niveau}` }, LEVEL_DOTS[q?.niveau] ?? '')),
  ];
}

// ---------- Prise de risque : choix de l'aide ----------
function aidScreen() {
  const s = app.game.state, turn = s.step.turn, t = s.turns[turn];
  const q = app.bank.byId.get(t.qid);
  if (!q) return missingQuestion(turn);
  return h('main', { class: 'screen' },
    ...questionHeader(s, t),
    h('p', { class: 'question-text' }, q.question),
    h('h3', {}, 'Quelle aide prenez-vous ?'),
    h('div', { class: 'stack' }, aidsOf(s.meta).filter(a => a.id !== 0 || q.oralOk !== false).map(a =>
      btn(h('span', { style: { display: 'flex', width: '100%', justifyContent: 'space-between' } }, h('span', {}, a.label, a.hint ? h('span', { class: 'small muted' }, ` · ${a.hint}`) : null), h('span', {}, `${a.points} pt${a.points > 1 ? 's' : ''}`)),
        () => act({ type: 'AID_CHOSEN', turn, aid: a.id }), { cls: 'btn choice' }))),
    h('p', { class: 'muted small center' }, 'Choix définitif.'));
}

// ---------- Question ----------
let timerHandle = null;
function questionScreen() {
  const s = app.game.state, turn = s.step.turn, t = s.turns[turn];
  const q = app.bank.byId.get(t.qid);
  if (!q) return missingQuestion(turn);
  const oral = t.aid === 0;
  const order = t.aid === 2 ? twoChoices(s.meta.seed, q.id, q.solution) : choiceOrder(s.meta.seed, q.id);
  const timer = timerBlock(turn, () => {
    if (oral) act({ type: 'ORAL_DONE', turn });
    else act({ type: 'ANSWERED', turn, choice: 'pass', correct: false, timedOut: true });
  });
  const answer = (idx, el) => {
    el.classList.add('picked');
    document.querySelectorAll('.choice').forEach(b => { b.disabled = true; if (b !== el) b.classList.add('locked'); });
    stopTimer();
    const correct = idx === q.solution;
    setTimeout(() => act({ type: 'ANSWERED', turn, choice: idx, correct }), app.settings.reduceMotion ? 0 : 250);
  };
  return h('main', { class: 'screen' },
    ...questionHeader(s, t),
    timer,
    h('p', { class: 'question-text', id: 'q-text' }, q.question),
    oral
      ? h('div', { class: 'stack' },
          h('div', { class: 'banner' }, h('p', {}, h('strong', {}, `${(getMode(s.meta.mode).aids ?? RISK_AIDS).find(a => a.id === 0)?.label ?? 'Sans indice'} : `), 'annoncez votre réponse à voix haute, puis touchez le bouton.')),
          btn('J’ai répondu à voix haute', () => { stopTimer(); act({ type: 'ORAL_DONE', turn }); }, { cls: 'btn btn-primary' }))
      : h('div', { class: 'choices', role: 'group', 'aria-labelledby': 'q-text' }, order.map((idx, i) => {
          const el = btn(h('span', { class: 'row', style: { flexWrap: 'nowrap' } }, h('span', { class: 'num', 'aria-hidden': 'true', 'data-finger': i < 2 ? FINGERS[i] : null }, String(i + 1)), h('span', {}, h('span', { class: 'sr-only' }, `Réponse ${i + 1} : `), q.choix[idx])),
            () => answer(idx, el), { cls: 'btn choice' });
          return el;
        })),
    !oral ? h('div', { class: 'center', style: { marginTop: '16px' } },
      btn('↷ Passer', () => { stopTimer(); act({ type: 'ANSWERED', turn, choice: 'pass', correct: false }); }, { cls: 'btn btn-ghost' })) : null);
}

function timerBlock(turn, onExpire) {
  stopTimer();
  const g = app.game, total = g.state.meta.timer;
  if (!total) return null;
  g.ui.timer ??= {};
  if (g.ui.timer.turn !== turn) g.ui.timer = { turn, remaining: total * 1000 };
  const fill = h('div', { class: 'fill' });
  const label = h('span', {}, '');
  const el = h('div', { class: 'timer', role: 'timer', 'aria-label': 'Temps restant' }, h('div', { class: 'bar' }, fill), label);
  let last = performance.now();
  const update = () => {
    const now = performance.now();
    g.ui.timer.remaining = Math.max(0, g.ui.timer.remaining - (now - last));
    last = now;
    const sec = Math.ceil(g.ui.timer.remaining / 1000);
    label.textContent = `${sec} s`;
    fill.style.width = `${(g.ui.timer.remaining / (total * 1000)) * 100}%`;
    if (sec <= 5 && sec > 0 && Math.abs(g.ui.timer.remaining - sec * 1000) < 260) sfx.tick();
    if (g.ui.timer.remaining <= 0) { stopTimer(); toast('Temps écoulé !'); onExpire(); }
  };
  update();
  timerHandle = setInterval(() => { update(); if (Math.round(g.ui.timer.remaining) % 1000 < 260) persistGame(); }, 250);
  return el;
}
export function stopTimer() {
  stopGpTimers?.(); stopRelaisTimer?.(); if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }

function missingQuestion(turn) {
  return h('main', { class: 'screen' }, gameBar(),
    h('div', { class: 'banner danger' }, h('p', {}, 'Cette question n’est plus dans la banque (paquet supprimé ?). Elle compte comme passée.')),
    h('div', { class: 'bottom' }, btn('Continuer', () => {
      const s = app.game.state;
      if (s.step.name === 'aid') act({ type: 'AID_CHOSEN', turn, aid: 4 });
      else if (s.turns[turn].aid === 0) act({ type: 'ORAL_DONE', turn });
      else act({ type: 'ANSWERED', turn, choice: 'pass', correct: false });
    }, { cls: 'btn btn-primary', repeat: true })));
}

// ---------- Validation orale ----------
function judgeScreen() {
  const s = app.game.state, turn = s.step.turn, t = s.turns[turn];
  const q = app.bank.byId.get(t.qid);
  const judge = validatorFor(s, turn);
  sfx.reveal();
  return h('main', { class: 'screen' },
    ...questionHeader(s, t),
    h('section', { class: 'card card-2 reveal stack' },
      h('p', { class: 'muted' }, 'Solution'),
      h('p', { class: 'question-text' }, q?.choix[q.solution] ?? '?'),
      q?.variantes?.length ? h('p', { class: 'muted' }, `Aussi accepté : ${q.variantes.join(', ')}`) : null,
      q?.explication ? h('p', {}, q.explication) : null),
    h('p', {}, 'Validation par ', unitBadge(judge), ' : la réponse annoncée était-elle juste ?'),
    h('div', { class: 'seg' },
      btn(t.tb ? '✓ Accordé' : `✓ Accordé (+${getMode(s.meta.mode).points(t, true, s.meta)})`, () => act({ type: 'ORAL_JUDGED', turn, ok: true }), { cls: 'btn btn-ok' }),
      btn('✗ Refusé (0)', () => act({ type: 'ORAL_JUDGED', turn, ok: false }), { cls: 'btn btn-ko' })));
}

// ---------- Correction ----------
function correctionScreen() {
  const g = app.game, s = g.state, turn = s.step.turn, t = s.turns[turn];
  const q = app.bank.byId.get(t.qid);
  const pts = turnPoints(s, t);
  const oral = t.aid === 0;
  const ok = oral ? t.oralOk : t.correct;
  const passed = !oral && t.answer === 'pass';
  const verdict = passed ? { cls: 'pass', text: t.timedOut ? '⏱ Temps écoulé' : '↷ Passe' } : ok ? { cls: 'ok', text: '✓ Juste !' } : { cls: 'ko', text: '✗ Raté…' };
  if (!g.ui.announced?.[turn]) {
    (g.ui.announced ??= {})[turn] = true;
    if (ok) { sfx.ok(); vibrate(30); } else sfx.ko();
    announce(`${verdict.text} Réponse : ${q?.choix[q.solution] ?? ''}. ${pts ? `Plus ${pts}.` : ''}`);
  }
  const u = s.meta.units[t.unit];
  const total = scores(s)[t.unit];
  return h('main', { class: 'screen' },
    gameBar(turnLabel(s, t)),
    h('p', { class: `verdict ${verdict.cls} reveal`, role: 'status' }, verdict.text, t.tb ? '' : ` ${pts ? '+' + pts : '0'}`),
    q ? h('section', { class: 'card stack' },
      h('p', { class: 'muted small' }, q.question),
      h('p', { class: 'question-text' }, `Réponse : ${q.choix[q.solution]}`),
      !oral && !passed && typeof t.answer === 'number' && !ok ? h('p', { class: 'muted' }, `Votre réponse : ${q.choix[t.answer]}`) : null,
      q.explication ? h('p', {}, q.explication) : null) : null,
    t.tb ? null : h('p', {}, unitBadge(u), ` : ${total} pt${total > 1 ? 's' : ''}`),
    t.tb ? null : scoreList({ [t.unit]: pts ? `+${pts}` : '' }),
    h('div', { class: 'bottom' },
      btn('Au suivant', () => act({ type: 'NEXT', turn }), { cls: 'btn btn-primary' }),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        oral ? btn('↺ Rectifier l’arbitrage', () => act({ type: 'ORAL_RECTIFIED', turn, ok: !t.oralOk }), { cls: 'btn btn-small', repeat: true }) : null,
        q ? btn('⚑ Contester', async () => {
          const yes = await dialog('Contester cette question ?', 'Elle ne sera plus jamais posée sur ce téléphone et sera signalée dans le rapport exportable (Réglages). Les points de ce tour restent acquis.', [{ label: 'Oui, la retirer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
          if (yes) { await contestQuestion(q.id); toast('Question retirée de ce téléphone'); }
        }, { cls: 'btn btn-small btn-ghost', repeat: true }) : null)));
}

// ---------- Départage ----------
function tiebreakScreen() {
  const s = app.game.state, st = s.step;
  const names = st.units.map(i => s.meta.units[i]);
  return h('main', { class: 'screen' },
    gameBar('Départage'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'ÉGALITÉ !'),
      h('p', {}, `Départage, série ${st.series + 1}/3 : une question chacun.`)),
    h('div', { class: 'stack' }, names.map(u => unitBadge(u))),
    h('p', { class: 'muted' }, 'Ceux qui trouvent restent en lice. Après trois séries sans vainqueur, la victoire est partagée.'),
    h('div', { class: 'bottom' }, btn('Lancer le départage', () => { startTiebreak(); app.render(); }, { cls: 'btn btn-primary' })));
}

// ---------- Podium ----------
function podiumScreen() {
  const g = app.game, s = g.state, st = standings(s);
  const res = s.result;
  const winners = res.winners.map(i => s.meta.units[i]);
  if (!g.ui.cheered) { g.ui.cheered = true; sfx.jingle(); persistGame(); }
  const F = isFauteuil(s);
  const title = res.shared ? `Victoire partagée : ${winners.map(u => u.name).join(' et ')} !`
    : F ? (res.kept ? `${winners[0].name} ${s.meta.config === 'solo' ? 'garde' : 'gardent'} le Fauteuil !` : `${winners[0].name} ${s.meta.config === 'solo' ? 's’assoit' : 's’assoient'} dans le Fauteuil !`)
    : `${winners[0].name} ${s.meta.config === 'solo' ? 'prend' : 'prennent'} la lumière !`;
  const reignNow = F && !res.shared ? (res.kept ? (s.meta.reign ?? 0) + 1 : 0) : null;
  const compo = app.soiree?.compositions?.[s.meta.composition];
  const winsList = compo ? s.meta.units.map(u => ({ u, n: compo.wins[unitKey(u)] ?? 0 })).filter(x => x.n > 0).sort((a, b) => b.n - a.n) : [];
  const top3 = st.slice(0, 3);
  return h('main', { class: 'screen' },
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, F && !res.shared ? `👑 ${title}` : title),
      res.byTiebreak && !res.shared ? h('p', { class: 'muted' }, 'Vainqueur au départage') : null,
      res.byTieRule ? h('p', { class: 'muted' }, 'Égalité en finale : le champion garde sa place.') : null,
      reignNow ? h('p', {}, `${reignNow} défense${reignNow > 1 ? 's' : ''} réussie${reignNow > 1 ? 's' : ''} d’affilée`) : F && !res.shared ? h('p', { class: 'muted' }, s.meta.config === 'solo' ? 'Nouveau champion : il défendra sa place à la prochaine partie.' : 'Nouveaux champions : ils défendront leur place à la prochaine partie.') : null),
    h('div', { class: 'podium', 'aria-hidden': 'true' }, [top3[1], top3[0], top3[2]].filter(Boolean).map(r => {
      const u = s.meta.units[r.unit];
      return h('div', { class: `step p${r.rank}` }, h('span', { class: 'emblem', style: { color: u.color } }, u.emblem), h('span', { class: 'small' }, u.name), h('div', { class: 'block' }, String(r.score)));
    })),
    h('h3', {}, isDuel(s) ? 'Score de la finale' : 'Classement complet'),
    scoreList(Object.fromEntries(res.winners.map(i => [i, res.shared ? '🏆 ex æquo' : '🏆']))),
    isDuel(s) ? h('section', { class: 'card stack' }, h('h3', {}, F ? 'La partie en détail' : 'Le duel en détail'),
      h('ul', { class: 'list-plain small' }, s.blocks.map(b => h('li', {}, blockLine(s, b))))) : null,
    F ? h('section', { class: 'card stack' }, h('h3', {}, 'Qualifications'),
      h('ol', { class: 'list-plain small' }, [...contendersOf(s)].sort((a, b) => qualifScores(s)[b] - qualifScores(s)[a] || a - b).map(u => h('li', {}, `${s.meta.units[u].name} : ${qualifScores(s)[u]} pts${s.fin.includes(u) ? ' · finaliste' : ''}`))),
      s.meta.champion != null ? h('p', { class: 'small muted' }, `${s.meta.units[s.meta.champion].name} était dans le Fauteuil.`) : null) : null,
    compo ? h('section', { class: 'card stack' },
      h('h3', {}, `Victoires ce soir · ${compositionLabel(s.meta)}`),
      winsList.length ? h('ul', { class: 'list-plain' }, winsList.map(x => h('li', {}, `${x.u.name} : ${x.n}`))) : h('p', { class: 'muted' }, '—'),
      h('p', { class: 'muted small' }, `${compo.games} partie${compo.games > 1 ? 's' : ''} jouée${compo.games > 1 ? 's' : ''} avec cette composition.`)) : null,
    h('div', { class: 'bottom' },
      btn(F && !res.shared ? 'Partie suivante (défense du Fauteuil)' : 'Revanche', () => rematch(), { cls: 'btn btn-primary' }),
      isDuel(s) ? btn('⚔️ Historique des duels', () => go('duelHistory', { back: 'game' }), { cls: 'btn btn-block', repeat: true }) : null,
      btn('📊 La soirée', () => go('stats', { back: 'game' }), { cls: 'btn btn-block', repeat: true }),
      btn('Changer de mode', () => { startDraftFromSoiree(); app.draft.config = s.meta.config; go('mode'); }, { cls: 'btn btn-block', repeat: true }),
      btn('Refaire les équipes', () => { const d = startDraftFromSoiree(); d.config = 'teams'; if (!teamsMatchPeople()) reshuffleTeams(); go('teams'); }, { cls: 'btn btn-block', repeat: true }),
      btn('Accueil', () => go('home'), { cls: 'btn btn-block btn-ghost', repeat: true })));
}

// ---------- Pause ----------
function pauseScreen() {
  stopTimer();
  const g = app.game, s = g.state;
  const st = s.step;
  const hiddenQuestion = ['question', 'aid', 'judge', 'series-paused'].includes(st.name);
  let where = MODES_INFO[s.meta.mode].label;
  if (isRelais(s) && st.s != null) { const x = s.series[st.s]; where += x.tb != null ? ' · départage' : ` · manche ${x.round + 1} · ${s.meta.units[x.unit].name}`; }
  else if (isCommon(s) && st.n != null) where += ` · question ${st.n + 1}/${s.meta.plan.total}`;
  else if (isCommon(s) && st.name.startsWith('sprint')) where += ' · Sprint Vrai/Faux';
  else if (st.turn != null) { const t = s.turns[st.turn]; where += ` · ${isDuel(s) || t.tb ? turnLabel(s, t) : `${roundLabel(s, t.round)} · ${turnLabel(s, t)}`}`; }
  else if (st.name === 'vote') where += ` · vote de la manche ${st.round + 1}`;
  return h('main', { class: 'screen' },
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, '⏸ PAUSE'), h('p', {}, where),
      g.ui.timer?.turn === st.turn && s.meta.timer ? h('p', { class: 'muted' }, `Chrono figé : ${Math.ceil((g.ui.timer.remaining ?? 0) / 1000)} s`) : null,
      hiddenQuestion ? h('p', { class: 'muted' }, 'La question est masquée pendant la pause.') : null,
      h('p', { class: 'muted small' }, 'Partie sauvegardée : rien n’est compté deux fois.')),
    h('div', { class: 'bottom' },
      btn('Reprendre', () => { g.ui.paused = false; app.render(); }, { cls: 'btn btn-primary' }),
      btn('Revenir à l’accueil', () => go('home'), { cls: 'btn btn-block', repeat: true })));
}
