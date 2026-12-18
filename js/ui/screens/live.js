// Écrans des pupitres de « Tous en scène » : rejoindre, salon d'attente, vote, jokers, questions,
// rapidité, buzzer, révélation, Loges, départage, podium. Tout est piloté par la vue envoyée par le service.
import { h, btn, dialog, toast, announce, unitBadge } from '../dom.js';
import { app, go } from '../../app.js';
import { LIVE, DIFFICULTIES } from '../../config.js';
import { sendLive, serverNow, closeLive, joinLive, salonLink, liveBase } from '../../live/session.js';
import { salonSummary } from '../../live/client.js';
import { themeInfo } from '../../questions/bank.js';
import qrcode from '../../vendor/qrcode.js';

const JOKERS = {
  reduction: { icon: '½', label: 'Réduction', target: false, help: 'Il ne vous reste que deux propositions, dont la bonne.' },
  double: { icon: '×2', label: 'Double', target: false, help: 'Vos points de la question sont doublés.' },
  blocage: { icon: '⛔', label: 'Blocage', target: true, help: 'L’équipe visée ne peut pas répondre à cette question.' },
  vol: { icon: '↶', label: 'Vol', target: true, help: 'Vous prenez les points gagnés par l’équipe visée.' },
};
const TYPE_LABEL = { date: '📅 une date', nombre: '🔢 un nombre', lieu: '📍 un lieu', personne: '👤 une personne', titre: '🎬 un titre', mot: '🔤 un mot', autre: '❓ autre' };
const LEVEL_DOTS = { 1: '● facile', 2: '●● moyen', 3: '●●● difficile' };
const ROUND_LABEL = ['Manche 1 · 1 point', 'Manche 2 · 2 points + rapidité', 'Manche 3 · buzzer, 3 points'];

let timers = [];
export function stopLiveTimers() { timers.forEach(clearInterval); timers = []; }

const L = () => app.live;
const V = () => app.live?.view;
const unitOf = (v, u) => v.units[u];
const uname = (v, u) => `${v.units[u]?.emblem ?? ''} ${v.units[u]?.name ?? '?'}`.trim();

// ---------- Rejoindre ----------
export function joinScreen() {
  const base = liveBase();
  const initial = (app.params.code ?? '').toUpperCase();
  const input = h('input', { class: 'input', value: initial, maxlength: '4', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', 'aria-label': 'Code du salon', style: { fontSize: '2rem', textAlign: 'center', letterSpacing: '.3em', fontFamily: 'var(--font-display)' },
    oninput: (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); },
    onkeydown: (e) => { if (e.key === 'Enter') go_(); } });
  const msg = h('p', { class: 'warn', 'aria-live': 'polite' });
  async function go_() {
    const code = input.value;
    if (!/^[A-Z]{4}$/.test(code)) { msg.textContent = 'Le code compte 4 lettres.'; return; }
    msg.textContent = 'Recherche du salon…';
    try {
      const sum = await salonSummary(base, code);
      if (!sum.exists) { msg.textContent = 'Aucun salon avec ce code. Vérifiez sur le téléphone de l’hôte.'; return; }
    } catch { msg.textContent = 'Service injoignable. Vérifiez la connexion Internet.'; return; }
    await joinLive(code);
    go('live');
  }
  if (initial.length === 4 && app.params.auto) { app.params.auto = false; setTimeout(go_, 0); }
  return h('main', { class: 'screen' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, btn('←', () => go('home'), { cls: 'iconbtn', repeat: true, 'aria-label': 'Retour' }), h('h2', { class: 'grow' }, '🎭 Rejoindre un salon')),
    !base ? h('div', { class: 'banner danger', role: 'alert' }, h('p', {}, 'Le service de Tous en scène n’est pas configuré sur ce téléphone. Ouvrez le lien ou le QR code de l’hôte, ou saisissez l’adresse dans Réglages.')) : null,
    h('p', {}, 'Saisissez le code affiché sur le téléphone de l’hôte, ou scannez son QR code avec l’appareil photo.'),
    input, msg,
    h('div', { class: 'bottom' }, btn('Rejoindre', go_, { cls: 'btn btn-primary', repeat: true, disabled: !base })));
}

