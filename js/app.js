// État de l'application, actions et sauvegarde. L'interface (screens) ne fait qu'afficher cet état.
import { VERSION, PARTY, TEAM_PRESETS, LIMITS, LIVE, QUIZ_GENERAL } from './config.js';
import { openStorage, requestPersistence } from './storage/db.js';
import { newSoiree, recordGame, mergeSeenEver, migrateSoiree } from './core/soiree.js';
import { gameCreatedEvent, standings, scores } from './core/engine.js';
import { applyEvent, replayEvents, isCommon, isRelais, isDuel, standingsAny, scoresAny, usedQuestionIds } from './core/game.js';
import { gpCreatedEvent, GP } from './core/common.js';
import { relaisCreatedEvent, RL } from './core/relais.js';
import { duelCreatedEvent, fauteuilCreatedEvent, DUEL, FAUTEUIL, bannedThemes, blockScores, playersOf, perOfRound, opponent, tbUnits, isFauteuil } from './core/duel.js';
import { drawTheme, offerThemes, reserveDuel, playCounts, questionsOf, GENERAL_KEY } from './questions/duelThemes.js';
import { newSeed, rngFor, pick } from './core/rng.js';
import { optionsFor } from './core/options.js';
import { analyzeData } from './questions/validator.js';
import { buildBank, pool } from './questions/bank.js';
import { parseCategories, offFilter } from './questions/categories.js';
import { planTours, themeFeasible, voteProposals, voteWinner, reserveRound, reserveTiebreak, levelOf } from './questions/draw.js';
import { resizePeople, displayName } from './roster/people.js';
import { shuffleTeams, compositionKey, spokesperson } from './roster/teams.js';
import { setSound, sfx } from './fx/audio.js';

export const app = {
  db: null, storageKind: 'memoire', persisted: false,
  settings: { sound: false, reduceMotion: false, contested: [] },
  soiree: null, seenEver: {}, privatePacks: [], publicPacks: [], bank: buildBank([]), loadErrors: [],
  categories: null, // catégories fines (data/questions/categories.json), null si absentes
  screen: 'home', params: {},
  draft: null,
  game: null, // { events, state, ui }
  live: null, // session Tous en scène (js/live/session.js)
  liveSaved: null,
  duelHistory: [],
  render: () => {},
};

// ---------- Démarrage ----------
export async function boot() {
  app.db = await openStorage();
  app.storageKind = app.db.kind;
  app.settings = { ...app.settings, ...(await app.db.get('settings') ?? {}) };
  app.soiree = migrateSoiree(await app.db.get('soiree'));
  app.seenEver = await app.db.get('seenEver') ?? {};
  app.duelHistory = await app.db.get('duelHistory') ?? [];
  const live = await app.db.get('live');
  app.liveSaved = live && Date.now() - (live.at ?? 0) < 6 * 3600 * 1000 ? live : null;
  app.privatePacks = await app.db.get('packs') ?? [];
  const g = await app.db.get('game');
  if (g?.events?.length) {
    try { app.game = { events: g.events, state: replayEvents(g.events), ui: { ...(g.ui ?? {}), paused: true } }; }
    catch (e) { console.warn('Sauvegarde de partie illisible, ignorée :', e); app.game = null; }
    if (app.game?.ui?.rl) app.game.ui.rl.deadline = null; // échéance d'une session précédente : on garde le temps restant sauvegardé
  }
  setSound(app.settings.sound);
  applyMotion();
  await loadBank();
  if (app.soiree) app.persisted = await requestPersistence();
}

export async function loadBank() {
  app.publicPacks = []; app.loadErrors = [];
  // Version autonome (un seul fichier HTML) : la banque est intégrée au fichier.
  if (globalThis.__QP_BANK__) {
    app.categories = parseCategories(globalThis.__QP_CATEGORIES__);
    for (const [file, data] of Object.entries(globalThis.__QP_BANK__)) {
      const r = analyzeData(data);
      if (r.ok) app.publicPacks.push({ pack: r.pack, questions: r.valid });
      if (r.errors.length) app.loadErrors.push(`${file} : ${r.errors.length} entrée(s) ignorée(s)`);
    }
    rebuildBank();
    return;
  }
  try {
    const idx = await (await fetch('./data/questions/index.json', { cache: 'no-cache' })).json();
    for (const entry of idx.paquets ?? []) {
      try {
        const url = new URL(entry.fichier, new URL('./data/questions/index.json', location.href));
        const data = await (await fetch(url)).json();
        const r = analyzeData(data);
        if (r.ok) app.publicPacks.push({ pack: r.pack, questions: r.valid });
        if (r.errors.length) app.loadErrors.push(`${entry.fichier} : ${r.errors.length} entrée(s) ignorée(s)`);
      } catch (e) { app.loadErrors.push(`${entry.fichier} : ${e.message}`); }
    }
  } catch (e) { app.loadErrors.push(`Manifeste des questions illisible : ${e.message}`); }
  try {
    const r = await fetch('./data/questions/categories.json', { cache: 'no-cache' });
    app.categories = r.ok ? parseCategories(await r.json()) : null;
  } catch { app.categories = null; } // sans fichier de catégories : seuls les thèmes entiers se choisissent
  rebuildBank();
}

