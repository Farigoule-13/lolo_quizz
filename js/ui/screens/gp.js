// Écrans du Grand Pari (questions communes, un seul téléphone, gestes au signal).
import { h, btn, dialog, toast, announce, unitBadge } from '../dom.js';
import { app, persistGame, startSprint, palierDraw, startTiebreak, personName, contestQuestion } from '../../app.js';
import { act, gameBar, scoreList } from './shared.js';
import { computeScores, usableJokers, announceOrder, betCap, activeSprinters, GP } from '../../core/common.js';
import { themeInfo } from '../../questions/bank.js';
import { choiceOrder } from '../../questions/draw.js';
import { sfx, vibrate } from '../../fx/audio.js';

const LEVEL_DOTS = { 1: '●', 2: '●●', 3: '●●●' };
const FINGERS = ['☝', '✌', '3', '4'];
const JOKER_INFO = {
  echo: { icon: '◎', label: 'Écho', target: true, help: 'Si vous vous trompez et que la cible a juste : +1' },
  double: { icon: '×2', label: 'Double', target: false, help: 'Juste : points de base doublés' },
  bouclier: { icon: '⛉', label: 'Bouclier', target: false, help: 'Faux ou passe : la mise est sauvée' },
  vol: { icon: '↶', label: 'Vol', target: true, help: 'Vous juste, la cible fausse : vous lui prenez 1 point' },
};

let timers = [];
export function stopGpTimers() { timers.forEach(t => clearInterval(t)); timers.forEach(t => clearTimeout(t)); timers = []; }

function ui() { const g = app.game; g.ui.gp ??= {}; return g.ui.gp; }
function S() { return app.game.state; }