// ---------- Aiguillage ----------
export function liveScreen() {
  const l = L();
  if (!l) return h('main', { class: 'screen' }, h('h2', {}, 'Aucun salon'), btn('Accueil', () => go('home'), { cls: 'btn btn-primary' }));
  const v = l.view;
  if (!v) return frame(null, h('div', { class: 'spotlight' }, h('p', { class: 'big' }, l.code), h('p', {}, l.status === 'gone' ? 'Ce salon a expiré.' : 'Connexion au salon…')));
  if (l.status === 'gone') return frame(v, h('div', { class: 'spotlight' }, h('p', {}, 'Ce salon a expiré (6 h sans activité).')), btn('Accueil', leave, { cls: 'btn btn-primary' }));
  if (v.mySeat < 0 && v.phase !== 'lobby') return frame(v, h('div', { class: 'card stack' }, h('h2', {}, 'Partie déjà commencée'), h('p', {}, 'Tous les pupitres sont pris. Si ce téléphone était un pupitre, il a perdu son jeton : rouvrez le salon depuis le même navigateur.')), scores(v));
  const body = (() => {
    switch (v.phase) {
      case 'lobby': return lobby(v);
      case 'vote-proposals': case 'await-questions': return waiting(v, v.phase === 'vote-proposals' ? 'Préparation du vote…' : `Thème retenu : ${themeLabel(v.awaitTheme)}. Tirage des questions…`);
      case 'vote': return vote(v);
      case 'joker': return jokerPhase(v);
      case 'question': return question(v);
      case 'buzz': case 'buzz-hold': return buzz(v, false);
      case 'reveal': return reveal(v);
      case 'loges': case 'loges-done': return loges(v);
      case 'tb-await': return waiting(v, `Égalité en tête : départage au buzzer entre ${v.tiebreak.units.map(u => uname(v, u)).join(' et ')}.`);
      case 'tb-buzz': case 'tb-hold': return buzz(v, true);
      case 'tb-reveal': return tbReveal(v);
      case 'podium': return podium(v);
      default: return h('p', {}, `Étape inconnue : ${v.phase}`);
    }
  })();
  return frame(v, body);
}

function frame(v, ...content) {
  const l = L();
  const mine = v && v.mySeat >= 0 ? unitOf(v, v.mySeat) : null;
  const status = l?.status === 'open' ? null : h('div', { class: 'banner danger', role: 'status' }, l?.status === 'gone' ? 'Salon expiré.' : 'Connexion perdue… reconnexion automatique.');
  const err = l?.lastError && Date.now() - l.lastError.at < 6000 ? h('div', { class: 'banner', role: 'alert' }, `⚠ ${l.lastError.text}`) : null;
  return h('main', { class: 'screen live' + (v?.paused ? ' is-paused' : '') },
    h('div', { class: 'gamebar' },
      h('span', { class: 'grow' }, '🎭 ', h('strong', {}, l?.code ?? ''), mine ? h('span', {}, ' · ', h('span', { style: { color: mine.color } }, mine.emblem), ` ${mine.name}`) : null,
        v && v.n >= 0 && !['lobby', 'podium'].includes(v.phase) ? ` · Q${Math.min(v.n + 1, v.plan.total)}/${v.plan.total}` : ''),
      v && v.mySeat >= 0 && v.phase !== 'lobby' ? h('span', { class: 'tag', 'aria-label': `Votre score : ${v.scores[v.mySeat]} points` }, `${v.scores[v.mySeat]} pt${Math.abs(v.scores[v.mySeat]) > 1 ? 's' : ''}`) : null,
      btn('⌂', leaveAsk, { cls: 'iconbtn', repeat: true, 'aria-label': 'Quitter le salon' })),
    status, err,
    v?.paused ? pauseBanner(v) : null,
    ...content);
}