export function rebuildBank() {
  const contested = new Set(app.settings.contested);
  const packs = [...app.publicPacks, ...app.privatePacks].map(p => ({ pack: p.pack, questions: p.questions.filter(q => !contested.has(q.id)) }));
  app.bank = buildBank(packs);
}

// ---------- Navigation ----------
export function go(screen, params = {}) { app.screen = screen; app.params = params; app.render(); window.scrollTo?.(0, 0); }

// ---------- Réglages ----------
export async function saveSettings(patch) {
  app.settings = { ...app.settings, ...patch };
  setSound(app.settings.sound);
  applyMotion();
  await app.db.set('settings', app.settings);
}
function applyMotion() { document.documentElement.classList.toggle('reduce-motion', !!app.settings.reduceMotion); applyAppearance(); }

// ---------- Apparence (v0.9.0) : thème Auto / Sombre / Clair et taille du texte ----------
export const TEXT_SCALES = [1, 1.15, 1.3];
const lightQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
lightQuery?.addEventListener?.('change', () => applyAppearance());
/** Thème réellement affiché : celui choisi, ou celui du téléphone en mode Auto. */
export function effectiveTheme(choice = app.settings.theme ?? 'auto') {
  return choice === 'auto' ? (lightQuery?.matches ? 'light' : 'dark') : choice;
}
export function applyAppearance() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const theme = effectiveTheme();
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#F5F2FC' : '#120E24');
  const scale = TEXT_SCALES.includes(app.settings.textScale) ? app.settings.textScale : 1;
  root.style.fontSize = scale === 1 ? '' : `${scale * 100}%`;
}

// ---------- Soirée et préparation ----------
export async function ensureSoiree() {
  if (!app.soiree) { app.soiree = newSoiree(); await saveSoiree(); app.persisted = await requestPersistence(); }
  return app.soiree;
}
export async function saveSoiree() { await app.db.set('soiree', app.soiree); }

export async function newEvening() {
  app.soiree = newSoiree();
  app.game = null;
  await app.db.del('game');
  await saveSoiree();
  app.persisted = await requestPersistence();
  startDraftFromSoiree();
}

/** Brouillon de configuration, initialisé depuis la dernière configuration de la soirée. */
export function startDraftFromSoiree() {
  const s = app.soiree;
  const people = s.people.length ? s.people : resizePeople([], s.setup.peopleCount ?? 4);
  app.draft = {
    config: s.setup.config ?? 'teams',
    people,
    teamCount: s.setup.teamCount ?? 2,
    teams: s.setup.teams ?? [],
    mode: s.setup.mode ?? 'apero',
    difficulty: s.setup.difficulty ?? 'melange',
    express: false,
    timer: s.setup.timer ?? 0,
    think: s.setup.think ?? 15,
    opts: structuredClone(app.settings.modeOpts ?? {}),   // réglages par mode mémorisés (v0.8.0)
    themesOff: [...(app.settings.themesOff ?? [])],      // thèmes exclus des tirages
  };
  return app.draft;
}

/** Réglages effectifs du brouillon pour son mode (ou pour `mode`). */
export function draftOptions(d = app.draft, mode = d.mode) {
  return optionsFor(mode, { ...(d.opts?.[mode] ?? {}), themesOff: d.themesOff ?? [] }, d.express);
}
/** Identifiants des questions des thèmes désactivés : ajoutés aux exclusions de tous les tirages. */
export function themeOffIds(themesOff = []) {
  if (!themesOff.length) return [];
  const isOff = offFilter(app.categories, themesOff); // thèmes entiers et catégories fines (« cat:<id> »)
  return [...app.bank.byId.values()].filter(isOff).map(q => q.id);
}
/** Exclusions de départ d'un brouillon : contestées, thèmes désactivés, déjà vues ce soir (sauf `allowSeen`). */
function draftExcluded(d, allowSeen) {
  const ex = new Set(app.settings.contested);
  for (const id of themeOffIds(d.themesOff)) ex.add(id);
  if (!allowSeen && app.soiree) for (const id of Object.keys(app.soiree.seenSoiree)) ex.add(id);
  return ex;
}

