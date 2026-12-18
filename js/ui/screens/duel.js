// Écrans du Duel et du Fauteuil : annonce des manches, tirage du thème de la manche 2, bilan de manche, chifoumi,
// barrage, choix des thèmes de la finale, mort subite, historique des thèmes. Les tours de question
// (passage de main, Duo/Carré/Cash, réponse, validation orale, correction) sont ceux de play.js.
import { h, btn, toast, announce, unitBadge, dialog } from '../dom.js';
import { app, go, duelStartRound, duelOffer, duelStartPart, startTiebreak, clearDuelHistory } from '../../app.js';
import { DUEL, blockScores, blockWinner, picker, pickFor, opponent, isFauteuil, contendersOf, qualifScores, perOfRound, playersOf } from '../../core/duel.js';
import { duelThemeInfo, playCounts } from '../../questions/duelThemes.js';
import { sfx } from '../../fx/audio.js';
import { aidsOf } from '../../modes/registry.js';
import { act, gameBar } from './shared.js';

export function themeLabel(key) { const t = duelThemeInfo(app.bank, key); return `${t.icon} ${t.label}`; }
function themeCard(key, extra) {
  const t = duelThemeInfo(app.bank, key);
  return h('span', { class: 'stack', style: { gap: '2px', textAlign: 'left' } },
    h('span', { style: { fontWeight: 700 } }, `${t.icon} ${t.label}`),
    t.parent ? h('span', { class: 'small muted' }, t.parent) : t.broad ? h('span', { class: 'small muted' }, 'thème large') : null,
    extra ? h('span', { class: 'small muted' }, extra) : null);
}
const unitName = (s, u) => s.meta.units[u].name;
export function duelBlockLabel(s, round, part) {
  if (round === 2) return `Finale · partie ${part + 1}/3`;
  return isFauteuil(s) ? `Qualifications · manche ${round + 1}/2` : `Manche ${round + 1}`;
}
/** Résumé d'une manche pour le podium : thème(s) et scores des joueurs concernés. */
export function blockLine(s, b) {
  const players = b.round === 2 ? s.fin : contendersOf(s);
  const th = players.map(u => b.themes[u]);
  const sc = blockScores(s, b.round, b.round === 2 ? b.part : null);
  const themes = th.every(k => k === th[0]) ? themeLabel(th[0]) : th.map(themeLabel).join(' / ');
  return `${duelBlockLabel(s, b.round, b.part)} : ${themes} · ${players.map(u => (isFauteuil(s) && b.round < 2 ? `${unitName(s, u)} ${sc[u]}` : sc[u])).join(' – ')}`;
}
function championCard(s) {
  const ch = s.meta.champion;
  if (ch == null) return null;
  const reign = s.meta.reign ?? 0;
  return h('section', { class: 'card row' }, h('span', { 'aria-hidden': 'true', style: { fontSize: '1.6rem' } }, '👑'), unitBadge(s.meta.units[ch]),
    h('span', { class: 'small muted grow' }, `Dans le Fauteuil${reign ? ` · ${reign} défense${reign > 1 ? 's' : ''} réussie${reign > 1 ? 's' : ''}` : ''}. Lit les questions et valide les Cash.`));
}

export function duelScreen() {
  const s = app.game.state;
  switch (s.step.name) {
    case 'round-intro': return roundIntro(s);
    case 'round-end': return roundEnd(s);
    case 'shifoumi': return shifoumi(s);
    case 'offer': return offer(s);
    case 'pick': return pickScreen(s);
    case 'part-intro': return partIntro(s);
    case 'tiebreak-intro': return s.step.kind === 'qualif' ? barrageIntro(s) : tiebreakIntro(s);
    default: return h('main', { class: 'screen' }, h('p', {}, 'Étape inconnue.'));
  }
}

function aidsLine() { return h('div', { class: 'row', style: { justifyContent: 'center' } }, aidsOf(app.game.state.meta).map(a => h('span', { class: 'tag' }, `${a.label} ${a.points} pt${a.points > 1 ? 's' : ''}`))); }