function pauseBanner(v) {
  const iAmHost = v.mySeat === v.host;
  return h('div', { class: 'card stack', role: 'alert', style: { borderColor: 'var(--spot)' } },
    h('h2', {}, '⏸ Pause'),
    h('p', {}, v.paused.reason === 'hote' ? 'Le pupitre de l’hôte s’est déconnecté. Le chrono est arrêté.' : 'Partie en pause.'),
    iAmHost ? h('p', { class: 'small' }, 'Vous êtes maintenant l’hôte. Reprenez quand tout le monde est prêt.') : h('p', { class: 'small muted' }, `Nouvel hôte : ${uname(v, v.host)}.`),
    iAmHost ? btn('▶ Reprendre', () => sendLive({ type: 'resume' }), { cls: 'btn btn-primary' }) : null);
}

async function leaveAsk() {
  const v = V();
  const playing = v && !['lobby', 'podium'].includes(v.phase) && v.mySeat >= 0;
  const ok = await dialog('Quitter le salon ?', playing ? 'Votre pupitre sera déconnecté : sans lui, votre équipe marque 0 aux questions suivantes. Vous pourrez revenir depuis l’accueil.' : 'Vous pourrez revenir depuis l’accueil tant que le salon existe.', [{ label: 'Quitter', value: true, cls: 'btn-danger' }, { label: 'Rester', value: false, cls: 'btn-primary' }]);
  if (ok) { closeLive({ forget: false }); go('home'); }
}
function leave() { closeLive(); go('home'); }

function themeLabel(id) { if (!id) return ''; const t = themeInfo(app.bank, id); return `${t.icon} ${t.label}`; }

/** Chrono : barre + secondes restantes, recalculées sur l'horloge du serveur. */
function countdown(deadline, totalMs, label = 'Temps restant') {
  if (!deadline) return null;
  const fill = h('span', { class: 'fill' });
  const txt = h('span', { 'aria-hidden': 'true' });
  const el = h('div', { class: 'timer', role: 'timer', 'aria-label': label }, h('span', { class: 'bar' }, fill), txt);
  const upd = () => {
    const ms = Math.max(0, deadline - serverNow());
    fill.style.width = `${Math.min(100, (ms / totalMs) * 100)}%`;
    txt.textContent = `${Math.ceil(ms / 1000)} s`;
  };
  upd(); timers.push(setInterval(upd, 250));
  return el;
}

function scores(v, highlight) {
  return h('ol', { class: 'scores', 'aria-label': 'Classement' }, v.ranking.map(r => h('li', { class: (r.rank === 1 && r.score > 0 ? 'lead' : '') + (r.unit === v.mySeat ? ' me' : '') },
    h('span', { class: 'rank' }, String(r.rank)), unitBadge(unitOf(v, r.unit), r.unit === v.mySeat ? h('span', { class: 'small muted' }, ' (vous)') : null),
    highlight?.[r.unit] ? h('span', { class: 'tag' }, highlight[r.unit]) : null,
    h('span', { class: 'pts' }, String(r.score)))));
}

function waiting(v, text) {
  return [h('div', { class: 'spotlight' }, h('p', { class: 'question-text' }, text), h('p', { class: 'muted small' }, 'Ça arrive…')), scores(v)];
}