export function reshuffleTeams() {
  const d = app.draft;
  d.teams = shuffleTeams(rngFor(newSeed(), 'equipes'), d.people, d.teamCount, d.teams);
}

export function teamsMatchPeople() {
  const d = app.draft;
  if (d.teams.length !== d.teamCount) return false;
  const ids = new Set(d.people.map(p => p.id));
  const members = d.teams.flatMap(t => t.members);
  return members.length === ids.size && members.every(m => ids.has(m));
}

export async function commitDraft() {
  const d = app.draft, s = await ensureSoiree();
  s.people = d.people.map((p, i) => ({ ...p, name: displayName(p, i) }));
  s.setup = { config: d.config, teamCount: d.teamCount, teams: d.teams, peopleCount: d.people.length, mode: d.mode, difficulty: d.difficulty, timer: d.timer, think: d.think };
  await saveSoiree();
}

export function personName(id) {
  const i = app.soiree?.people.findIndex(p => p.id === id) ?? -1;
  return i >= 0 ? displayName(app.soiree.people[i], i) : '';
}

/** Unités de jeu à partir du brouillon. */
export function buildUnits(d = app.draft) {
  if (d.config === 'solo') {
    return d.people.map((p, i) => ({ id: p.id, name: displayName(p, i), emblem: displayName(p, i).slice(0, 1).toUpperCase(), color: p.avatar?.color ?? '#FFC93C', members: [p.id] }));
  }
  return d.teams.map((t, i) => ({ id: t.id, name: t.name || TEAM_PRESETS[i].name, emblem: t.emblem, color: t.color, members: t.members.slice() }));
}

// ---------- Stock ----------
export function excludedSet({ allowSeen = app.game?.ui?.allowSeen ?? false } = {}) {
  const ex = new Set(app.settings.contested);
  if (app.game?.state?.meta) for (const id of usedQuestionIds(app.game.state)) ex.add(id);
  for (const id of themeOffIds(app.game?.state?.meta?.themesOff)) ex.add(id);
  if (!allowSeen && app.soiree) for (const id of Object.keys(app.soiree.seenSoiree)) ex.add(id);
  return ex;
}