function roundIntro(s) {
  const r = s.step.round, per = perOfRound(s, r), F = isFauteuil(s);
  const start = () => {
    if (!duelStartRound()) { toast('Pas assez de questions pour cette manche.'); return; }
    if (r === 1) {
      const key = s => s.blocks.at(-1).themes[0];
      sfx.reveal(); announce(`Thème de la manche 2 : ${themeLabel(key(app.game.state))}`);
      return spin(themeLabel(key(app.game.state)));
    }
    app.render();
  };
  const champ = F ? s.meta.champion : null;
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, r, 0)),
    h('div', { class: 'spotlight' },
      h('p', { class: 'muted' }, F ? `Qualifications · manche ${r + 1} sur 2` : `Manche ${r + 1} sur 3`),
      h('p', { class: 'big' }, r === 0 ? 'Échauffement' : 'Thème mystère'),
      h('p', {}, r === 0 ? `Quiz général : ${per} questions chacun.` : `Un thème précis tiré au sort, le même pour ${F ? 'tous' : 'les deux'} : ${per} questions chacun.`)),
    F ? championCard(s) : null,
    h('div', { class: 'stack' }, playersOf(s, r).map(u => unitBadge(s.meta.units[u]))),
    aidsLine(),
    h('ul', { class: 'list-plain small' },
      h('li', {}, `À chaque question, lisez l’énoncé puis choisissez : Duo (2 propositions), Carré (4) ou Cash (réponse libre à voix haute, validée par ${F ? (champ != null ? 'le champion' : 'un autre joueur') : 'l’adversaire'}).`),
      h('li', {}, F ? (champ != null ? 'Le meilleur total des deux manches affronte le champion en finale.' : 'Les deux meilleurs totaux des deux manches vont en finale ; le premier choisit les thèmes.')
        : 'Gagner les manches 1 et 2 donne le choix des thèmes de la finale.')),
    h('div', { class: 'bottom' }, btn(r === 0 ? 'Commencer' : 'Tirer le thème au sort', start, { cls: 'btn btn-primary', repeat: true })));
}

function spin(finalLabel) {
  const box = h('div', { class: 'wheel', 'aria-live': 'polite' }, '');
  const overlay = h('div', { class: 'overlay' }, h('div', { class: 'dialog center' }, h('h2', {}, 'Thème de la manche 2…'), box));
  document.body.append(overlay);
  const reduce = app.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deco = ['🎲', '🎬', '🌍', '🔬', '⚽', '🎵', '📚', '🧪'];
  let steps = reduce ? 0 : 10;
  const tick = () => {
    if (steps-- > 0) { box.textContent = deco[steps % deco.length]; sfx.tick(); setTimeout(tick, 70 + (10 - steps) * 12); return; }
    box.textContent = finalLabel;
    setTimeout(() => { overlay.remove(); app.render(); }, 1300);
  };
  tick();
}

function scoreRows(s, scores, winner, who = s.fin) {
  return h('ol', { class: 'scores' }, who.map(u => h('li', { class: winner === u ? 'lead' : '' },
    unitBadge(s.meta.units[u]), winner === u ? h('span', { class: 'tag' }, '🏆') : null, h('span', { class: 'pts' }, String(scores[u])))));
}