/** Lecteurs : toutes les personnes, en alternant les unités. */
function readers(s) {
  const lists = s.meta.order.map(u => s.meta.units[u]).map(u => (u.members?.length ? u.members.map(id => ({ name: personName(id) || u.name, unit: s.meta.units.indexOf(u) })) : [{ name: u.name, unit: s.meta.units.indexOf(u) }]));
  const out = [];
  const max = Math.max(...lists.map(l => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}
function readerFor(s, n) { const r = readers(s); return r[n % r.length]; }
function speaker(s, u, n) {
  const unit = s.meta.units[u];
  if (s.meta.config === 'solo' || !unit.members?.length) return unit.name;
  return personName(unit.members[n % unit.members.length]) || unit.name;
}
function handText(s, u) {
  const h0 = s.hands[u];
  return Object.entries(h0).filter(([, k]) => k > 0).map(([t, k]) => `${JOKER_INFO[t].icon} ${JOKER_INFO[t].label}${k > 1 ? ' ×' + k : ''}`).join(' · ') || 'aucun joker';
}
const unitsIdx = (s) => s.meta.units.map((_, u) => u);

export function gpScreen() {
  const s = S();
  switch (s.step.name) {
    case 'gp-bets': return betsScreen();
    case 'gp-read': return readScreen();
    case 'gp-jokers': return jokersScreen();
    case 'gp-grid': return gridScreen();
    case 'gp-correction': return correctionScreen();
    case 'sprint-intro': return sprintIntro();
    case 'sprint-q': return sprintQuestion();
    case 'sprint-reveal': return sprintReveal();
    case 'tiebreak-intro': return tbIntro();
    case 'tb-grid': return tbGrid();
    case 'tb-result': return tbResult();
    default: return h('main', { class: 'screen' }, h('p', {}, `Étape inconnue : ${s.step.name}`));
  }
}

function qHeader(s, n, extra) {
  const qq = s.questions[n];
  const q = app.bank.byId.get(qq.qid);
  const th = themeInfo(app.bank, q?.theme ?? qq.theme);
  const r = readerFor(s, n);
  return [
    gameBar(`M${qq.round + 1} · Q${n + 1}/${s.meta.plan.total}`),
    h('div', { class: 'row' },
      h('span', { class: 'tag' }, `${(s.meta.plan.points ?? GP.points)[qq.round]} pt${(s.meta.plan.points ?? GP.points)[qq.round] > 1 ? 's' : ''}${qq.round === GP.betRound ? ' + mise' : ''}`),
      h('span', { class: 'tag' }, `${th.icon} ${th.label}`),
      h('span', { class: 'tag', 'aria-label': `Niveau ${q?.niveau}` }, LEVEL_DOTS[q?.niveau] ?? ''),
      h('span', { class: 'tag' }, `🎙 Lecteur : ${r.name}`)),
    extra ?? null,
  ];
}

// ---------- Mises (manche 3) ----------
function betsScreen() {
  const s = S(), n = s.step.n, u0 = ui();
  const sc = computeScores(s).scores;
  if (u0.betsFor !== n) { u0.betsFor = n; u0.bets = {}; }
  const qq = s.questions[n];
  const th = themeInfo(app.bank, app.bank.byId.get(qq.qid)?.theme ?? qq.theme);
  const q = app.bank.byId.get(qq.qid);
  return h('main', { class: 'screen' },
    ...qHeader(s, n),
    h('h2', {}, n === s.questions.findIndex(x => x.round === GP.betRound) ? 'LE GRAND PARI commence !' : 'Faites vos jeux…'),
    h('p', {}, `Thème : ${th.icon} ${th.label} · niveau ${LEVEL_DOTS[q?.niveau] ?? ''}. Au signal « MISEZ ! », chacun montre 0 (poing), 1 ou 2 doigts.`),
    h('div', { class: 'stack' }, unitsIdx(s).map(u => {
      const cap = betCap(s, u, sc);
      const max = s.royal[u] ? GP.royalBet : GP.maxBet;
      return h('div', { class: 'card vote-row' },
        h('span', { class: 'label' }, unitBadge(s.meta.units[u], s.royal[u] ? h('span', { class: 'tag' }, '👑') : null), h('span', { class: 'muted small' }, ` ${sc[u]} pt${sc[u] > 1 ? 's' : ''}`)),
        h('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '6px' } }, Array.from({ length: max + 1 }, (_, b) =>
          btn(String(b), () => { u0.bets[u] = b; persistGame(); app.render(); }, { cls: 'btn btn-small', repeat: true, disabled: b > cap, 'aria-pressed': String((u0.bets[u] ?? 0) === b), 'aria-label': `Mise ${b} pour ${s.meta.units[u].name}${b > cap ? ' (au-delà du score)' : ''}` }))));
    })),
    h('p', { class: 'muted small' }, 'Juste : +3 + mise. Faux ou passe : − mise. Rien n’est débité maintenant.'),
    h('div', { class: 'bottom' }, btn('Verrouiller les mises', () => { act({ type: 'BETS_LOCKED', n, bets: { ...u0.bets } }); }, { cls: 'btn btn-primary' })));
}

// ---------- Lecture ----------
function readScreen() {
  const s = S(), n = s.step.n;
  const qq = s.questions[n];
  const q = app.bank.byId.get(qq.qid);
  if (!q) return missing(n);
  const order = choiceOrder(s.meta.seed, q.id);
  return h('main', { class: 'screen' },
    ...qHeader(s, n),
    h('p', { class: 'question-text', id: 'q-text' }, q.question),
    h('ol', { class: 'choices', style: { listStyle: 'none', padding: 0, margin: 0 }, 'aria-labelledby': 'q-text' }, order.map((idx, i) =>
      h('li', { class: 'btn choice', style: { cursor: 'default' } }, h('span', { class: 'num', 'aria-hidden': 'true', 'data-finger': i < 2 ? FINGERS[i] : null }, String(i + 1)), h('span', {}, q.choix[idx])))),
    h('p', { class: 'muted center' }, `${readerFor(s, n).name}, lisez la question et les 4 propositions à voix haute.`),
    h('div', { class: 'bottom' }, btn('J’ai tout lu', () => act({ type: 'READ_DONE', n }), { cls: 'btn btn-primary' })));
}

// ---------- Jokers ----------
function jokersScreen() {
  const s = S(), n = s.step.n, u0 = ui();
  if (u0.jokersFor !== n) { u0.jokersFor = n; u0.jokers = {}; u0.pickTarget = null; }
  const order = announceOrder(s, n);
  const row = (u) => {
    const usable = usableJokers(s, u, n);
    const cur = u0.jokers[u];
    if (!usable.length) return h('div', { class: 'card vote-row' }, h('span', { class: 'label' }, unitBadge(s.meta.units[u])), h('span', { class: 'muted small' }, 'aucun joker utilisable'));
    const choosingTarget = u0.pickTarget?.unit === u;
    return h('div', { class: 'card stack' },
      h('div', { class: 'row' }, unitBadge(s.meta.units[u]), h('span', { class: 'muted small' }, handText(s, u))),
      h('div', { class: 'row' },
        btn('Non', () => { delete u0.jokers[u]; u0.pickTarget = null; persistGame(); app.render(); }, { cls: 'btn btn-small', repeat: true, 'aria-pressed': String(!cur) }),
        usable.map(t => btn(`${JOKER_INFO[t].icon} ${JOKER_INFO[t].label}${cur?.type === t && cur.target != null ? ` → ${s.meta.units[cur.target].emblem ?? ''}${s.meta.units[cur.target].name}` : ''}`, () => {
          if (JOKER_INFO[t].target) { u0.pickTarget = { unit: u, type: t }; } else { u0.jokers[u] = { type: t }; u0.pickTarget = null; }
          persistGame(); app.render();
        }, { cls: 'btn btn-small', repeat: true, 'aria-pressed': String(cur?.type === t), title: JOKER_INFO[t].help }))),
      choosingTarget ? h('div', { class: 'stack' }, h('p', { class: 'small' }, `${JOKER_INFO[u0.pickTarget.type].label} sur qui ?`),
        h('div', { class: 'row' }, unitsIdx(s).filter(x => x !== u).map(x => btn(h('span', {}, h('span', { style: { color: s.meta.units[x].color } }, s.meta.units[x].emblem ?? '●'), ' ', s.meta.units[x].name),
          () => { u0.jokers[u] = { type: u0.pickTarget.type, target: x }; u0.pickTarget = null; persistGame(); app.render(); }, { cls: 'btn btn-small', repeat: true })))) : null);
  };
  return h('main', { class: 'screen' },
    ...qHeader(s, n),
    h('h2', {}, 'JOKERS ?'),
    h('p', {}, 'Chacun annonce à son tour : « Écho sur les Verts ! », « Double ! » ou « Non ». Une seule fois par question.'),
    h('div', { class: 'stack' }, order.map((u, i) => h('div', {}, h('p', { class: 'muted small' }, `${i + 1}.`), row(u)))),
    h('div', { class: 'bottom' }, btn('Valider les jokers', () => {
      const r = act({ type: 'JOKERS_LOCKED', n, jokers: { ...u0.jokers } });
      if (Object.keys(u0.jokers).length) sfx.tap();
    }, { cls: 'btn btn-primary', repeat: true })));
}

// ---------- Réflexion, signal, grille ----------
function gridScreen() {
  const s = S(), n = s.step.n, u0 = ui();
  if (u0.gridFor !== n) { u0.gridFor = n; u0.phase = 'think'; u0.entries = {}; u0.remaining = (s.meta.think ?? 15) * 1000; persistGame(); }
  const qq = s.questions[n];
  const q = app.bank.byId.get(qq.qid);
  if (!q) return missing(n);
  const order = choiceOrder(s.meta.seed, q.id);
  if (u0.phase === 'think') return thinkPhase(s, n, q, order, () => { u0.phase = 'signal'; persistGame(); app.render(); });
  if (u0.phase === 'signal') return signalPhase(() => { u0.phase = 'entry'; persistGame(); app.render(); });
  // Saisie
  const all = unitsIdx(s).every(u => u0.entries[u] !== undefined);
  const rows = unitsIdx(s).map(u => h('div', { class: 'card stack', style: { padding: '10px 12px' } },
    h('div', { class: 'row' }, unitBadge(s.meta.units[u]), s.meta.config === 'teams' ? h('span', { class: 'muted small' }, `porte-parole : ${speaker(s, u, n)}`) : null),
    h('div', { class: 'row', role: 'group', 'aria-label': `Réponse de ${s.meta.units[u].name}`, style: { gap: '4px', flexWrap: 'nowrap' } },
      [0, 1, 2, 3].map(i => btn(String(i + 1), () => { u0.entries[u] = order[i]; persistGame(); app.render(); },
        { cls: 'btn', repeat: true, style: { flex: '1', padding: '0' }, 'aria-pressed': String(u0.entries[u] === order[i]), 'aria-label': `${s.meta.units[u].name} : réponse ${i + 1}` })),
      btn('↷', () => { u0.entries[u] = 'pass'; persistGame(); app.render(); }, { cls: 'btn', repeat: true, style: { flex: '1', padding: '0' }, 'aria-pressed': String(u0.entries[u] === 'pass'), 'aria-label': `${s.meta.units[u].name} : passe` }))));
  const summary = unitsIdx(s).map(u => `${s.meta.units[u].emblem ?? ''}${s.meta.units[u].name} ${u0.entries[u] === undefined ? '…' : u0.entries[u] === 'pass' ? '↷' : order.indexOf(u0.entries[u]) + 1}`).join(' · ');
  return h('main', { class: 'screen' },
    gameBar(`Q${n + 1}/${s.meta.plan.total} · saisie`),
    h('h2', {}, 'Saisissez les choix montrés'),
    h('p', { class: 'muted small' }, 'Vérifiez à voix haute : « Bleus 2, Verts 2… ». La solution reste cachée.'),
    h('div', { class: 'stack' }, rows),
    h('p', { class: 'small', 'aria-live': 'polite' }, summary),
    h('div', { class: 'bottom' }, all
      ? holdButton('Maintenir pour révéler', () => { sfx.reveal(); act({ type: 'GRID_LOCKED', n, answers: { ...u0.entries }, solution: q.solution }); })
      : btn(`Saisie en cours (${Object.keys(u0.entries).length}/${s.meta.units.length})`, () => {}, { cls: 'btn btn-primary', disabled: true })));
}

function thinkPhase(s, n, q, order, done) {
  const u0 = ui();
  const free = !s.meta.think;
  const label = h('span', { style: { fontFamily: 'var(--font-display)', fontSize: 'var(--fs-giant)' } }, free ? '∞' : String(Math.ceil(u0.remaining / 1000)));
  if (!free) {
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now(); u0.remaining = Math.max(0, u0.remaining - (now - last)); last = now;
      const sec = Math.ceil(u0.remaining / 1000);
      if (label.textContent !== String(sec)) { label.textContent = String(sec); if (sec <= 3 && sec > 0) sfx.tick(); persistGame(); }
      if (u0.remaining <= 0) { clearInterval(t); done(); }
    }, 200);
    timers.push(t);
  }
  return h('main', { class: 'screen' },
    gameBar(`Q${n + 1}/${s.meta.plan.total} · réflexion`),
    h('p', { class: 'question-text' }, q.question),
    h('ol', { class: 'list-plain small muted' }, order.map((idx) => h('li', {}, q.choix[idx]))),
    h('div', { class: 'spotlight', role: 'timer', 'aria-label': 'Temps de réflexion' }, label, h('p', {}, 'Concertez-vous… à voix basse !')),
    h('div', { class: 'bottom' }, btn(free ? 'Tout le monde est prêt : signal !' : '⏩ Tout le monde est prêt', () => { stopGpTimers(); done(); }, { cls: free ? 'btn btn-primary' : 'btn btn-block' })));
}