// ---------- Salon d'attente ----------
function lobby(v) {
  const link = location.protocol === 'file:' ? null : salonLink(v.code);
  const iAmHost = v.mySeat >= 0 && v.mySeat === v.host;
  const allTaken = v.seats.every(s => s.taken);
  return [
    h('div', { class: 'spotlight stack' },
      h('p', { class: 'muted small' }, 'Code du salon'),
      h('p', { class: 'big', style: { letterSpacing: '.25em' } }, v.code),
      link ? qrSvg(link) : null,
      h('p', { class: 'small muted' }, link ? 'Scannez avec l’appareil photo, ou ouvrez Quiz Party → Rejoindre un salon.' : 'Sur les autres téléphones : Quiz Party → Rejoindre un salon, puis ce code.'),
      link && navigator.share ? btn('Partager le lien', () => navigator.share({ title: 'Quiz Party', text: `Salon ${v.code}`, url: link }).catch(() => {}), { cls: 'btn btn-small', repeat: true }) : null),
    h('h3', {}, v.mySeat < 0 ? 'Choisissez votre pupitre' : 'Pupitres'),
    h('div', { class: 'stack' }, v.units.map((u, i) => {
      const s = v.seats[i], mine = i === v.mySeat;
      const state = mine ? '✓ ce téléphone' : s.taken ? (s.connected ? '✓ prêt' : '… déconnecté') : 'libre';
      return h('button', { type: 'button', class: 'card selectable' + (mine ? ' selected' : ''), disabled: s.taken && !mine, 'aria-pressed': String(mine),
        onclick: () => { if (!mine) sendLive({ type: 'join', unit: i }); } },
        h('div', { class: 'row' }, unitBadge(u), h('span', { class: 'grow' }), h('span', { class: 'small ' + (s.taken ? '' : 'muted') }, state)),
        u.members?.length && !(u.members.length === 1 && u.members[0] === u.name) ? h('p', { class: 'small muted' }, u.members.join(', ')) : null,
        i === v.host && s.taken ? h('p', { class: 'small muted' }, '★ hôte') : null);
    })),
    h('div', { class: 'bottom' },
      iAmHost ? btn(allTaken ? 'Lever le rideau !' : `En attente des pupitres (${v.seats.filter(s => s.taken).length}/${v.seats.length})`, () => sendLive({ type: 'start' }), { cls: 'btn btn-primary', repeat: true, disabled: !allTaken })
        : h('p', { class: 'muted small', style: { textAlign: 'center' } }, v.mySeat < 0 ? 'Touchez votre équipe.' : 'L’hôte lancera la partie quand tous les pupitres seront prêts.')),
  ];
}

function qrSvg(text) {
  try {
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(), m = 2, size = n + m * 2;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('class', 'qr'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code du salon');
    const bg = document.createElementNS(ns, 'rect'); bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', '#fff'); svg.append(bg);
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); path.setAttribute('fill', '#000'); svg.append(path);
    return svg;
  } catch { return null; }
}

// ---------- Vote ----------
function vote(v) {
  const mine = v.vote?.myVote;
  return [
    h('p', { class: 'muted small' }, `Manche ${v.round + 1} sur ${v.plan.rounds}`),
    h('h2', {}, 'Votez pour le thème'),
    countdown(v.deadline, 30000, 'Temps de vote restant'),
    h('div', { class: 'choices' }, v.vote.proposals.map(p => btn(`${p.icon} ${p.label}`, () => sendLive({ type: 'vote', theme: p.id }),
      { cls: 'btn choice' + (mine === p.id ? ' picked' : ''), repeat: true, 'aria-pressed': String(mine === p.id), disabled: v.mySeat < 0 }))),
    h('p', { class: 'small muted', 'aria-live': 'polite' }, `${v.vote.voted.length}/${v.units.length} pupitres ont voté.${mine ? ' Vous pouvez changer d’avis jusqu’à la fin.' : ''} En cas d’égalité : tirage au sort.`),
  ];
}

// ---------- Joker ? ----------
function hintCard(v) {
  const hi = v.hint;
  return h('div', { class: 'card stack' },
    h('p', { class: 'muted small' }, ROUND_LABEL[hi.round]),
    h('div', { class: 'row' },
      h('span', { class: 'tag' }, themeLabel(hi.theme)),
      hi.sousTheme ? h('span', { class: 'tag' }, hi.sousTheme) : null,
      h('span', { class: 'tag' }, LEVEL_DOTS[hi.niveau] ?? ''),
      h('span', { class: 'tag' }, `Réponse : ${TYPE_LABEL[hi.typeReponse] ?? TYPE_LABEL.autre}`)));
}