function roundEnd(s) {
  if (isFauteuil(s) && s.step.round < 2) return qualifEnd(s);
  const { round, part } = s.step;
  const sc = blockScores(s, round, round === 2 ? part : null), w = blockWinner(s, round, round === 2 ? part : null);
  const themes = s.blocks.find(b => b.round === round && b.part === part).themes;
  let next = '';
  if (round === 1) {
    const ws = [blockWinner(s, 0), w];
    const wins = [0, 1].map(u => ws.filter(x => x === u).length);
    next = wins[0] === wins[1] ? 'Égalité de manches : un chifoumi décide qui choisira les thèmes de la finale.' : `${unitName(s, wins[0] > wins[1] ? 0 : 1)} choisira les thèmes de la finale.`;
  }
  const fin = s.fin, th = fin.map(u => themes[u]);
  const finalTotal = round === 2 ? blockScores(s, 2) : null;
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, round, part)),
    h('div', { class: 'spotlight reveal' },
      h('p', { class: 'muted' }, `Fin : ${duelBlockLabel(s, round, part).toLowerCase()}`),
      h('p', { class: 'big' }, w == null ? 'Égalité !' : `${unitName(s, w)} l’emporte`),
      th[0] === th[1] ? h('p', {}, themeLabel(th[0])) : h('p', { class: 'small' }, `${unitName(s, fin[0])} : ${themeLabel(th[0])} · ${unitName(s, fin[1])} : ${themeLabel(th[1])}`)),
    scoreRows(s, sc, w),
    finalTotal ? h('section', { class: 'card stack' }, h('h3', {}, 'Total de la finale'), scoreRows(s, finalTotal, blockWinner(s, 2))) : null,
    finalTotal && part === 2 && isFauteuil(s) && s.meta.champion != null && blockWinner(s, 2) == null ? h('p', {}, '👑 Égalité : le champion garde le Fauteuil.') : null,
    round < 2 ? h('p', { class: 'small muted' }, `Manche 1 : ${blockScores(s, 0).join(' – ')}${round === 1 ? ` · Manche 2 : ${sc.join(' – ')}` : ''}`) : null,
    next ? h('p', {}, next) : null,
    h('div', { class: 'bottom' }, btn(round === 2 && part === 2 ? 'Résultat de la finale' : 'Continuer', () => act({ type: 'CONTINUE', round, part }), { cls: 'btn btn-primary', repeat: true })));
}

// ---------- Fauteuil : fin d'une manche de qualification ----------
function qualifEnd(s) {
  const { round, part } = s.step;
  const sc = blockScores(s, round), tot = qualifScores(s);
  const rows = [...contendersOf(s)].sort((a, b) => tot[b] - tot[a] || a - b);
  const theme = s.blocks.find(b => b.round === round).themes.find(Boolean);
  const slots = s.meta.champion != null ? 1 : 2;
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, round, part)),
    h('div', { class: 'spotlight reveal' },
      h('p', { class: 'muted' }, `Fin de la manche ${round + 1} des qualifications`),
      h('p', { class: 'big' }, round === 0 ? 'Le classement provisoire' : 'Qui va en finale ?'),
      h('p', {}, themeLabel(theme))),
    h('ol', { class: 'scores', 'aria-label': 'Classement des qualifications' }, rows.map((u, i) => h('li', { class: i < slots ? 'lead' : '' },
      h('span', { class: 'rank' }, String(i + 1)), unitBadge(s.meta.units[u]),
      round === 1 ? h('span', { class: 'tag' }, `+${sc[u]}`) : null,
      h('span', { class: 'pts' }, String(tot[u]))))),
    h('p', { class: 'small muted' }, slots === 1 ? 'Le premier affronte le champion. Égalité pour la première place : barrage en Cash.' : 'Les deux premiers vont en finale. Égalité pour une place : barrage en Cash.'),
    championCard(s),
    h('div', { class: 'bottom' }, btn(round === 0 ? 'Manche 2' : 'Découvrir la finale', () => act({ type: 'CONTINUE', round, part }), { cls: 'btn btn-primary', repeat: true })));
}

function barrageIntro(s) {
  const st = s.step, tot = qualifScores(s), q = s.qual;
  return h('main', { class: 'screen' },
    gameBar('Barrage'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'BARRAGE !'),
      h('p', {}, `${st.units.length} prétendants à égalité (${tot[st.units[0]]} pts) pour ${q.need} place${q.need > 1 ? 's' : ''} en finale.`),
      h('p', {}, `Mort subite en Cash${st.series ? ` · série ${st.series + 1}` : ''} : une question chacun, réponse libre à voix haute.`)),
    h('div', { class: 'stack' }, st.units.map(u => unitBadge(s.meta.units[u]))),
    q.sure.length ? h('p', { class: 'small' }, `Déjà qualifié : ${q.sure.map(u => unitName(s, u)).join(', ')}.`) : null,
    h('p', { class: 'muted' }, 'Ceux qui trouvent passent. S’ils sont trop nombreux, eux seuls rejouent. Si personne (ou tout le monde) ne trouve, on recommence.'),
    h('div', { class: 'bottom' }, btn('Lancer le barrage', () => { startTiebreak(); app.render(); }, { cls: 'btn btn-primary', repeat: true })));
}