/** Vérifie qu'une partie complète est possible (Quiz général) avec les réglages du brouillon. */
export function stockCheck(d = app.draft, { allowSeen = false } = {}) {
  const n = d.config === 'solo' ? d.people.length : d.teamCount;
  if (d.mode === 'scene') {
    const per = d.express ? LIVE.expressPerRound : LIVE.perRound;
    const total = per.reduce((a, b) => a + b, 0);
    const ex0 = new Set(app.settings.contested);
    if (!allowSeen && app.soiree) for (const id of Object.keys(app.soiree.seenSoiree)) ex0.add(id);
    const ok = app.bank.size > 0 && themeFeasible(app.bank, 'quiz-general', d.difficulty, total + 3, 1, ex0);
    return { ok, plan: { tours: total, rounds: per.length, questions: total, perRound: per, toursPerRound: per }, available: app.bank.size };
  }
  const o = draftOptions(d);
  if (d.mode === 'duel') {
    const per = o.length;
    const ex = draftExcluded(d, allowSeen);
    const ok = n === 2 && app.bank.size > 0 && questionsOf(app.bank, GENERAL_KEY, ex).length >= per * 10 && !!drawTheme(app.bank, { seed: 'stock', label: 'm2', need: per * 2, excluded: ex });
    return { ok, plan: { rounds: 3, tours: per, questions: per * 5, perPart: per }, available: app.bank.size, opts: o };
  }
  if (d.mode === 'fauteuil') {
    const champ = fauteuilChampion(d);
    const c = n - (champ ? 1 : 0);
    const per = o.length;
    const perQ = o.express ? FAUTEUIL.qualifPer(c, true) : Math.min(per, FAUTEUIL.qualifPer(c, false));
    const ex = draftExcluded(d, allowSeen);
    const ok = n >= FAUTEUIL.minUnits && app.bank.size > 0 && questionsOf(app.bank, GENERAL_KEY, ex).length >= perQ * c + per * 6 + c && !!drawTheme(app.bank, { seed: 'stock', label: 'm2', need: perQ * c, excluded: ex });
    return { ok, plan: { rounds: 3, tours: perQ, questions: perQ * 2 + per * 3, perPart: per, perQualif: perQ, contenders: c, champion: champ }, available: app.bank.size, opts: o };
  }
  if (d.mode === 'relais') {
    const rounds = o.length;
    const ex = draftExcluded(d, allowSeen);
    const ok = app.bank.size > 0 && themeFeasible(app.bank, 'quiz-general', d.difficulty, rounds * RL.perSeries, n, ex);
    return { ok, plan: { rounds, tours: rounds * RL.perSeries, questions: rounds * RL.perSeries, toursPerRound: Array(rounds).fill(RL.perSeries), seriesS: o.series }, available: app.bank.size, opts: o };
  }
  if (isCommonMode(d.mode)) {
    const per = [o.length, o.length, o.length];
    const total = per.reduce((a, b) => a + b, 0);
    const ex0 = draftExcluded(d, allowSeen);
    const ok = app.bank.size > 0 && themeFeasible(app.bank, 'quiz-general', d.difficulty, total, 1, ex0);
    return { ok, plan: { tours: total, rounds: per.length, questions: total, perRound: per, toursPerRound: per }, available: app.bank.size, vf: vfPool(d.difficulty, ex0).length, opts: o };
  }
  const plan = planTours(n, o.length);
  const ex = draftExcluded(d, allowSeen);
  const ok = app.bank.size > 0 && themeFeasible(app.bank, 'quiz-general', d.difficulty, plan.tours, n, ex);
  return { ok, plan, available: app.bank.size, opts: o };
}

export function isCommonMode(mode) { return mode === 'grandpari'; }
export function vfPool(difficulty, excluded) {
  const level = levelOf(difficulty);
  return app.bank.vf.filter(q => (level == null || q.niveau === level) && !excluded.has(q.id));
}

// ---------- Partie ----------
export async function startGame({ allowSeen = false } = {}) {
  const d = app.draft;
  await commitDraft();
  const units = buildUnits(d);
  const seed = newSeed();
  const champ = d.mode === 'fauteuil' ? fauteuilChampion(d) : null;
  const o = draftOptions(d);
  // Préférences mémorisées pour la prochaine fois (réglages par mode, thèmes désactivés).
  if (d.mode !== 'scene') await saveSettings({ modeOpts: { ...(app.settings.modeOpts ?? {}), [d.mode]: { ...(d.opts?.[d.mode] ?? {}) } }, themesOff: [...(d.themesOff ?? [])] });
  const common = { gameId: `g-${Date.now().toString(36)}`, config: d.config, units, difficulty: d.difficulty, seed, composition: compositionKey(d.config, units), themesOff: o.themesOff, opts: { ...(d.opts?.[d.mode] ?? {}) } };
  const ev = d.mode === 'fauteuil'
    ? fauteuilCreatedEvent({ ...common, express: o.express, perPart: o.length, scale: o.scaleIndex ? o.scale : null, champion: champ ? champ.index : null, reign: champ?.reign ?? 0 })
    : d.mode === 'duel'
    ? duelCreatedEvent({ ...common, express: o.express, perPart: o.length, scale: o.scaleIndex ? o.scale : null })
    : d.mode === 'relais'
    ? relaisCreatedEvent({ ...common, mode: d.mode, express: o.express, rounds: o.length, seriesMs: o.series * 1000 })
    : isCommonMode(d.mode)
    ? gpCreatedEvent({ ...common, mode: d.mode, think: d.think, express: o.express, perRound: o.length, points: o.scaleIndex ? o.scale : null })
    : gameCreatedEvent({ ...common, mode: d.mode, timer: d.timer, express: o.express, target: o.length, scale: o.scaleIndex ? o.scale : null });
  app.game = { events: [], state: { meta: null }, ui: { allowSeen, recorded: false } };
  dispatch(ev);
  sfx.jingle();
  go('game');
}

export function dispatch(ev) {
  const g = app.game;
  if (!g) return false;
  const r = applyEvent(g.state, ev);
  if (!r.accepted) { console.info('Action ignorée :', ev.type, r.reason); return false; }
  g.state = r.state;
  g.events.push(ev);
  if (g.state.step.name === 'podium' && !g.ui.recorded) recordEnd();
  persistGame();
  return true;
}