function signalPhase(done) {
  const reduce = app.settings.reduceMotion;
  const box = h('p', { class: 'big', 'aria-live': 'assertive' }, reduce ? 'MONTREZ !' : '3');
  if (!reduce) {
    ['2', '1', 'MONTREZ !'].forEach((txt, i) => timers.push(setTimeout(() => { box.textContent = txt; if (txt === 'MONTREZ !') { sfx.reveal(); vibrate([80, 40, 80]); } else sfx.tick(); }, (i + 1) * 500)));
  } else { sfx.reveal(); vibrate(120); }
  timers.push(setTimeout(done, reduce ? 1200 : 2400));
  return h('main', { class: 'screen', style: { justifyContent: 'center' } },
    h('div', { class: 'spotlight', style: { background: 'radial-gradient(70% 70% at 50% 45%, rgba(255,201,60,.55), transparent 75%)' } },
      box, h('p', {}, '☝ 1 · ✌ 2 · 3 · 4 doigts — ou le poing pour passer'),
      h('p', { class: 'muted small' }, 'Lecteur : tournez l’écran vers la table, puis saisissez.')),
    h('div', { class: 'bottom' }, btn('Saisir maintenant', () => { stopGpTimers(); done(); }, { cls: 'btn btn-block' })));
}

/** Bouton « maintenir pour révéler » (1 s). Au clavier ou avec un lecteur d'écran : confirmation. */
function holdButton(label, onDone) {
  let t = null, fired = false;
  const fill = h('span', { style: { position: 'absolute', inset: '0', width: '0%', background: 'rgba(26,19,0,.25)', transition: 'none', borderRadius: '12px' } });
  const b = h('button', { type: 'button', class: 'btn btn-primary', style: { position: 'relative', overflow: 'hidden' }, 'aria-label': `${label} (ou appuyez sur Entrée puis confirmez)` }, fill, h('span', { style: { position: 'relative' } }, `🎭 ${label}`));
  const start = (e) => {
    if (fired) return; e.preventDefault();
    fill.style.transition = 'width 1s linear'; fill.style.width = '100%';
    t = setTimeout(() => { fired = true; onDone(); }, 1000);
  };
  const cancel = () => { clearTimeout(t); if (!fired) { fill.style.transition = 'none'; fill.style.width = '0%'; } };
  b.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, cancel));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('click', async (e) => {
    if (fired || e.detail !== 0) return; // clic souris/doigt : géré par le maintien
    const ok = await dialog('Révéler la solution ?', 'Toutes les réponses sont saisies.', [{ label: 'Révéler', value: true, cls: 'btn-primary' }, { label: 'Annuler', value: false }]);
    if (ok && !fired) { fired = true; onDone(); }
  });
  return b;
}