function shifoumi(s) {
  return h('main', { class: 'screen' },
    gameBar('Chifoumi'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, '✊ ✋ ✌'), h('p', {}, isFauteuil(s) ? `${unitName(s, s.fin[0])} et ${unitName(s, s.fin[1])} sont en finale, à égalité ! Faites un chifoumi pour de vrai.` : 'Égalité de manches ! Faites un chifoumi pour de vrai (en deux manches gagnantes si vous voulez).'), h('p', { class: 'muted' }, 'Le gagnant choisira les thèmes de la finale.')),
    h('h3', {}, 'Qui a gagné le chifoumi ?'),
    h('div', { class: 'stack' }, s.fin.map(u => btn(unitBadge(s.meta.units[u]), () => { sfx.reveal(); act({ type: 'SHIFOUMI', winner: u }); }, { cls: 'btn choice', repeat: true }))));
}

function offer(s) {
  const part = s.step.part;
  const go_ = () => { if (!duelOffer()) toast('Plus assez de thèmes dans la banque.'); else app.render(); };
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, 2, part)),
    h('div', { class: 'spotlight' },
      h('p', { class: 'muted' }, `Finale · partie ${part + 1} sur 3`),
      h('p', { class: 'big' }, `${unitName(s, s.chooser)} choisit`),
      h('p', {}, part < 2 ? `Le thème de ${unitName(s, opponent(s, s.chooser))}, puis le sien, parmi 4 thèmes.` : `D’abord son thème, puis ${unitName(s, opponent(s, s.chooser))} choisit le sien parmi les 3 restants.`),
      h('p', { class: 'muted small' }, { chifoumi: 'Désigné par le chifoumi.', champion: 'Le champion choisit les thèmes.', qualif: 'Meilleur total des qualifications.' }[s.chooserBy] ?? 'Vainqueur des manches 1 et 2.')),
    isFauteuil(s) && part === 0 ? h('section', { class: 'card stack' }, h('h3', {}, s.meta.champion != null ? 'Finale : le champion contre son challenger' : 'Les finalistes'),
      h('div', { class: 'row', style: { justifyContent: 'center' } }, unitBadge(s.meta.units[s.fin[0]]), h('span', { class: 'muted' }, 'contre'), unitBadge(s.meta.units[s.fin[1]])),
      s.qual?.drawn ? h('p', { class: 'small muted' }, 'Dernière place tirée au sort après le barrage.') : null,
      s.meta.champion != null ? h('p', { class: 'small muted' }, 'En cas d’égalité, le champion garde le Fauteuil.') : null) : null,
    h('p', { class: 'small muted' }, 'Les deux thèmes non choisis disparaissent pour la suite.'),
    h('div', { class: 'bottom' }, btn('Voir les thèmes', go_, { cls: 'btn btn-primary', repeat: true })));
}

function pickScreen(s) {
  const { part, stage } = s.step, P = s.parts[part];
  const by = picker(s, part, stage), forU = pickFor(s, part, stage);
  const counts = playCounts(app.duelHistory);
  const title = by === forU ? `${unitName(s, by)}, choisissez votre thème` : `${unitName(s, by)}, choisissez le thème de ${unitName(s, forU)}`;
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, 2, part)),
    h('h2', {}, title),
    P.proposals.length < DUEL.proposals ? h('p', { class: 'warn small' }, `Seulement ${P.proposals.length} thèmes disponibles : la banque manque de thèmes précis.`) : null,
    h('div', { class: 'stack' }, P.proposals.map(k => {
      const taken = P.picks.includes(k);
      const owner = taken ? P.assigned.findIndex(x => x === k) : -1;
      const n = counts[k] ?? 0;
      return btn(themeCard(k, taken ? `→ ${unitName(s, owner)}` : n ? `déjà joué ${n} fois` : 'jamais joué'), () => { sfx.tap(); act({ type: 'PICKED', part, stage, theme: k }); },
        { cls: 'btn choice' + (taken ? ' locked' : ''), disabled: taken, repeat: true, 'aria-label': `${duelThemeInfo(app.bank, k).label}${taken ? ', déjà pris' : ''}` });
    })),
    h('p', { class: 'small muted' }, `${s.meta.plan.perPart} questions sur ce thème.`));
}

