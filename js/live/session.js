// Session « Tous en scène » côté pupitre : création ou entrée dans un salon, tâches de l'hôte
// (propositions de vote, tirage des questions à partir de la banque du téléphone), fin de partie.
import { LIVE } from '../config.js';
import { app, buildUnits, personName, saveSoiree, compositionLabel, unitKey, themeOffIds } from '../app.js';
import { connect, createSalon, randomToken, normalizeBase } from './client.js';
import { voteProposals, reserveRound, reserveTiebreak, choiceOrder } from '../questions/draw.js';
import { themeInfo } from '../questions/bank.js';
import { compositionKey } from '../roster/teams.js';
import { recordGame, mergeSeenEver } from '../core/soiree.js';
import { newSeed } from '../core/rng.js';
import { sfx, vibrate } from '../fx/audio.js';

/** Adresse du service : réglage du téléphone, sinon paramètre ?service= du lien, sinon config.js. */
export function liveBase() {
  let fromLink = '';
  try { fromLink = new URLSearchParams(location.search).get('service') ?? ''; } catch {}
  return normalizeBase(app.settings.liveUrl || fromLink || LIVE.url);
}

export function salonLink(code) {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  u.searchParams.set('salon', code);
  const base = liveBase();
  if (base && base !== normalizeBase(LIVE.url)) u.searchParams.set('service', base);
  return u.href;
}

async function persist() {
  const L = app.live;
  app.liveSaved = L ? { base: L.base, code: L.code, token: L.token, seed: L.seed, meta: L.meta, recorded: L.recorded, creator: L.creator, at: Date.now() } : null;
  return app.db.set('live', app.liveSaved);
}

export async function createLive(d) {
  const base = liveBase();
  const units = buildUnits(d).map(u => ({ ...u, members: u.members.map(personName).filter(Boolean) }));
  const token = randomToken();
  const code = await createSalon(base, { units, settings: { difficulty: d.difficulty, express: !!d.express }, hostToken: token });
  const raw = buildUnits(d);
  const meta = { config: d.config, compoKey: compositionKey(d.config, raw), compoLabel: compositionLabel({ config: d.config, units: raw }), unitKeys: raw.map(unitKey), difficulty: d.difficulty };
  await openLive({ base, code, token, seed: newSeed(), meta, creator: true });
}

export async function joinLive(code) {
  const base = liveBase();
  const saved = await app.db.get('live');
  const same = saved && saved.code === code && saved.base === base;
  await openLive({ base, code, token: same ? saved.token : randomToken(), seed: same ? saved.seed : newSeed(), meta: same ? saved.meta : null, recorded: same ? saved.recorded : false });
}

/** Reprend la session enregistrée (après un rechargement ou une mise en veille). */
export async function resumeLive() {
  const saved = app.liveSaved ?? await app.db.get('live');
  if (!saved) return false;
  await openLive({ ...saved });
  return true;
}

async function openLive({ base, code, token, seed, meta = null, recorded = false, creator = false }) {
  closeLive({ forget: false });
  const L = app.live = { base, code, token, seed, meta, recorded, creator, view: null, status: 'connecting', sent: {}, ui: {}, lastError: null, conn: null };
  L.conn = connect({
    base, code, token,
    onView: (v) => onView(L, v),
    onError: (e) => { L.lastError = { text: e, at: Date.now() }; if (app.screen === 'live') app.render(); },
    onStatus: (st) => { L.status = st; if (app.screen === 'live') app.render(); },
  });
  keepAwake(true);
  await persist();
}