function jokerPhase(v) {
  const ui = L().ui;
  if (ui.jokerFor !== v.n) { ui.jokerFor = v.n; ui.pick = null; }
  const mine = v.joker.mine;
  const hand = v.hand ?? {};
  const others = v.units.map((_, i) => i).filter(i => i !== v.mySeat);
  const chosen = mine !== null && mine !== undefined;
  return [
    h('h2', {}, 'JOKER ?'),
    hintCard(v),
    countdown(v.deadline, 10000, 'Temps pour choisir un joker'),
    chosen ? h('div', { class: 'spotlight' }, h('p', { class: 'question-text' }, mine.type ? `${JOKERS[mine.type].icon} ${JOKERS[mine.type].label}${mine.target != null ? ` sur ${uname(v, mine.target)}` : ''}` : 'Pas de joker'), h('p', { class: 'muted small' }, 'Choix envoyé. Il reste secret jusqu’à la question.'))
      : h('div', { class: 'stack' },
        h('div', { class: 'joker-grid' }, Object.entries(JOKERS).map(([id, j]) => btn(h('span', { class: 'stack', style: { gap: '2px' } }, h('span', { class: 'jk-icon', 'aria-hidden': 'true' }, j.icon), h('span', {}, `${j.label} ×${hand[id] ?? 0}`)), () => {
          if (j.target) { ui.pick = id; app.render(); } else sendLive({ type: 'joker', joker: { type: id } });
        }, { cls: 'btn joker' + (ui.pick === id ? ' picked' : ''), repeat: true, disabled: !(hand[id] > 0), title: j.help, 'aria-label': `${j.label}, ${hand[id] ?? 0} en main. ${j.help}` }))),
        ui.pick ? h('div', { class: 'card stack' }, h('p', {}, `${JOKERS[ui.pick].label} sur quelle équipe ?`),
          h('div', { class: 'row' }, others.map(u => btn(uname(v, u), () => sendLive({ type: 'joker', joker: { type: ui.pick, target: u } }), { cls: 'btn btn-small', repeat: true }))),
          btn('Annuler', () => { ui.pick = null; app.render(); }, { cls: 'btn btn-small btn-ghost', repeat: true })) : null,
        btn('Pas de joker', () => sendLive({ type: 'joker', joker: null }), { cls: 'btn btn-block', repeat: true })),
    h('p', { class: 'small muted', 'aria-live': 'polite' }, `${v.joker.chosen.length}/${v.seats.filter(s => s.connected).length} pupitres ont choisi.`),
  ];
}

// ---------- Questions (manches 1 et 2, buzz simultané) ----------
function questionHead(v, label) {
  return [
    h('div', { class: 'row' }, h('span', { class: 'tag' }, label), h('span', { class: 'tag' }, themeLabel(v.hint.theme))),
    h('p', { class: 'question-text' }, v.question.question),
  ];
}

function myJokerBanner(v) {
  const n = v.n, refunded = null; // les remboursements sont expliqués à la révélation
  if (v.mine?.blockedBy != null) return h('div', { class: 'banner danger', role: 'alert' }, `⛔ ${uname(v, v.mine.blockedBy)} vous bloque : pas de réponse pour cette question.`);
  if (v.mine?.reduction) return h('div', { class: 'banner' }, '½ Réduction : il vous reste deux propositions.');
  return refunded;
}

function question(v) {
  const sim = !!v.simultaneous;
  const label = sim ? 'Buzz simultanés : réponse pour tous · 1 pt' : ROUND_LABEL[v.hint.round];
  const blocked = v.mine?.blockedBy != null;
  const my = v.mine?.answer;
  const allowed = v.mine?.reduction;
  return [
    ...questionHead(v, label),
    countdown(v.deadline, 15000),
    myJokerBanner(v),
    my != null ? h('div', { class: 'spotlight' }, h('p', { class: 'question-text' }, my === 'pass' ? '↷ Vous passez' : `Réponse envoyée : ${v.question.choix[my]}`), h('p', { class: 'muted small' }, 'Attendez la fin du chrono ou les autres pupitres.'))
      : h('div', { class: 'choices' }, v.question.choix.map((c, i) => btn(h('span', {}, h('span', { class: 'num' }, String(i + 1)), ' ', c), () => sendLive({ type: 'answer', choice: i }),
        { cls: 'btn choice' + (allowed && !allowed.includes(i) ? ' locked' : ''), disabled: blocked || (allowed && !allowed.includes(i)), 'aria-label': `Réponse ${i + 1} : ${c}` }))),
    my == null && !blocked ? btn('↷ Passer', () => sendLive({ type: 'answer', choice: 'pass' }), { cls: 'btn btn-small btn-ghost' }) : null,
    h('p', { class: 'small muted', 'aria-live': 'polite' }, `${v.answered.length} réponse${v.answered.length > 1 ? 's' : ''} reçue${v.answered.length > 1 ? 's' : ''}.${v.hint.round === 1 && !sim ? ' Les 3 premières bonnes réponses gagnent +3, +2, +1.' : ''}`),
  ];
}