export function persistGame() {
  if (!app.game) return;
  app.db.set('game', { events: app.game.events, ui: { ...app.game.ui, paused: false } }).catch(e => console.warn('Sauvegarde impossible', e));
}

function recordEnd() {
  const g = app.game, s = g.state;
  g.ui.recorded = true;
  const ids = usedQuestionIds(s);
  const unitKeys = s.meta.units.map(unitKey);
  const themes = isDuel(s) ? s.blocks.flatMap(b => b.themes).filter(Boolean) : (s.rounds ?? []).map(r => r?.theme).filter(Boolean);
  const detail = { keys: unitKeys, names: s.meta.units.map(u => u.name), scores: scoresAny(s), themes: [...new Set(themes)], questions: ids.length };
  recordGame(app.soiree, { compoKey: s.meta.composition, compoLabel: compositionLabel(s.meta), unitKeys, winnerIdx: s.result.winners, mode: s.meta.mode, questionIds: ids, detail });
  app.seenEver = mergeSeenEver(app.seenEver, ids);
  if (isDuel(s)) {
    // Historique des thèmes : pour le Fauteuil, seuls les deux finalistes figurent (indices 0 et 1 = s.fin).
    const fin = s.fin ?? [0, 1];
    const fi = (u) => fin.indexOf(u);
    app.duelHistory = [...app.duelHistory, {
      at: new Date().toISOString(), mode: s.meta.mode, names: fin.map(u => s.meta.units[u].name),
      themes: s.blocks.filter(b => b.round > 0).flatMap(b => b.round === 1 ? [b.themes.find(Boolean)] : fin.map(u => b.themes[u])),
      blocks: s.blocks.map(b => {
        const sc = blockScores(s, b.round, b.part);
        const qualifF = isFauteuil(s) && b.round < 2;
        return { round: b.round, part: b.part, themes: qualifF ? [b.themes.find(Boolean), b.themes.find(Boolean)] : fin.map(u => b.themes[u]), scores: qualifF ? [] : fin.map(u => sc[u]), qualif: qualifF || undefined };
      }),
      chooser: s.chooser == null ? null : fi(s.chooser), chooserBy: s.chooserBy, winners: s.result.winners.map(fi), shared: s.result.shared,
    }].slice(-300);
    app.db.set('duelHistory', app.duelHistory);
  }
  if (isFauteuil(s)) {
    // Le vainqueur s'assoit dans le Fauteuil ; changer de joueurs ou d'équipes le libère (autre composition).
    const r = s.result, w = r.shared ? null : r.winners[0];
    app.soiree.fauteuil = w == null ? null : { compo: s.meta.composition, unit: unitKey(s.meta.units[w]), name: s.meta.units[w].name, reign: r.kept ? (s.meta.reign ?? 0) + 1 : 0 };
  }
  saveSoiree();
  app.db.set('seenEver', app.seenEver);
}

export function unitKey(u) { return u.members?.slice().sort().join('+') || u.id; }
export function compositionLabel(meta) {
  return meta.config === 'solo' ? `${meta.units.length} joueurs` : `${meta.units.length} équipes : ${meta.units.map(u => u.name).join(', ')}`;
}

function roundSize(s, round) {
  if (isRelais(s)) return { tours: s.meta.plan.perSeries, units: s.meta.units.length };
  return isCommon(s) ? { tours: s.meta.plan.perRound[round], units: 1 } : { tours: s.meta.plan.toursPerRound[round], units: s.meta.units.length };
}
export function currentProposals() {
  const s = app.game.state, round = s.step.round;
  const { tours, units } = roundSize(s, round);
  const played = s.rounds.map(r => r?.theme).filter(Boolean);
  return voteProposals(app.bank, { seed: s.meta.seed, round, difficulty: s.meta.difficulty, tours, units, excluded: excludedSet(), played });
}

