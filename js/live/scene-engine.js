// Moteur de « Tous en scène » (v0.3.0), exécuté par le service connecté (Durable Object Cloudflare).
// Module pur et autonome : aucune dépendance, horloge injectée (ctx.now). Le même fichier est copié dans le
// service (quiz-party-live/src/) et testé sous Node avec une horloge simulée.
//
// Règles : docs/REGLES_DU_JEU.md §5 (décisions D7, D13, D13 bis, D15, D16).

export const SCENE = {
  perRound: [10, 10, 10], expressPerRound: [4, 4, 4],
  points: [1, 2, 3], speedBonus: [3, 2, 1],
  tieMs: 100, jokerMs: 10000, answerMs: 15000, topDelayMs: 1000, buzzWindowMs: 8000,
  holdMs: 5000, reopenMs: 5000, falseStartMs: 1000, voteMs: 30000, logeMs: 20000,
  startHand: { reduction: 2, double: 2, blocage: 2, vol: 2 },
  jokers: ['reduction', 'double', 'blocage', 'vol'],
  logesAfter: 10,          // index de Q11 : les Loges ont lieu avant Q12
  tiebreakSeries: 3,
};

// ---------- Aléa reproductible (copie de js/core/rng.js, pour l'autonomie du module) ----------
function hashString(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function rngFor(seed, ...labels) {
  let a = hashString(String(seed) + '|' + labels.join('|'));
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(rng, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- Création ----------
export function createSalon({ code, seed, units, settings = {}, hostToken, now }) {
  const perRound = settings.express ? SCENE.expressPerRound : SCENE.perRound;
  const s = {
    v: 1, code, seed, createdAt: now, lastActivity: now,
    units: units.map(u => ({ id: u.id, name: String(u.name).slice(0, 24), emblem: u.emblem ?? '●', color: u.color ?? '#FFC93C', members: u.members ?? [] })),
    seats: units.map(() => ({ token: null, connected: false, joinedAt: null })),
    host: 0, hostToken,
    settings: { difficulty: settings.difficulty ?? 'melange', express: !!settings.express },
    plan: { perRound, total: perRound.reduce((a, b) => a + b, 0), rounds: perRound.length },
    phase: 'lobby', deadline: null, paused: null,
    round: 0, n: -1, rounds: [], questions: [],
    hands: units.map(() => ({ ...SCENE.startHand })), scores: units.map(() => 0), history: [],
    q: null, vote: null, loges: null, tiebreak: null, result: null,
  };
  return s;
}

// ---------- Traitement d'un message ----------
/**
 * ctx = { now, token } ; msg = { type, ... }. Renvoie { state, error? }.
 * Messages : join, leave, start, proposals, vote, questions, joker, answer, buzz, pick, next, resume, tick.
 */
export function handle(state, msg, ctx) {
  const s = structuredClone(state);
  const now = ctx.now;
  s.lastActivity = now;
  const seat = s.seats.findIndex(x => x.token && x.token === ctx.token);
  const isHost = seat >= 0 && seat === s.host;
  const err = (e) => ({ state, error: e });
  const paused = !!s.paused;
  switch (msg.type) {
    case 'join': {
      const u = msg.unit;
      if (!(u >= 0 && u < s.units.length)) return err('siège inconnu');
      if (!ctx.token) return err('jeton manquant');
      const target = s.seats[u];
      if (target.token && target.token !== ctx.token) return err('siège déjà pris');
      if (seat >= 0 && seat !== u) {
        if (s.phase !== 'lobby') return err('changement de siège impossible en cours de partie');
        s.seats[seat] = { token: null, connected: false, joinedAt: null };
      }
      s.seats[u] = { token: ctx.token, connected: true, joinedAt: target.joinedAt ?? now };
      if (ctx.token === s.hostToken) s.host = u;
      if (s.paused && u === s.host && s.paused.reason === 'hote') { /* l'hôte revient : il reprendra à la main */ }
      return { state: s };
    }
    case 'connected': {
      if (seat < 0) return err('inconnu');
      s.seats[seat].connected = !!msg.value;
      if (!msg.value) onDisconnect(s, seat, now);
      return { state: s };
    }
    case 'start': {
      if (!isHost || s.phase !== 'lobby') return err('démarrage impossible');
      if (s.seats.some(x => !x.token)) return err('tous les sièges doivent être pris');
      s.phase = 'vote-proposals'; s.round = 0;
      return { state: s };
    }
    case 'resume': {
      if (!isHost || !s.paused) return err('rien à reprendre');
      s.deadline = s.paused.remaining != null ? now + s.paused.remaining : null;
      s.paused = null;
      return { state: s };
    }
    case 'tick': if (!paused) onTick(s, now); return { state: s };
  }
  if (paused) return err('partie en pause');
  if (seat < 0) return err('vous n’avez pas de siège');
  switch (msg.type) {
    case 'proposals': {
      if (s.phase !== 'vote-proposals' || msg.round !== s.round || !Array.isArray(msg.proposals) || !msg.proposals.length) return err('propositions inattendues');
      s.vote = { round: s.round, proposals: msg.proposals.slice(0, 4).map(p => ({ id: String(p.id), label: String(p.label ?? p.id), icon: String(p.icon ?? '') })), votes: {} };
      s.phase = 'vote'; s.deadline = now + SCENE.voteMs;
      return { state: s };
    }
    case 'vote': {
      if (s.phase !== 'vote' || !s.vote.proposals.some(p => p.id === msg.theme)) return err('vote impossible');
      s.vote.votes[seat] = msg.theme;
      if (connectedSeats(s).every(u => s.vote.votes[u] !== undefined)) closeVote(s, now);
      return { state: s };
    }
    case 'questions': {
      if (s.phase !== 'await-questions' || msg.round !== s.round) return err('questions inattendues');
      const need = s.plan.perRound[s.round];
      if (!Array.isArray(msg.list) || msg.list.length !== need || !msg.list.every(validQuestion)) return err('liste de questions invalide');
      for (const q of msg.list) s.questions.push({ ...cleanQuestion(q), round: s.round });
      beginQuestion(s, s.questions.length - need, now);
      return { state: s };
    }
    case 'tbquestion': {
      if (s.phase !== 'tb-await' || !validQuestion(msg.question)) return err('question de départage inattendue');
      s.tiebreak.question = cleanQuestion(msg.question);
      startBuzz(s, now, { tiebreak: true });
      return { state: s };
    }
    case 'joker': {
      if (s.phase !== 'joker') return err('les jokers sont fermés');
      const j = msg.joker;
      if (j == null) { s.q.jokerChoices[seat] = { type: null, t: now }; }
      else {
        if (!SCENE.jokers.includes(j.type) || (s.hands[seat][j.type] ?? 0) < 1) return err('joker absent de la main');
        if ((j.type === 'blocage' || j.type === 'vol') && !(Number.isInteger(j.target) && j.target !== seat && j.target >= 0 && j.target < s.units.length)) return err('cible invalide');
        s.q.jokerChoices[seat] = { type: j.type, target: j.target ?? null, t: now };
      }
      if (connectedSeats(s).every(u => s.q.jokerChoices[u] !== undefined)) closeJokers(s, now);
      return { state: s };
    }
    case 'answer': return onAnswer(s, seat, msg.choice, now) ?? { state: s };
    case 'buzz': return onBuzz(s, seat, now) ?? { state: s };
    case 'pick': {
      const L = s.loges;
      if (s.phase !== 'loges' || L.order[L.turn] !== seat || !(msg.index >= 0 && msg.index < L.contents.length) || L.taken[msg.index] != null) return err('loge indisponible');
      pickLoge(s, seat, msg.index, now);
      return { state: s };
    }
    case 'next': {
      const hostOk = isHost || !s.seats[s.host]?.connected;
      if (!hostOk) return err('seul l’hôte enchaîne');
      if (s.phase === 'reveal') afterReveal(s, now);
      else if (s.phase === 'loges-done') advance(s, s.n + 1, now);
      else if (s.phase === 'tb-reveal') afterTiebreakQuestion(s, now);
      else return err('rien à enchaîner');
      return { state: s };
    }
  }
  return err(`message inconnu ${msg.type}`);
}

function validQuestion(q) {
  return q && typeof q.id === 'string' && typeof q.question === 'string' && Array.isArray(q.choix) && q.choix.length === 4 && [0, 1, 2, 3].includes(q.solution);
}
function cleanQuestion(q) {
  return { id: q.id, question: String(q.question), choix: q.choix.map(String), solution: q.solution, explication: String(q.explication ?? ''), theme: String(q.theme ?? ''), sousTheme: String(q.sousTheme ?? ''), niveau: q.niveau ?? 2, typeReponse: q.typeReponse ?? 'autre' };
}
export function connectedSeats(s) { return s.seats.map((x, u) => (x.connected ? u : -1)).filter(u => u >= 0); }

// ---------- Déconnexion, pause, hôte ----------
function onDisconnect(s, seat, now) {
  if (seat === s.host && !['lobby', 'podium'].includes(s.phase)) {
    if (!s.paused) s.paused = { reason: 'hote', remaining: s.deadline != null ? Math.max(0, s.deadline - now) : null, since: now };
    s.deadline = null;
    // Élection : le pupitre connecté le plus ancien devient hôte (il pourra reprendre).
    const cands = connectedSeats(s).sort((a, b) => (s.seats[a].joinedAt ?? 0) - (s.seats[b].joinedAt ?? 0));
    if (cands.length) s.host = cands[0];
  } else if (s.phase === 'joker' && connectedSeats(s).every(u => s.q.jokerChoices[u] !== undefined)) closeJokers(s, now);
  else if (s.phase === 'question' && eligibleAnswerers(s).filter(u => s.seats[u].connected).every(u => s.q.answers[u])) closeQuestion(s, now);
}

// ---------- Vote ----------
function closeVote(s, now) {
  const counts = Object.fromEntries(s.vote.proposals.map(p => [p.id, 0]));
  for (const t of Object.values(s.vote.votes)) counts[t]++;
  const max = Math.max(...Object.values(counts));
  const tied = s.vote.proposals.map(p => p.id).filter(id => counts[id] === max);
  const winner = tied.length === 1 ? tied[0] : tied[Math.floor(rngFor(s.seed, 'roue', s.round)() * tied.length)];
  s.rounds[s.round] = { theme: winner, label: s.vote.proposals.find(p => p.id === winner).label, counts, tied: tied.length > 1 ? tied : [] };
  s.phase = 'await-questions'; s.deadline = null;
}

// ---------- Question : jokers ----------
function hasAnyJoker(s) { return s.hands.some(h => Object.values(h).some(n => n > 0)); }

function beginQuestion(s, n, now) {
  s.n = n;
  s.q = { n, jokerChoices: {}, jokers: {}, refunded: [], blockedBy: {}, reductions: {}, answers: {}, buzz: null, simultaneous: false, openedAt: null };
  if (hasAnyJoker(s)) { s.phase = 'joker'; s.deadline = now + SCENE.jokerMs; }
  else openQuestion(s, now);
}

function closeJokers(s, now) {
  const q = s.q, cur = s.questions[q.n];
  const choices = Object.entries(q.jokerChoices).filter(([, c]) => c.type).map(([u, c]) => ({ u: Number(u), ...c })).sort((a, b) => a.t - b.t || a.u - b.u);
  // 1. Blocages : le premier annoncé sur une cible compte, les suivants sont rendus.
  for (const c of choices.filter(c => c.type === 'blocage')) {
    if (q.blockedBy[c.target] != null) { q.refunded.push({ u: c.u, type: c.type, reason: 'cible déjà bloquée' }); continue; }
    q.blockedBy[c.target] = c.u; q.jokers[c.u] = { type: 'blocage', target: c.target };
  }
  // 2. Les autres jokers ; une unité bloquée récupère le sien.
  for (const c of choices.filter(c => c.type !== 'blocage')) {
    if (q.blockedBy[c.u] != null) { q.refunded.push({ u: c.u, type: c.type, reason: 'unité bloquée' }); continue; }
    q.jokers[c.u] = { type: c.type, target: c.target ?? null };
  }
  // Un bloqueur lui-même bloqué récupère aussi son Blocage.
  for (const [target, by] of Object.entries(q.blockedBy)) {
    if (q.blockedBy[by] != null) { delete q.blockedBy[target]; delete q.jokers[by]; q.refunded.push({ u: by, type: 'blocage', reason: 'unité bloquée' }); }
  }
  for (const [u, j] of Object.entries(q.jokers)) s.hands[u][j.type]--;
  for (const [u, j] of Object.entries(q.jokers)) {
    if (j.type !== 'reduction') continue;
    const rng = rngFor(s.seed, 'reduction', q.n, u);
    const decoys = [0, 1, 2, 3].filter(i => i !== cur.solution);
    q.reductions[u] = shuffle(rng, [cur.solution, decoys[Math.floor(rng() * 3)]]).sort((a, b) => a - b);
  }
  openQuestion(s, now);
}

function openQuestion(s, now) {
  const r = s.questions[s.n].round;
  s.q.openedAt = now;
  if (r < 2) { s.phase = 'question'; s.deadline = now + SCENE.answerMs; }
  else startBuzz(s, now, {});
}

function eligibleAnswerers(s) {
  if (s.phase.startsWith('tb') || s.tiebreak?.active) return s.tiebreak.units;
  return s.units.map((_, u) => u).filter(u => s.q?.blockedBy[u] == null);
}

// ---------- Réponses (manches 1 et 2, buzz simultané) ----------
function onAnswer(s, seat, choice, now) {
  if (![0, 1, 2, 3].includes(choice) && choice !== 'pass') return { state: s, error: 'réponse invalide' };
  if (s.phase === 'question') {
    if (!eligibleAnswerers(s).includes(seat)) return { state: s, error: 'vous êtes bloqués pour cette question' };
    if (s.q.answers[seat]) return { state: s, error: 'réponse déjà envoyée' };
    if (s.q.reductions[seat] && choice !== 'pass' && !s.q.reductions[seat].includes(choice)) return { state: s, error: 'proposition retirée' };
    s.q.answers[seat] = { choice, t: now };
    if (eligibleAnswerers(s).filter(u => s.seats[u].connected).every(u => s.q.answers[u])) closeQuestion(s, now);
    return null;
  }
  if (s.phase === 'buzz-hold' || s.phase === 'tb-hold') {
    const b = currentBuzz(s);
    if (b.holder !== seat) return { state: s, error: 'ce n’est pas votre main' };
    if (choice !== 'pass' && b.struck.includes(choice)) return { state: s, error: 'proposition déjà barrée' };
    if (s.phase === 'buzz-hold' && s.q.reductions[seat] && choice !== 'pass' && !s.q.reductions[seat].includes(choice)) return { state: s, error: 'proposition retirée' };
    resolveHold(s, choice, now);
    return null;
  }
  return { state: s, error: 'pas de question ouverte' };
}

// ---------- Buzzer (manche 3 et départage) ----------
function currentBuzz(s) { return s.tiebreak?.active ? s.tiebreak.buzz : s.q.buzz; }
function currentQuestion(s) { return s.tiebreak?.active ? s.tiebreak.question : s.questions[s.n]; }

function startBuzz(s, now, { tiebreak = false }) {
  const b = { topAt: now + SCENE.topDelayMs, order: [], holder: null, tried: [], struck: [], falseStart: {}, passed: false, reopen: false, winner: null, wrongs: [] };
  if (tiebreak) { s.tiebreak.active = true; s.tiebreak.buzz = b; s.phase = 'tb-buzz'; }
  else { s.q.buzz = b; s.phase = 'buzz'; }
  s.deadline = b.topAt + SCENE.buzzWindowMs;
}

function onBuzz(s, seat, now) {
  if (s.phase !== 'buzz' && s.phase !== 'tb-buzz') return { state: s, error: 'buzzer fermé' };
  const b = currentBuzz(s);
  if (!eligibleAnswerers(s).includes(seat)) return { state: s, error: 'vous ne pouvez pas buzzer' };
  if (now < b.topAt) { b.falseStart[seat] = b.topAt + SCENE.falseStartMs; return { state: s, error: 'faux départ' }; } // privé de buzzer 1 s après le TOP
  if ((b.falseStart[seat] ?? 0) > now) return { state: s, error: 'faux départ : patientez' };
  if (b.tried.includes(seat) || b.order.some(o => o.u === seat)) return { state: s, error: 'buzz déjà enregistré' };
  b.order.push({ u: seat, t: now });
  const first = b.order.filter(o => !b.tried.includes(o.u))[0];
  s.deadline = Math.min(s.deadline ?? Infinity, first.t + SCENE.tieMs);
  return null;
}

function resolveBuzzWindow(s, now) {
  const b = currentBuzz(s);
  const fresh = b.order.filter(o => !b.tried.includes(o.u));
  if (!fresh.length) return closeBuzzQuestion(s, now); // personne n'a buzzé
  const first = fresh[0];
  if (now < first.t + SCENE.tieMs) { s.deadline = first.t + SCENE.tieMs; return; }
  const close = fresh.filter(o => o.t - first.t < SCENE.tieMs);
  if (close.length >= 2 && !b.reopen && !s.tiebreak?.active) {
    // Buzz simultanés : la question est posée à tous, sans buzzer, pour 1 point.
    s.q.simultaneous = true; s.q.buzz.simultaneousUnits = close.map(o => o.u);
    s.phase = 'question'; s.deadline = now + SCENE.answerMs;
    return;
  }
  b.holder = first.u;
  s.phase = s.tiebreak?.active ? 'tb-hold' : 'buzz-hold';
  s.deadline = now + SCENE.holdMs;
}

function resolveHold(s, choice, now) {
  const b = currentBuzz(s), cur = currentQuestion(s);
  const ok = choice === cur.solution;
  if (ok) { b.winner = b.holder; b.winnerChoice = choice; return closeBuzzQuestion(s, now); }
  b.wrongs.push({ u: b.holder, choice });
  if (choice !== 'pass' && choice != null) b.struck.push(choice);
  b.tried.push(b.holder); b.holder = null;
  if (b.passed && !s.tiebreak?.active) return closeBuzzQuestion(s, now); // la main ne passe qu'une fois
  b.passed = true;
  const next = b.order.find(o => !b.tried.includes(o.u) && eligibleAnswerers(s).includes(o.u));
  if (next) { b.holder = next.u; s.phase = s.tiebreak?.active ? 'tb-hold' : 'buzz-hold'; s.deadline = now + SCENE.holdMs; return; }
  // Personne d'autre n'avait buzzé : réouverture du buzzer pendant 5 s.
  const left = eligibleAnswerers(s).filter(u => !b.tried.includes(u));
  if (!left.length) return closeBuzzQuestion(s, now);
  b.reopen = true; b.topAt = now; s.phase = s.tiebreak?.active ? 'tb-buzz' : 'buzz'; s.deadline = now + SCENE.reopenMs;
}

function closeBuzzQuestion(s, now) {
  if (s.tiebreak?.active) return closeTiebreakQuestion(s, now);
  closeQuestion(s, now);
}

// ---------- Horloge ----------
function onTick(s, now) {
  if (s.deadline == null || now < s.deadline) return;
  switch (s.phase) {
    case 'vote': closeVote(s, now); break;
    case 'joker': closeJokers(s, now); break;
    case 'question': closeQuestion(s, now); break;
    case 'buzz': case 'tb-buzz': resolveBuzzWindow(s, now); break;
    case 'buzz-hold': case 'tb-hold': resolveHold(s, null, now); break;
    case 'loges': { const L = s.loges; pickLoge(s, L.order[L.turn], L.taken.findIndex(x => x == null), now, true); break; }
  }
}

// ---------- Barème ----------
function closeQuestion(s, now) {
  const q = s.q, cur = s.questions[q.n], r = cur.round, n = s.units.length;
  const gained = Array(n).fill(0), details = [];
  const ranked = [];
  for (let u = 0; u < n; u++) {
    const a = q.answers[u];
    const d = { blocked: q.blockedBy[u] != null, blockedBy: q.blockedBy[u] ?? null, choice: a?.choice ?? null, t: a ? a.t - q.openedAt : null, ok: false, base: 0, bonus: 0, rank: null, doubled: false, volGain: 0, volLost: 0, joker: q.jokers[u] ?? null, reduction: q.reductions[u] ?? null };
    if (r < 2 || q.simultaneous) {
      d.ok = !!a && a.choice === cur.solution;
      if (d.ok) { d.base = q.simultaneous ? 1 : SCENE.points[r]; ranked.push({ u, t: a.t }); }
    } else {
      d.ok = q.buzz.winner === u;
      if (d.ok) { d.base = SCENE.points[r]; d.choice = q.buzz.winnerChoice; }
      const w = q.buzz.wrongs.find(x => x.u === u); if (w) d.choice = w.choice;
    }
    details.push(d);
  }
  // Bonus de rapidité (manche 2) : rangs par ordre de réception, ex æquo à moins de 100 ms.
  if (r === 1 && !q.simultaneous) {
    ranked.sort((a, b) => a.t - b.t || a.u - b.u);
    let group = -1, groupStart = -Infinity;
    for (const x of ranked) {
      if (x.t - groupStart >= SCENE.tieMs) { group++; groupStart = x.t; }
      details[x.u].rank = group + 1;
      details[x.u].bonus = SCENE.speedBonus[group] ?? 0;
    }
  }
  for (let u = 0; u < n; u++) gained[u] = details[u].base + details[u].bonus;
  for (let u = 0; u < n; u++) if (q.jokers[u]?.type === 'double' && gained[u] > 0) { gained[u] *= 2; details[u].doubled = true; }
  // Vol : le premier voleur annoncé prend les points de sa cible ; rien si la cible ne gagne rien.
  const thefts = Object.entries(q.jokers).filter(([, j]) => j.type === 'vol').map(([u, j]) => ({ u: Number(u), target: j.target, t: q.jokerChoices[u]?.t ?? 0 })).sort((a, b) => a.t - b.t || a.u - b.u);
  const robbed = new Set();
  for (const th of thefts) {
    if (robbed.has(th.target) || gained[th.target] <= 0) continue;
    gained[th.u] += gained[th.target]; details[th.u].volGain = gained[th.target]; details[th.target].volLost = gained[th.target];
    gained[th.target] = 0; robbed.add(th.target);
  }
  for (let u = 0; u < n; u++) s.scores[u] += gained[u];
  s.history.push({ n: q.n, gained, details, solution: cur.solution, buzz: q.buzz ? { order: q.buzz.order.map(o => ({ u: o.u, t: o.t - q.buzz.topAt })), wrongs: q.buzz.wrongs, struck: q.buzz.struck, winner: q.buzz.winner, simultaneous: q.simultaneous ? q.buzz.simultaneousUnits : null } : null, refunded: q.refunded });
  s.phase = 'reveal'; s.deadline = null;
}

function afterReveal(s, now) {
  if (s.n === SCENE.logesAfter && !s.loges && s.plan.total > SCENE.logesAfter + 1) return startLoges(s, now);
  advance(s, s.n + 1, now);
}

function advance(s, n, now) {
  if (n < s.questions.length) return beginQuestion(s, n, now);
  if (s.questions.length >= s.plan.total) return endGame(s, now);
  s.round++; s.phase = 'vote-proposals'; s.deadline = null; s.vote = null;
}

// ---------- Les Loges (avant Q12) ----------
function startLoges(s, now) {
  const n = s.units.length, count = n + 3;
  const rng = rngFor(s.seed, 'loges');
  const rappel = Math.floor(rng() * count);
  const pickJ = () => SCENE.jokers[Math.floor(rng() * SCENE.jokers.length)];
  const contents = Array.from({ length: count }, (_, i) => (i === rappel ? [pickJ(), pickJ()] : [pickJ()]));
  const tie = rngFor(s.seed, 'loges-ordre');
  const keyed = s.units.map((_, u) => ({ u, score: s.scores[u], r: tie() }));
  const order = keyed.sort((a, b) => a.score - b.score || a.r - b.r).map(x => x.u);
  s.loges = { contents, taken: Array(count).fill(null), order, turn: 0, picks: [] };
  s.phase = 'loges'; s.deadline = now + SCENE.logeMs;
}

function pickLoge(s, u, index, now, auto = false) {
  const L = s.loges;
  L.taken[index] = u;
  for (const j of L.contents[index]) s.hands[u][j]++;
  L.picks.push({ u, index, jokers: L.contents[index], auto });
  L.turn++;
  if (L.turn >= L.order.length) { s.phase = 'loges-done'; s.deadline = null; }
  else s.deadline = now + SCENE.logeMs;
}

// ---------- Fin et départage au buzzer ----------
export function ranking(s) {
  const rows = s.scores.map((score, unit) => ({ unit, score })).sort((a, b) => b.score - a.score || a.unit - b.unit);
  let rank = 0, prev = null;
  rows.forEach((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
  return rows;
}

function endGame(s, now) {
  const top = ranking(s).filter(r => r.rank === 1).map(r => r.unit);
  if (top.length > 1) { s.tiebreak = { units: top, series: 0, rows: [], active: false }; s.phase = 'tb-await'; s.deadline = null; return; }
  s.result = { winners: top, shared: false, byTiebreak: false }; s.phase = 'podium'; s.deadline = null;
}

function closeTiebreakQuestion(s, now) {
  const T = s.tiebreak, b = T.buzz;
  T.rows.push({ series: T.series, question: T.question, winner: b.winner, wrongs: b.wrongs, order: b.order.map(o => o.u) });
  T.active = false;
  s.phase = 'tb-reveal'; s.deadline = null;
}

function afterTiebreakQuestion(s, now) {
  const T = s.tiebreak, row = T.rows[T.rows.length - 1];
  if (row.winner != null) { s.result = { winners: [row.winner], shared: false, byTiebreak: true }; s.phase = 'podium'; return; }
  T.series++;
  if (T.series >= SCENE.tiebreakSeries) { s.result = { winners: T.units, shared: true, byTiebreak: true }; s.phase = 'podium'; return; }
  T.question = null; s.phase = 'tb-await';
}

/** Prochaine échéance à programmer (alarme du Durable Object), ou null. */
export function nextDeadline(s) { return s.paused ? null : s.deadline; }

// ---------- Vue envoyée à un pupitre (aucun secret des autres, jamais la solution avant la révélation) ----------
export function viewFor(s, seat, now) {
  const cur = s.n >= 0 ? s.questions[s.n] : null;
  const revealed = ['reveal', 'loges', 'loges-done', 'vote-proposals', 'vote', 'await-questions', 'tb-await', 'tb-buzz', 'tb-hold', 'tb-reveal', 'podium'].includes(s.phase);
  const inQuestion = ['question', 'buzz', 'buzz-hold'].includes(s.phase);
  const q = s.q;
  const v = {
    code: s.code, phase: s.phase, serverNow: now, deadline: s.deadline, paused: s.paused ? { reason: s.paused.reason } : null,
    host: s.host, mySeat: seat, settings: s.settings, plan: s.plan,
    units: s.units, seats: s.seats.map(x => ({ taken: !!x.token, connected: x.connected })),
    scores: s.scores, ranking: ranking(s), round: s.round, n: s.n, rounds: s.rounds,
    hand: seat >= 0 ? s.hands[seat] : null,
    handsCount: s.hands.map(h => Object.values(h).reduce((a, b) => a + b, 0)),
  };
  if (s.phase === 'vote' || s.phase === 'vote-proposals' || s.phase === 'await-questions') {
    v.vote = s.vote ? { proposals: s.vote.proposals, voted: Object.keys(s.vote.votes).map(Number), myVote: s.vote.votes[seat] ?? null } : null;
  }
  if (s.phase === 'await-questions') v.awaitTheme = s.rounds[s.round]?.theme;
  if (cur && (s.phase === 'joker' || inQuestion || s.phase === 'reveal')) {
    v.hint = { theme: cur.theme, sousTheme: cur.sousTheme, niveau: cur.niveau, typeReponse: cur.typeReponse, round: cur.round, points: SCENE.points[cur.round] };
  }
  if (s.phase === 'joker') {
    v.joker = { chosen: Object.keys(q.jokerChoices).map(Number), mine: q.jokerChoices[seat] ?? null };
  }
  if (inQuestion || s.phase === 'reveal') {
    v.question = { id: cur.id, question: cur.question, choix: cur.choix };
    v.mine = { reduction: q.reductions[seat] ?? null, blockedBy: q.blockedBy[seat] ?? null, answer: q.answers[seat]?.choice ?? null };
    v.blocked = Object.keys(q.blockedBy).map(Number);
    v.answered = Object.keys(q.answers).map(Number);
    v.simultaneous = q.simultaneous ? q.buzz?.simultaneousUnits : null;
    if (q.buzz) v.buzz = { topAt: q.buzz.topAt, holder: q.buzz.holder, order: q.buzz.order.map(o => o.u), struck: q.buzz.struck, reopen: q.buzz.reopen, tried: q.buzz.tried, falseStartUntil: q.buzz.falseStart[seat] ?? 0 };
  }
  if (s.phase === 'reveal' || revealed) {
    const last = s.history[s.history.length - 1];
    if (last && s.phase === 'reveal') {
      v.reveal = { ...last, explication: s.questions[last.n].explication, jokers: s.q.jokers, solutionText: s.questions[last.n].choix[last.solution] };
    }
  }
  if (s.loges) v.loges = { count: s.loges.contents.length, taken: s.loges.taken, order: s.loges.order, turn: s.loges.turn, picks: s.loges.picks, contents: s.phase === 'loges-done' ? s.loges.contents : null };
  if (s.tiebreak) {
    const T = s.tiebreak;
    v.tiebreak = { units: T.units, series: T.series, rows: T.rows.map(r => ({ ...r, question: { question: r.question.question, choix: r.question.choix, solution: r.question.solution, explication: r.question.explication } })) };
    if (T.active && T.question) {
      v.tiebreak.question = { question: T.question.question, choix: T.question.choix };
      v.tiebreak.buzz = { topAt: T.buzz.topAt, holder: T.buzz.holder, order: T.buzz.order.map(o => o.u), struck: T.buzz.struck, tried: T.buzz.tried, falseStartUntil: T.buzz.falseStart[seat] ?? 0 };
    }
  }
  if (s.result) v.result = s.result;
  v.usedIds = s.questions.map(x => x.id).concat(s.tiebreak?.rows.map(r => r.question.id) ?? []);
  return v;
}