// ---------- Correction ----------
function correctionScreen() {
  const s = S(), n = s.step.n, qq = s.questions[n];
  const q = app.bank.byId.get(qq.qid);
  const order = q ? choiceOrder(s.meta.seed, q.id) : [0, 1, 2, 3];
  const { scores: totals, perQuestion } = computeScores(s);
  const pq = perQuestion.find(p => p.n === n);
  const u0 = ui();
  if (u0.announcedQ !== n) {
    u0.announcedQ = n; persistGame();
    announce(`Réponse ${order.indexOf(qq.solution) + 1} : ${q?.choix[qq.solution] ?? ''}`);
  }
  const ansLabel = (a) => (a === 'pass' ? '↷ Passe' : `${order.indexOf(a) + 1} · ${q?.choix[a] ?? ''}`);
  const name = (u) => s.meta.units[u].name;
  const effects = (u) => {
    const d = pq.details[u], e = [];
    if (d.joker === 'double') e.push(d.ok ? '×2 Double' : '×2 Double perdu');
    if (d.joker === 'echo') e.push(d.echo ? `◎ Écho sur ${name(d.target)} : +1` : `◎ Écho sur ${name(d.target)} : sans effet`);
    if (d.joker === 'bouclier') e.push(d.saved ? `⛉ Bouclier : mise de ${d.saved} sauvée` : '⛉ Bouclier : sans effet');
    if (d.joker === 'vol') e.push(d.vol ? `↶ Vol sur ${name(d.target)} : +1` : `↶ Vol sur ${name(d.target)} : sans effet`);
    if (d.volSubi) e.push(`↶ Volé : −${d.volSubi}`);
    if (d.bet > 0) e.push(`mise +${d.bet}`);
    if (d.bet < 0) e.push(`mise envolée ${d.bet}`);
    return e.join(' · ');
  };
  const last = qq.corrections[qq.corrections.length - 1];
  const isLastOfRound = !s.questions[n + 1] || s.questions[n + 1].round !== qq.round;
  return h('main', { class: 'screen' },
    gameBar(`Q${n + 1}/${s.meta.plan.total} · correction`),
    h('section', { class: 'card card-2 reveal stack' },
      h('p', { class: 'muted small' }, q?.question ?? ''),
      h('p', { class: 'question-text' }, `Réponse ${order.indexOf(qq.solution) + 1} : ${q?.choix[qq.solution] ?? '?'}`),
      q?.explication ? h('p', {}, q.explication) : null),
    last ? h('div', { class: 'banner', role: 'status' }, `Correction : ${name(last.unit)} ${last.from === 'pass' ? '↷' : order.indexOf(last.from) + 1} → ${last.to === 'pass' ? '↷' : order.indexOf(last.to) + 1}`) : null,
    h('ul', { class: 'scores' }, unitsIdx(s).map(u => {
      const d = pq.details[u];
      const v = d.ok ? { t: '✓ Juste', c: 'var(--ok)' } : d.pass ? { t: '↷ Passe', c: 'var(--pass)' } : { t: '✗ Raté', c: 'var(--ko)' };
      const delta = pq.deltas[u];
      return h('li', { style: { flexWrap: 'wrap' } },
        unitBadge(s.meta.units[u]),
        h('span', { class: 'small', style: { color: v.c, fontWeight: 700 } }, v.t),
        h('span', { class: 'pts' }, `${delta > 0 ? '+' : ''}${delta} → ${totals[u]}`),
        h('span', { class: 'small muted', style: { width: '100%' } }, `${ansLabel(qq.answers[u])}${effects(u) ? ' · ' + effects(u) : ''}`));
    })),
    isLastOfRound ? h('section', { class: 'stack' }, h('h3', {}, `Classement — fin de la manche ${qq.round + 1}`), scoreList()) : null,
    h('div', { class: 'bottom' },
      btn(n + 1 >= s.meta.plan.total ? 'Résultats' : 'Question suivante', () => act({ type: 'NEXT_Q', n }), { cls: 'btn btn-primary' }),
      h('div', { class: 'row', style: { justifyContent: 'center' } },
        btn('✎ Corriger une saisie', () => correctEntry(s, n, order), { cls: 'btn btn-small', repeat: true }),
        q ? btn('⚑ Contester', async () => {
          const yes = await dialog('Contester cette question ?', 'Elle ne sera plus posée sur ce téléphone. Les points de cette question restent acquis.', [{ label: 'Oui, la retirer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
          if (yes) { await contestQuestion(q.id); toast('Question retirée de ce téléphone'); }
        }, { cls: 'btn btn-small btn-ghost', repeat: true }) : null)));
}

async function correctEntry(s, n, order) {
  const unit = await dialog('Quelle saisie corriger ?', 'La correction sera affichée à toute la table.', [...unitsIdx(s).map(u => ({ label: s.meta.units[u].name, value: u })), { label: 'Annuler', value: null }]);
  if (unit == null) return;
  const to = await dialog(`Réponse montrée par ${s.meta.units[unit].name}`, '', [...[0, 1, 2, 3].map(i => ({ label: `${i + 1}`, value: order[i] })), { label: '↷ Passe', value: 'pass' }, { label: 'Annuler', value: null }]);
  if (to == null) return;
  if (act({ type: 'ANSWER_CORRECTED', n, unit, to }) !== false) toast(`Correction : ${s.meta.units[unit].name} → ${to === 'pass' ? 'passe' : order.indexOf(to) + 1}`);
}

function missing(n) {
  return h('main', { class: 'screen' }, gameBar(),
    h('div', { class: 'banner danger' }, h('p', {}, 'Cette question n’est plus dans la banque (paquet supprimé ou question contestée). Elle compte comme passée pour tous.')),
    h('div', { class: 'bottom' }, btn('Continuer', () => {
      const s = S();
      const all = Object.fromEntries(unitsIdx(s).map(u => [u, 'pass']));
      if (s.step.name === 'gp-read') act({ type: 'READ_DONE', n });
      else act({ type: 'GRID_LOCKED', n, answers: all, solution: 0 });
    }, { cls: 'btn btn-primary', repeat: true })));
}

// ---------- Sprint Vrai/Faux ----------
function sprintIntro() {
  const s = S();
  return h('main', { class: 'screen' },
    gameBar('Sprint'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'SPRINT VRAI/FAUX'), h('p', {}, `${GP.sprintMax} affirmations au plus. Enchaînez les bonnes réponses !`)),
    h('ul', { class: 'list-plain' },
      h('li', {}, 'Au signal : 👍 pouce levé = Vrai, 👎 pouce baissé = Faux, poing = passe.'),
      h('li', {}, '3 bonnes réponses d’affilée : un joker surprise.'),
      h('li', {}, '5 d’affilée : un joker au choix et la 👑 Mise royale (mises jusqu’à 3 pendant toute la manche).'),
      h('li', {}, 'Une erreur ou une passe remet la série à zéro. Le Sprint ne rapporte pas de points.')),
    h('div', { class: 'bottom' }, btn('Lancer le Sprint', () => { startSprint(); app.render(); }, { cls: 'btn btn-primary' })));
}

function streakBar(k) { return h('span', { 'aria-label': `série de ${k}`, style: { letterSpacing: '2px' } }, '▮'.repeat(Math.min(k, 5)) + '▯'.repeat(Math.max(0, 5 - k))); }

function sprintQuestion() {
  const s = S(), k = s.step.k, u0 = ui(), sp = s.sprint;
  if (u0.sprintFor !== k) { u0.sprintFor = k; u0.sPhase = 'think'; u0.sEntries = {}; u0.remaining = s.meta.think ? 8000 : 0; persistGame(); }
  const q = app.bank.byId.get(sp.ids[k]);
  const active = activeSprinters(s);
  const header = [gameBar(`Sprint · ${k + 1}/${sp.ids.length}`), h('p', { class: 'question-text', style: { textAlign: 'center' } }, `« ${q?.affirmation ?? '?'} »`)];
  if (u0.sPhase === 'think') {
    const label = h('span', { style: { fontFamily: 'var(--font-display)', fontSize: '2.5rem' } }, s.meta.think ? '8' : '∞');
    if (s.meta.think) {
      let last = performance.now();
      const t = setInterval(() => { const now = performance.now(); u0.remaining = Math.max(0, u0.remaining - (now - last)); last = now; label.textContent = String(Math.ceil(u0.remaining / 1000)); if (u0.remaining <= 0) { clearInterval(t); u0.sPhase = 'signal'; persistGame(); app.render(); } }, 200);
      timers.push(t);
    }
    return h('main', { class: 'screen' }, ...header, h('div', { class: 'spotlight' }, label, h('p', {}, `Lecteur : ${readers(s)[k % readers(s).length].name}`)),
      h('ul', { class: 'scores' }, unitsIdx(s).map(u => h('li', {}, unitBadge(s.meta.units[u]), sp.done[u] ? h('span', { class: 'tag' }, '✓ série de 5') : streakBar(sp.streak[u])))),
      h('div', { class: 'bottom' }, btn('Signal !', () => { stopGpTimers(); u0.sPhase = 'signal'; persistGame(); app.render(); }, { cls: 'btn btn-primary' })));
  }
  if (u0.sPhase === 'signal') return signalPhase(() => { u0.sPhase = 'entry'; persistGame(); app.render(); });
  const all = active.every(u => u0.sEntries[u] !== undefined);
  return h('main', { class: 'screen' }, ...header,
    h('div', { class: 'stack' }, active.map(u => h('div', { class: 'card stack', style: { padding: '10px 12px' } },
      h('div', { class: 'row' }, unitBadge(s.meta.units[u]), streakBar(sp.streak[u])),
      h('div', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } },
        [[true, '👍 Vrai'], [false, '👎 Faux'], ['pass', '↷']].map(([v, l]) => btn(l, () => { u0.sEntries[u] = v; persistGame(); app.render(); },
          { cls: 'btn', repeat: true, style: { flex: v === 'pass' ? '0.6' : '1' }, 'aria-pressed': String(u0.sEntries[u] === v), 'aria-label': `${s.meta.units[u].name} : ${v === 'pass' ? 'passe' : v ? 'vrai' : 'faux'}` })))))),
    h('div', { class: 'bottom' }, all
      ? btn('Révéler', () => {
          const draws = {};
          for (const u of active) if (u0.sEntries[u] === q.solution && sp.streak[u] + 1 >= GP.palierRandom && !sp.paliers[u][3]) draws[u] = palierDraw(s, u, k);
          sfx.reveal();
          act({ type: 'SPRINT_LOCKED', k, answers: { ...u0.sEntries }, solution: q.solution, draws });
        }, { cls: 'btn btn-primary' })
      : btn(`Saisie (${Object.keys(u0.sEntries).length}/${active.length})`, () => {}, { cls: 'btn btn-primary', disabled: true })));
}