// ---------- Buzzer ----------
function buzz(v, tb) {
  const b = tb ? v.tiebreak.buzz : v.buzz;
  const q = tb ? v.tiebreak.question : v.question;
  if (!b || !q) return waiting(v, 'Départage…');
  const hold = v.phase === 'buzz-hold' || v.phase === 'tb-hold';
  const iHold = hold && b.holder === v.mySeat;
  const eligible = tb ? v.tiebreak.units.includes(v.mySeat) : (v.mine?.blockedBy == null);
  const tried = b.tried.includes(v.mySeat);
  const head = tb ? [h('div', { class: 'row' }, h('span', { class: 'tag' }, `Départage · série ${v.tiebreak.series + 1}/3`)), h('p', { class: 'question-text' }, q.question)]
    : questionHead(v, ROUND_LABEL[2]);
  const choices = (active) => h('div', { class: 'choices' }, q.choix.map((c, i) => {
    const struck = b.struck.includes(i);
    const reducedOut = !tb && v.mine?.reduction && !v.mine.reduction.includes(i);
    return btn(h('span', {}, h('span', { class: 'num' }, String(i + 1)), ' ', struck ? h('s', {}, c) : c), () => sendLive({ type: 'answer', choice: i }),
      { cls: 'btn choice' + (struck || reducedOut ? ' locked' : ''), disabled: !active || struck || reducedOut, 'aria-label': `Réponse ${i + 1} : ${c}${struck ? ', barrée' : ''}` });
  }));
  if (hold) {
    return [
      ...head,
      iHold ? h('div', { class: 'banner', role: 'alert' }, h('strong', {}, 'À vous ! '), 'Choisissez votre réponse.') : h('div', { class: 'banner' }, `${uname(v, b.holder)} a la main…`),
      countdown(v.deadline, 5000, 'Temps pour répondre'),
      choices(iHold),
    ];
  }
  // Phase de buzz : bouton actif à partir du TOP (horloge du serveur).
  const btnEl = h('button', { type: 'button', class: 'buzzer', disabled: true, 'aria-label': 'Buzzer' }, 'Attendez…');
  const wait = h('p', { class: 'muted small', 'aria-live': 'polite' });
  let pressed = false;
  btnEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pressed || btnEl.disabled) return; pressed = true; sendLive({ type: 'buzz' }); btnEl.textContent = 'BUZZ !'; btnEl.classList.add('pressed'); });
  btnEl.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !pressed && !btnEl.disabled) { e.preventDefault(); pressed = true; sendLive({ type: 'buzz' }); btnEl.textContent = 'BUZZ !'; } });
  const already = b.order.includes(v.mySeat);
  const upd = () => {
    const now = serverNow();
    const blockedUntil = Math.max(b.topAt, b.falseStartUntil ?? 0);
    if (!eligible || tried) { btnEl.disabled = true; btnEl.textContent = tried ? 'Déjà tenté' : 'Bloqué'; return; }
    if (already || pressed) { btnEl.disabled = true; btnEl.textContent = 'BUZZ !'; btnEl.classList.add('pressed'); wait.textContent = 'Buzz reçu… attendez.'; return; }
    if (now < blockedUntil) { btnEl.disabled = true; btnEl.textContent = 'Attendez…'; return; }
    if (btnEl.disabled) { btnEl.disabled = false; btnEl.textContent = b.reopen ? 'BUZZ (relance) !' : 'BUZZ !'; announce('TOP !'); }
  };
  upd(); timers.push(setInterval(upd, 50));
  return [
    ...head,
    !tb ? myJokerBanner(v) : null,
    b.reopen ? h('p', { class: 'small' }, 'Erreur : le buzzer est rouvert aux autres pendant 5 s.') : h('p', { class: 'small muted' }, 'Lisez, puis buzzez au TOP. Avant le TOP : faux départ, 1 s de pénalité.'),
    choices(false),
    h('div', { class: 'buzz-zone' }, btnEl),
    countdown(v.deadline, b.reopen ? 5000 : 9000, 'Temps de buzz'),
    wait,
  ];
}