function partIntro(s) {
  const part = s.step.part, P = s.parts[part];
  const go_ = () => { if (!duelStartPart()) toast('Pas assez de questions sur ces thèmes.'); else app.render(); };
  return h('main', { class: 'screen' },
    gameBar(duelBlockLabel(s, 2, part)),
    h('div', { class: 'spotlight' }, h('p', { class: 'muted' }, `Finale · partie ${part + 1} sur 3`), h('p', { class: 'big' }, 'Les thèmes')),
    h('div', { class: 'stack' }, s.fin.map(u => h('div', { class: 'card row' }, unitBadge(s.meta.units[u]), h('span', { class: 'grow' }), themeCard(P.assigned[u])))),
    h('p', { class: 'small muted' }, `Total de la finale : ${s.fin.map(u => blockScores(s, 2)[u]).join(' – ')}. ${s.meta.plan.perPart} questions chacun, en alternance.`),
    aidsLine(),
    h('div', { class: 'bottom' }, btn('Lancer la partie', go_, { cls: 'btn btn-primary', repeat: true })));
}

function tiebreakIntro(s) {
  const st = s.step, sc = blockScores(s, 2);
  return h('main', { class: 'screen' },
    gameBar('Mort subite'),
    h('div', { class: 'spotlight' }, h('p', { class: 'big' }, 'ÉGALITÉ !'), h('p', {}, `Finale : ${s.fin.map(u => sc[u]).join(' – ')}.`),
      h('p', {}, `Mort subite en Cash${st.series ? ` · série ${st.series + 1}` : ''} : une question chacun, réponse libre à voix haute.`)),
    h('p', { class: 'muted' }, 'Un seul trouve : il gagne. Les deux ou aucun : on recommence.'),
    h('div', { class: 'bottom' }, btn('Lancer la mort subite', () => { startTiebreak(); app.render(); }, { cls: 'btn btn-primary', repeat: true })));
}

// ---------- Historique des thèmes (écran hors partie) ----------
export function duelHistoryScreen() {
  const hist = [...app.duelHistory].reverse();
  const counts = Object.entries(playCounts(app.duelHistory)).sort((a, b) => b[1] - a[1]);
  const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  return h('main', { class: 'screen' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, btn('←', () => go(app.params.back ?? 'home'), { cls: 'iconbtn', repeat: true, 'aria-label': 'Retour' }), h('h2', { class: 'grow' }, '⚔️ Historique des duels')),
    !hist.length ? h('p', { class: 'muted' }, 'Aucun duel terminé pour l’instant.') : null,
    counts.length ? h('section', { class: 'card stack' }, h('h3', {}, 'Thèmes joués'),
      h('ul', { class: 'list-plain small' }, counts.map(([k, n]) => h('li', {}, `${themeLabel(k)} · ${n} fois`))),
      h('p', { class: 'small muted' }, 'Les thèmes les moins joués sont proposés en premier.')) : null,
    hist.map(g => h('section', { class: 'card stack' },
      h('p', { class: 'small muted' }, `${date(g.at)} · ${g.mode === 'fauteuil' ? '👑 Fauteuil · ' : ''}${g.names.join(' contre ')}`),
      h('p', {}, h('strong', {}, g.shared ? 'Égalité' : `🏆 ${g.names[g.winners[0]]}`)),
      h('ul', { class: 'list-plain small' }, g.blocks.map(b => h('li', {},
        `${b.round === 2 ? `Finale ${b.part + 1}` : b.qualif ? `Qualif. ${b.round + 1}` : `Manche ${b.round + 1}`} : ${b.themes[0] === b.themes[1] ? themeLabel(b.themes[0]) : `${themeLabel(b.themes[0])} / ${themeLabel(b.themes[1])}`}${b.scores.length ? ` · ${b.scores.join(' – ')}` : ''}`))))),
    hist.length ? h('div', { class: 'bottom' }, btn('Effacer l’historique', async () => {
      const ok = await dialog('Effacer l’historique des duels ?', 'Les thèmes joués seront de nouveau tous considérés comme neufs.', [{ label: 'Effacer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
      if (ok) { await clearDuelHistory(); app.render(); }
    }, { cls: 'btn btn-block btn-ghost', repeat: true })) : null);
}