function sprintReveal() {
  const s = S(), k = s.step.k, sp = s.sprint;
  const row = sp.rows[sp.rows.length - 1];
  const q = app.bank.byId.get(sp.ids[k]);
  const lastOne = k + 1 >= sp.ids.length || sp.done.every(Boolean);
  const name = (u) => s.meta.units[u].name;
  return h('main', { class: 'screen' },
    gameBar(`Sprint · ${k + 1}/${sp.ids.length}`),
    h('p', { class: `verdict ${row.solution ? 'ok' : 'ko'} reveal` }, row.solution ? '👍 VRAI' : '👎 FAUX'),
    h('section', { class: 'card stack' }, h('p', { class: 'muted small' }, `« ${q?.affirmation ?? ''} »`), q?.explication ? h('p', {}, q.explication) : null),
    h('ul', { class: 'scores' }, unitsIdx(s).map(u => {
      const a = row.answers[u];
      const res = a === undefined ? h('span', { class: 'tag' }, '✓ fini') : a === row.solution ? h('span', { style: { color: 'var(--ok)', fontWeight: 700 } }, '✓') : h('span', { style: { color: 'var(--ko)', fontWeight: 700 } }, a === 'pass' ? '↷ série cassée' : '✗ série cassée');
      return h('li', {}, unitBadge(s.meta.units[u]), res, h('span', { class: 'pts' }, sp.done[u] && a === undefined ? '' : streakBar(sp.streak[u])));
    })),
    row.events.length ? h('section', { class: 'stack' }, row.events.map(e => e.palier === 3
      ? h('div', { class: 'banner' }, `${name(e.unit)} : 3 d’affilée ! Joker surprise : ${JOKER_INFO[e.joker].icon} ${JOKER_INFO[e.joker].label}`)
      : h('div', { class: 'banner' }, `${name(e.unit)} : 5 d’affilée ! 👑 Mise royale${sp.pending.includes(e.unit) ? ' — choisissez un joker :' : ` + ${JOKER_INFO[sp.paliers[e.unit][5].joker].label}`}`,
          sp.pending.includes(e.unit) ? h('div', { class: 'row', style: { marginTop: '8px' } }, Object.keys(JOKER_INFO).map(t => btn(`${JOKER_INFO[t].icon} ${JOKER_INFO[t].label}`, () => act({ type: 'SPRINT_CHOICE', unit: e.unit, joker: t }), { cls: 'btn btn-small', title: JOKER_INFO[t].help }))) : null))) : null,
    h('div', { class: 'bottom' }, btn(lastOne ? 'Fin du Sprint : reprendre le jeu' : 'Affirmation suivante', () => act({ type: 'SPRINT_NEXT', k }), { cls: 'btn btn-primary', disabled: sp.pending.length > 0, repeat: true })));
}