// ---------- Révélation ----------
function reveal(v) {
  const r = v.reveal;
  if (!r) return waiting(v, 'Correction…');
  const me = r.details[v.mySeat];
  const lines = v.units.map((_, u) => {
    const d = r.details[u], e = [];
    if (d.blocked) e.push(`⛔ bloqué par ${uname(v, d.blockedBy)}`);
    if (d.joker && d.joker.type !== 'blocage') e.push(`${JOKERS[d.joker.type].icon} ${JOKERS[d.joker.type].label}${d.joker.target != null ? ` → ${uname(v, d.joker.target)}` : ''}`);
    if (d.joker?.type === 'blocage') e.push(`⛔ bloque ${uname(v, d.joker.target)}`);
    if (d.bonus) e.push(`rapidité ${d.rank}e : +${d.bonus}`);
    if (d.doubled) e.push('×2');
    if (d.volGain) e.push(`vol +${d.volGain}`);
    if (d.volLost) e.push(`volé −${d.volLost}`);
    const ref = r.refunded?.filter(x => x.u === u) ?? [];
    for (const x of ref) e.push(`${JOKERS[x.type].label} rendu (${x.reason})`);
    const verdict = d.blocked ? { t: '⛔', c: 'var(--pass)' } : d.ok ? { t: '✓ Juste', c: 'var(--ok)' } : d.choice === 'pass' || d.choice == null ? { t: '↷ Rien', c: 'var(--pass)' } : { t: '✗ Raté', c: 'var(--ko)' };
    return h('li', { style: { flexWrap: 'wrap' }, class: u === v.mySeat ? 'me' : '' },
      unitBadge(unitOf(v, u)), h('span', { class: 'small', style: { color: verdict.c, fontWeight: 700 } }, verdict.t),
      h('span', { class: 'pts' }, `${r.gained[u] > 0 ? '+' : ''}${r.gained[u]} → ${v.scores[u]}`),
      e.length ? h('span', { class: 'small muted', style: { width: '100%' } }, e.join(' · ')) : null);
  });
  if (me && L().ui.revealed !== v.n) { L().ui.revealed = v.n; announce(`Réponse : ${r.solutionText}. ${me.ok ? 'Juste' : 'Raté'}, ${r.gained[v.mySeat]} points.`); }
  const iCanNext = v.mySeat === v.host || !v.seats[v.host]?.connected;
  const last = v.n + 1 >= v.plan.total;
  return [
    me ? h('div', { class: 'spotlight', style: { borderColor: me.ok ? 'var(--ok)' : 'var(--ko)' } }, h('p', { class: 'big' }, r.gained[v.mySeat] > 0 ? `+${r.gained[v.mySeat]}` : me.ok ? '✓' : '✗'), h('p', {}, me.ok ? 'Bien joué !' : me.blocked ? 'Bloqués…' : 'Raté !')) : null,
    h('section', { class: 'card card-2 reveal stack' },
      h('p', { class: 'muted small' }, v.question.question),
      h('p', { class: 'question-text' }, `Réponse ${r.solution + 1} : ${r.solutionText}`),
      r.explication ? h('p', {}, r.explication) : null,
      r.buzz?.order?.length ? h('p', { class: 'small muted' }, `Buzz : ${r.buzz.order.map(o => `${uname(v, o.u)} (${(o.t / 1000).toFixed(2)} s)`).join(', ')}`) : null),
    h('ul', { class: 'scores' }, lines),
    h('div', { class: 'bottom' }, iCanNext ? btn(last ? 'Résultats' : 'Question suivante', () => sendLive({ type: 'next' }), { cls: 'btn btn-primary', repeat: true })
      : h('p', { class: 'muted small', style: { textAlign: 'center' } }, 'L’hôte passe à la suite.')),
  ];
}