/** Clôt le vote : calcule le gagnant (tirage si égalité), réserve les questions, enregistre l'événement. */
export function lockVote(proposals, counts) {
  const s = app.game.state, round = s.step.round;
  const { tours, units } = roundSize(s, round);
  const { winner, tied } = voteWinner(s.meta.seed, round, proposals, counts);
  const reservation = reserveRound(app.bank, { seed: s.meta.seed, round, theme: winner, difficulty: s.meta.difficulty, tours, units, excluded: excludedSet(), seenEver: app.seenEver });
  if (!reservation) return { ok: false };
  const base = { type: 'VOTE_LOCKED', round, proposals, counts, theme: winner, tied: tied.length > 1 ? tied : [] };
  dispatch(isCommon(s) ? { ...base, items: reservation.map(r => ({ id: r.ids[0], level: r.level })) } : { ...base, reservation });
  return { ok: true, winner, tied };
}

export function startTiebreak() {
  const s = app.game.state, series = s.step.series;
  if (isDuel(s)) {
    // Mort subite en Cash (finale, ou barrage du Fauteuil) : une question de Quiz général par unité, qui accepte une réponse orale.
    const who = tbUnits(s);
    let list = questionsOf(app.bank, GENERAL_KEY, excludedSet({ allowSeen: true })).filter(q => q.oralOk !== false);
    const rng = rngFor(s.meta.seed, s.step.kind === 'qualif' ? 'barrage' : 'duel-tb', series);
    list = list.map(q => ({ q, r: rng() })).sort((a, b) => (app.seenEver[a.q.id] ?? 0) - (app.seenEver[b.q.id] ?? 0) || a.r - b.r).map(x => x.q.id);
    if (list.length < who.length) return dispatch({ type: 'TB_SHARED', series });
    const ids = Array(s.meta.units.length).fill(null);
    who.forEach((u, i) => { ids[u] = list[i]; });
    return dispatch({ type: 'TB_STARTED', series, ids });
  }
  if (isRelais(s)) {
    const k = s.step.units.length;
    const ex = excludedSet({ allowSeen: true });
    const res = reserveRound(app.bank, { seed: s.meta.seed, round: `tb${series}`, theme: QUIZ_GENERAL.id, difficulty: s.meta.difficulty, tours: RL.tbPerSeries, units: k, excluded: ex, seenEver: app.seenEver })
      ?? reserveRound(app.bank, { seed: s.meta.seed, round: `tb${series}`, theme: QUIZ_GENERAL.id, difficulty: 'melange', tours: RL.tbPerSeries, units: k, excluded: ex, seenEver: app.seenEver });
    return res ? dispatch({ type: 'TB_STARTED', series, units: s.step.units, reservation: res }) : dispatch({ type: 'TB_SHARED', series });
  }
  if (isCommon(s)) {
    const ids = reserveTiebreak(app.bank, { seed: s.meta.seed, series, difficulty: s.meta.difficulty, count: 1, excluded: excludedSet({ allowSeen: true }), seenEver: app.seenEver });
    return ids ? dispatch({ type: 'TB_STARTED', series, qid: ids[0] }) : dispatch({ type: 'TB_SHARED', series });
  }
  const ids = reserveTiebreak(app.bank, { seed: s.meta.seed, series, difficulty: s.meta.difficulty, count: s.step.units.length, excluded: excludedSet({ allowSeen: true }), seenEver: app.seenEver });
  if (!ids) return dispatch({ type: 'TB_SHARED', series });
  return dispatch({ type: 'TB_STARTED', series, units: s.step.units, ids });
}

/** Porte-parole (équipe) ou joueur pour un tour donné. */
export function speakerFor(state, turnIndex) {
  const t = state.turns[turnIndex];
  const unit = state.meta.units[t.unit];
  if (state.meta.config === 'solo') return unit.name;
  const before = state.turns.filter(x => x.unit === t.unit && x.index < turnIndex).length;
  return personName(spokesperson(unit, before)) || null;
}

/** Unité qui valide une réponse orale : celle qui joue juste après (elle reçoit le téléphone). */
export function validatorFor(state, turnIndex) {
  if (isDuel(state)) {
    // Duel et finale du Fauteuil : l'adversaire. Qualifications du Fauteuil : le champion s'il y en a un.
    const t = state.turns[turnIndex];
    if (state.fin && (t.round === 2 || (t.tb && t.tb.kind !== 'qualif'))) return state.meta.units[opponent(state, t.unit)];
    if (state.meta.champion != null) return state.meta.units[state.meta.champion];
  }
  const next = state.turns[turnIndex + 1];
  const cur = state.turns[turnIndex];
  const idx = next && next.unit !== cur.unit ? next.unit : state.meta.order.find(u => u !== cur.unit);
  return state.meta.units[idx];
}