// ---------- Départage (question commune aux ex æquo) ----------
function tbReader(s, units) {
  const other = readers(s).find(r => !units.includes(r.unit));
  return other?.name ?? readers(s)[0].name;
}
function tbIntro() {
  const s = S(), st = s.step;
  return h('main', { class: 'screen' },
    gameBar('Départage'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'ÉGALITÉ !'), h('p', {}, `Départage, question ${st.series + 1}/3, commune aux ex æquo, sans mise ni joker.`)),
    h('div', { class: 'stack' }, st.units.map(u => unitBadge(s.meta.units[u]))),
    h('p', { class: 'muted' }, `Lecteur conseillé : ${tbReader(s, st.units)}. Ceux qui trouvent restent en lice ; après trois questions, victoire partagée.`),
    h('div', { class: 'bottom' }, btn('Lancer la question', () => { startTiebreak(); app.render(); }, { cls: 'btn btn-primary' })));
}
function tbGrid() {
  const s = S(), st = s.step, u0 = ui();
  const row = s.tiebreak.rows[s.tiebreak.rows.length - 1];
  const q = app.bank.byId.get(row.qid);
  if (u0.tbFor !== st.series) { u0.tbFor = st.series; u0.tbEntries = {}; }
  const order = q ? choiceOrder(s.meta.seed, q.id) : [0, 1, 2, 3];
  const all = st.units.every(u => u0.tbEntries[u] !== undefined);
  return h('main', { class: 'screen' },
    gameBar(`Départage · ${st.series + 1}/3`),
    h('p', { class: 'question-text' }, q?.question ?? '?'),
    h('ol', { class: 'list-plain' }, order.map(idx => h('li', {}, q?.choix[idx] ?? ''))),
    h('p', { class: 'muted small' }, 'Lisez, comptez 15 secondes, puis « MONTREZ ! » et saisissez.'),
    h('div', { class: 'stack' }, st.units.map(u => h('div', { class: 'card stack', style: { padding: '10px 12px' } }, unitBadge(s.meta.units[u]),
      h('div', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } }, [0, 1, 2, 3].map(i => btn(String(i + 1), () => { u0.tbEntries[u] = order[i]; persistGame(); app.render(); }, { cls: 'btn', repeat: true, style: { flex: '1' }, 'aria-pressed': String(u0.tbEntries[u] === order[i]) })),
        btn('↷', () => { u0.tbEntries[u] = 'pass'; persistGame(); app.render(); }, { cls: 'btn', repeat: true, style: { flex: '1' }, 'aria-pressed': String(u0.tbEntries[u] === 'pass') }))))),
    h('div', { class: 'bottom' }, all ? holdButton('Maintenir pour révéler', () => act({ type: 'TB_LOCKED', series: st.series, answers: { ...u0.tbEntries }, solution: q?.solution ?? 0 })) : btn('Saisie en cours', () => {}, { cls: 'btn btn-primary', disabled: true })));
}
function tbResult() {
  const s = S(), st = s.step;
  const row = s.tiebreak.rows[s.tiebreak.rows.length - 1];
  const q = app.bank.byId.get(row.qid);
  const order = q ? choiceOrder(s.meta.seed, q.id) : [0, 1, 2, 3];
  return h('main', { class: 'screen' },
    gameBar('Départage'),
    h('section', { class: 'card card-2 reveal stack' }, h('p', { class: 'question-text' }, `Réponse ${order.indexOf(row.solution) + 1} : ${q?.choix[row.solution] ?? '?'}`), q?.explication ? h('p', {}, q.explication) : null),
    h('ul', { class: 'scores' }, row.units.map(u => h('li', {}, unitBadge(s.meta.units[u]), row.right.includes(u) ? h('span', { style: { color: 'var(--ok)', fontWeight: 700 } }, '✓ Juste') : h('span', { style: { color: 'var(--ko)', fontWeight: 700 } }, row.answers[u] === 'pass' ? '↷ Passe' : '✗ Raté')))),
    h('p', {}, row.right.length === 1 ? `${s.meta.units[row.right[0]].name} remporte le départage !` : row.right.length ? 'Plusieurs ont trouvé : on continue avec eux.' : 'Personne n’a trouvé : on continue.'),
    h('div', { class: 'bottom' }, btn('Continuer', () => act({ type: 'TB_NEXT', series: st.series }), { cls: 'btn btn-primary' })));
}