// ---------- Les Loges ----------
function loges(v) {
  const Lg = v.loges;
  const turnUnit = Lg.order[Lg.turn];
  const myTurn = v.phase === 'loges' && turnUnit === v.mySeat;
  const done = v.phase === 'loges-done';
  const iCanNext = v.mySeat === v.host || !v.seats[v.host]?.connected;
  return [
    h('h2', {}, '🎁 Les Loges'),
    h('p', {}, 'Chaque loge cache un joker, une seule en cache deux. Les derniers du classement choisissent en premier.'),
    !done ? h('div', { class: 'banner', role: 'status' }, myTurn ? h('strong', {}, 'À vous de choisir une loge !') : `${uname(v, turnUnit)} choisit…`) : null,
    !done ? countdown(v.deadline, 20000, 'Temps pour choisir') : null,
    h('div', { class: 'loges-grid' }, Array.from({ length: Lg.count }, (_, i) => {
      const who = Lg.taken[i];
      const content = done ? Lg.contents[i] : Lg.picks.find(p => p.index === i)?.jokers;
      return btn(h('span', { class: 'stack', style: { gap: '2px', alignItems: 'center' } },
        h('span', { 'aria-hidden': 'true' }, content ? content.map(j => JOKERS[j].icon).join(' ') : '🚪'),
        h('span', { class: 'small' }, who != null ? uname(v, who) : `Loge ${i + 1}`)),
      () => sendLive({ type: 'pick', index: i }), { cls: 'btn loge' + (who != null ? ' picked' : ''), repeat: true, disabled: !myTurn || who != null,
        'aria-label': `Loge ${i + 1}${who != null ? `, prise par ${v.units[who].name}` : ''}${content ? ` : ${content.map(j => JOKERS[j].label).join(' et ')}` : ''}` });
    })),
    done && v.hand ? h('p', { class: 'small' }, `Votre main : ${Object.entries(v.hand).map(([k, n]) => `${JOKERS[k].label} ×${n}`).join(' · ')}`) : null,
    done ? h('div', { class: 'bottom' }, iCanNext ? btn('Question suivante', () => sendLive({ type: 'next' }), { cls: 'btn btn-primary', repeat: true }) : h('p', { class: 'muted small', style: { textAlign: 'center' } }, 'L’hôte passe à la suite.')) : null,
  ];
}

// ---------- Départage ----------
function tbReveal(v) {
  const T = v.tiebreak, row = T.rows[T.rows.length - 1];
  const iCanNext = v.mySeat === v.host || !v.seats[v.host]?.connected;
  return [
    h('h2', {}, 'Départage'),
    h('section', { class: 'card card-2 reveal stack' },
      h('p', { class: 'muted small' }, row.question.question),
      h('p', { class: 'question-text' }, `Réponse ${row.question.solution + 1} : ${row.question.choix[row.question.solution]}`)),
    h('div', { class: 'spotlight' }, h('p', { class: 'question-text' }, row.winner != null ? `${uname(v, row.winner)} remporte le départage !` : 'Personne n’a trouvé.')),
    h('div', { class: 'bottom' }, iCanNext ? btn(row.winner != null || T.series + 1 >= 3 ? 'Podium' : 'Question suivante', () => sendLive({ type: 'next' }), { cls: 'btn btn-primary', repeat: true }) : null),
  ];
}

// ---------- Podium ----------
function podium(v) {
  const res = v.result;
  const names = res.winners.map(u => uname(v, u)).join(' et ');
  return [
    h('div', { class: 'spotlight' },
      h('p', { class: 'muted small' }, 'Tous en scène'),
      h('p', { class: 'big' }, res.shared ? 'Ex æquo !' : 'Bravo !'),
      h('p', { class: 'question-text' }, res.shared ? `${names} se partagent la victoire.` : `${names} ${res.byTiebreak ? 'gagne au départage' : 'remporte la partie'} !`)),
    scores(v),
    h('div', { class: 'bottom' },
      L().creator || L().meta ? btn('Nouveau salon, mêmes équipes', () => { closeLive(); go('mode'); }, { cls: 'btn btn-primary', repeat: true }) : null,
      btn('Accueil', leave, { cls: 'btn btn-block', repeat: true })),
  ];
}