// Écran allumé pendant la partie (Screen Wake Lock, si le navigateur le permet).
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener?.('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && app.live) keepAwake(true); });

export function closeLive({ forget = true } = {}) {
  keepAwake(false);
  app.live?.conn?.close();
  app.live = null;
  if (forget) persist();
}

export function sendLive(msg) { app.live?.conn?.send(msg); }
export function serverNow() { return app.live?.conn?.now() ?? Date.now(); }

function onView(L, v) {
  if (app.live !== L) return;
  const prev = L.view;
  L.view = v;
  L.lastError = null;
  cues(prev, v);
  if (!prev || prev.phase !== v.phase) persist();
  hostDuties(L, v);
  if (v.phase === 'podium' && !L.recorded && L.meta) recordEnd(L, v);
  if (app.screen === 'live' || app.screen === 'join') app.render();
}

function cues(prev, v) {
  if (!prev || prev.phase === v.phase) return;
  if (v.phase === 'joker') sfx.tap?.();
  if (v.phase === 'reveal' || v.phase === 'tb-reveal') sfx.reveal?.();
  if ((v.phase === 'buzz-hold' && v.buzz?.holder === v.mySeat) || (v.phase === 'tb-hold' && v.tiebreak?.buzz?.holder === v.mySeat)) vibrate?.(80);
  if (v.phase === 'podium') sfx.jingle?.();
}

// ---------- Tâches du pupitre hôte ----------
function excluded(v, { withSoiree = true } = {}) {
  const ex = new Set(app.settings.contested);
  for (const id of v.usedIds ?? []) ex.add(id);
  for (const id of themeOffIds(app.settings.themesOff ?? [])) ex.add(id); // catégories choisies sur le téléphone hôte
  if (withSoiree && app.soiree) for (const id of Object.keys(app.soiree.seenSoiree)) ex.add(id);
  return ex;
}

export function questionPayload(L, q) {
  const order = choiceOrder(L.seed, q.id);
  return { id: q.id, question: q.question, choix: order.map(i => q.choix[i]), solution: order.indexOf(q.solution), explication: q.explication ?? '', theme: q.theme, sousTheme: q.sousTheme ?? '', niveau: q.niveau, typeReponse: q.typeReponse ?? 'autre' };
}

function hostDuties(L, v) {
  if (v.mySeat < 0 || v.host !== v.mySeat || v.paused) return;
  const once = (key, fn) => { if (L.sent[key]) return; L.sent[key] = true; fn(); };
  const tours = v.plan.perRound[v.round];
  if (v.phase === 'vote-proposals') once(`p${v.round}`, () => {
    const played = v.rounds.map(r => r?.theme).filter(Boolean);
    let ids = voteProposals(app.bank, { seed: L.seed, round: v.round, difficulty: v.settings.difficulty, tours, units: 1, excluded: excluded(v), played });
    if (!ids.length) ids = voteProposals(app.bank, { seed: L.seed, round: v.round, difficulty: 'melange', tours, units: 1, excluded: excluded(v, { withSoiree: false }), played });
    const proposals = ids.map(id => { const t = themeInfo(app.bank, id); return { id, label: t.label, icon: t.icon }; });
    if (!proposals.length) { L.lastError = { text: 'Plus assez de questions sur ce téléphone hôte.', at: Date.now() }; return; }
    sendLive({ type: 'proposals', round: v.round, proposals });
  });
  if (v.phase === 'await-questions') once(`q${v.round}`, () => {
    const theme = v.awaitTheme;
    const attempt = (difficulty, withSoiree) => reserveRound(app.bank, { seed: L.seed, round: v.round, theme, difficulty, tours, units: 1, excluded: excluded(v, { withSoiree }), seenEver: app.seenEver });
    const res = attempt(v.settings.difficulty, true) ?? attempt(v.settings.difficulty, false) ?? attempt('melange', false);
    if (!res) { L.lastError = { text: 'Impossible de tirer les questions de cette manche.', at: Date.now() }; return; }
    sendLive({ type: 'questions', round: v.round, list: res.map(r => questionPayload(L, app.bank.byId.get(r.ids[0]))) });
  });
  if (v.phase === 'tb-await') once(`tb${v.tiebreak?.series}`, () => {
    const ids = reserveTiebreak(app.bank, { seed: L.seed, series: v.tiebreak.series, difficulty: v.settings.difficulty, count: 1, excluded: excluded(v, { withSoiree: false }), seenEver: app.seenEver });
    if (ids) sendLive({ type: 'tbquestion', question: questionPayload(L, app.bank.byId.get(ids[0])) });
  });
}

// Si l'hôte reçoit une erreur sur une tâche, il la retente au prochain changement d'étape.
export function retryHostDuties() { if (app.live) { app.live.sent = {}; if (app.live.view) hostDuties(app.live, app.live.view); } }

function recordEnd(L, v) {
  L.recorded = true;
  const ids = v.usedIds ?? [];
  if (app.soiree) {
    recordGame(app.soiree, { compoKey: L.meta.compoKey, compoLabel: L.meta.compoLabel, unitKeys: L.meta.unitKeys, winnerIdx: v.result.winners, mode: 'scene', questionIds: ids });
    saveSoiree();
  }
  app.seenEver = mergeSeenEver(app.seenEver, ids);
  app.db.set('seenEver', app.seenEver);
  persist();
}