/** Sprint du Grand Pari : réserve jusqu'à GP.sprintMax (15) Vrai/Faux jamais vus, à la difficulté choisie (sinon tous niveaux). */
export function startSprint() {
  const s = app.game.state;
  const ex = excludedSet();
  let list = vfPool(s.meta.difficulty, ex);
  if (list.length < GP.sprintMax) list = app.bank.vf.filter(q => !ex.has(q.id));
  const rng = rngFor(s.meta.seed, 'sprint');
  const ids = list.map(q => ({ q, r: rng() })).sort((a, b) => (app.seenEver[a.q.id] ?? 0) - (app.seenEver[b.q.id] ?? 0) || a.r - b.r).slice(0, GP.sprintMax).map(x => x.q.id);
  return dispatch({ type: 'SPRINT_STARTED', ids });
}
/** Tirage reproductible du joker du palier 3. */
export function palierDraw(s, unit, k) { return pick(rngFor(s.meta.seed, 'palier3', unit, k), ['echo', 'double', 'bouclier', 'vol']); }

// ---------- Duel : manches, thèmes et historique ----------
function duelExcluded() {
  const strict = excludedSet();
  return [strict, excludedSet({ allowSeen: true })];
}
const duelCounts = () => playCounts(app.duelHistory);

/** Manche 1 (Quiz général) ou manche 2 (thème précis tiré au sort, le même pour les deux). */
export function duelStartRound() {
  const s = app.game.state, round = s.step.round, per = perOfRound(s, round);
  const players = playersOf(s, round);
  for (const ex of duelExcluded()) {
    const key = round === 0 ? GENERAL_KEY : drawTheme(app.bank, { seed: s.meta.seed, label: 'm2', need: per * players.length, excluded: ex, banned: bannedThemes(s), counts: duelCounts() });
    if (!key) continue;
    const r = reserveDuel(app.bank, { seed: s.meta.seed, label: `m${round}`, keys: players.map(() => key), difficulty: s.meta.difficulty, count: per, excluded: ex, seenEver: app.seenEver });
    if (r) return dispatch({ type: 'ROUND_STARTED', round, part: 0, ...byUnit(s, players, players.map(() => key), r) });
  }
  return false;
}
/** Remet les tableaux « par joueur » dans l'ordre des unités (case vide pour celles qui ne jouent pas). */
function byUnit(s, players, keys, r) {
  const n = s.meta.units.length;
  const themes = Array(n).fill(null), ids = Array(n).fill(null), levels = Array(n).fill(null);
  players.forEach((u, i) => { themes[u] = keys[i]; ids[u] = r.ids[i]; levels[u] = r.levels[i]; });
  return { themes, ids, levels };
}

/** Manche 3 : propose jusqu'à 4 thèmes pour la partie en cours. */
export function duelOffer() {
  const s = app.game.state, part = s.step.part, per = s.meta.plan.perPart;
  const played = new Set(s.blocks.flatMap(b => b.themes));
  for (const ex of duelExcluded()) {
    const { list } = offerThemes(app.bank, { seed: s.meta.seed, label: `p${part}`, need: per, excluded: ex, banned: bannedThemes(s), played, counts: duelCounts() }, DUEL.proposals);
    if (list.length >= 2) return dispatch({ type: 'THEMES_OFFERED', part, proposals: list });
  }
  return false;
}

/** Manche 3 : réserve les questions de chacun sur son thème et lance la partie. */
export function duelStartPart() {
  const s = app.game.state, part = s.step.part, keys = s.fin.map(u => s.parts[part].assigned[u]);
  for (const ex of duelExcluded()) {
    const r = reserveDuel(app.bank, { seed: s.meta.seed, label: `p${part}`, keys, difficulty: s.meta.difficulty, count: s.meta.plan.perPart, excluded: ex, seenEver: app.seenEver });
    if (r) return dispatch({ type: 'ROUND_STARTED', round: 2, part, ...byUnit(s, s.fin, keys, r) });
  }
  return false;
}

/** Fauteuil : champion en place pour la composition du brouillon ({ index, reign, name }) ou null. */
export function fauteuilChampion(d = app.draft) {
  const f = app.soiree?.fauteuil;
  if (!f || !d) return null;
  const units = buildUnits(d);
  if (units.length < FAUTEUIL.minUnits || compositionKey(d.config, units) !== f.compo) return null;
  const index = units.findIndex(u => unitKey(u) === f.unit);
  return index < 0 ? null : { index, reign: f.reign ?? 0, name: units[index].name };
}
export async function releaseFauteuil() { if (app.soiree) { app.soiree.fauteuil = null; await saveSoiree(); } }

export async function clearDuelHistory() { app.duelHistory = []; await app.db.set('duelHistory', []); }

export function rematch() {
  const m = app.game.state.meta;
  const base = app.draft ?? startDraftFromSoiree();
  // Même partie : mêmes réglages (longueur, barème, thèmes) que celle qui vient de se terminer.
  app.draft = { ...base, mode: m.mode, config: m.config, difficulty: m.difficulty, express: m.express, timer: m.timer ?? 0, think: m.think ?? 15,
    opts: { ...(base.opts ?? {}), [m.mode]: { ...(m.opts ?? {}) } }, themesOff: [...(m.themesOff ?? [])] };
  startGame({ allowSeen: false });
}

export async function abandonGame() {
  app.game = null;
  await app.db.del('game');
}

// ---------- Questions : import de paquets privés ----------
export async function addPrivatePack(result) {
  const pack = { ...result.pack, prive: true, importeLe: new Date().toISOString().slice(0, 10) };
  app.privatePacks = app.privatePacks.filter(p => p.pack.id !== pack.id).concat([{ pack, questions: result.valid }]);
  await app.db.set('packs', app.privatePacks);
  rebuildBank();
}
export async function removePrivatePack(id) {
  app.privatePacks = app.privatePacks.filter(p => p.pack.id !== id);
  await app.db.set('packs', app.privatePacks);
  rebuildBank();
}
/** Éditeur : enregistre un paquet privé complet (création ou mise à jour), sans toucher aux autres. */
export async function savePrivatePack(pack, questions) {
  const entry = { pack: { ...pack, prive: true, modifieLe: new Date().toISOString().slice(0, 10) }, questions };
  const i = app.privatePacks.findIndex(p => p.pack.id === pack.id);
  app.privatePacks = i < 0 ? [...app.privatePacks, entry] : app.privatePacks.map((p, k) => (k === i ? entry : p));
  await app.db.set('packs', app.privatePacks);
  rebuildBank();
}
/** Thèmes perso déjà déclarés par les paquets privés : { id: { label, icon } }. */
export function customThemes() {
  const out = {};
  for (const p of app.privatePacks) Object.assign(out, p.pack.themes ?? {});
  return out;
}
export async function contestQuestion(qid) {
  if (!app.settings.contested.includes(qid)) await saveSettings({ contested: [...app.settings.contested, qid] });
}

// ---------- Sauvegarde manuelle et effacement ----------
export async function exportBackup() {
  return {
    format: 'quiz-party/sauvegarde', version: VERSION, exporteLe: new Date().toISOString(),
    settings: app.settings, soiree: app.soiree, seenEver: app.seenEver, packs: app.privatePacks, duelHistory: app.duelHistory,
    game: app.game ? { events: app.game.events, ui: app.game.ui } : null,
  };
}
export async function importBackup(data) {
  if (data?.format !== 'quiz-party/sauvegarde') throw new Error('Ce fichier n’est pas une sauvegarde Quiz Party.');
  if (data.game?.events) replayEvents(data.game.events); // vérifie que la partie est relisible
  await app.db.set('settings', data.settings ?? {});
  if (data.soiree) await app.db.set('soiree', data.soiree); else await app.db.del('soiree');
  await app.db.set('seenEver', data.seenEver ?? {});
  await app.db.set('packs', data.packs ?? []);
  await app.db.set('duelHistory', data.duelHistory ?? []);
  if (data.game) await app.db.set('game', data.game); else await app.db.del('game');
}
export async function eraseEvening() {
  await app.db.del('soiree'); await app.db.del('game'); await app.db.del('live');
  app.soiree = null; app.game = null; app.draft = null; app.live?.conn?.close(); app.live = null; app.liveSaved = null;
}
export async function eraseAll() {
  for (const k of await app.db.keys()) await app.db.del(k);
  app.soiree = null; app.game = null; app.draft = null; app.privatePacks = []; app.seenEver = {}; app.duelHistory = [];
  app.live?.conn?.close(); app.live = null; app.liveSaved = null;
  app.settings = { sound: false, reduceMotion: false, contested: [] };
  setSound(false); applyMotion(); rebuildBank();
}

export { standings, scores, LIMITS, standingsAny, scoresAny, isCommon, isRelais, isDuel, isFauteuil };
