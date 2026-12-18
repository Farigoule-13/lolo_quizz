// Moteur du « banc de validation » (mode développeur, v1.0.0-rc.1), exécuté par le service connecté.
// Module pur et autonome, comme scene-engine.js : le même fichier est importé par le Worker et testé sous Node.
//
// Rôles : l'hôte (le PC projeté sur la télé) n'occupe pas de siège ; il est reconnu à son jeton (hostToken).
// Chaque joueur occupe un siège avec son téléphone. Déroulé d'une question :
//   hôte « bq » (énoncé et choix, jamais la solution) → joueurs « answer » (modifiable jusqu'à la correction)
//   → hôte « reveal » (solution) → hôte « bq » suivant, ou « lobby » (pause).
// Chaque téléphone ne voit que sa propre réponse et le nombre de joueurs ayant répondu ; l'hôte voit tout.

export const BANC = { maxChoices: 4, maxText: 600, maxChoiceText: 200 };

export function createBanc({ code, units, hostToken, now }) {
  return {
    v: 1, kind: 'banc', code, createdAt: now, lastActivity: now, hostToken,
    units: units.map(u => ({ id: u.id, name: String(u.name).slice(0, 24), emblem: u.emblem ?? '●', color: u.color ?? '#FFC93C' })),
    seats: units.map(() => ({ token: null, connected: false, joinedAt: null })),
    phase: 'lobby', q: null, answers: {}, solution: null, served: 0,
  };
}

const clip = (s, n) => String(s ?? '').slice(0, n);

/** ctx = { now, token }. Renvoie { state, error? }. */
export function handleBanc(state, msg, ctx) {
  const s = structuredClone(state);
  s.lastActivity = ctx.now;
  const isHost = !!ctx.token && ctx.token === s.hostToken;
  const seat = s.seats.findIndex(x => x.token && x.token === ctx.token);
  const err = (e) => ({ state, error: e });
  switch (msg.type) {
    case 'join': {
      const u = msg.unit;
      if (isHost) return err('l’hôte n’occupe pas de siège');
      if (!(Number.isInteger(u) && u >= 0 && u < s.units.length)) return err('siège inconnu');
      if (!ctx.token) return err('jeton manquant');
      const target = s.seats[u];
      if (target.token && target.token !== ctx.token) return err('siège déjà pris');
      if (seat >= 0 && seat !== u) s.seats[seat] = { token: null, connected: false, joinedAt: null };
      s.seats[u] = { token: ctx.token, connected: true, joinedAt: target.joinedAt ?? ctx.now };
      return { state: s };
    }
    case 'leave': {
      if (seat < 0) return err('pas de siège');
      s.seats[seat] = { token: null, connected: false, joinedAt: null };
      delete s.answers[seat];
      return { state: s };
    }
    case 'connected': {
      if (seat >= 0) s.seats[seat].connected = !!msg.value;
      return { state: s };
    }
    case 'tick': return { state: s };
    case 'bq': {
      if (!isHost) return err('réservé à l’hôte');
      const choices = Array.isArray(msg.choices) ? msg.choices.slice(0, BANC.maxChoices).map(c => clip(c, BANC.maxChoiceText)) : [];
      if (choices.length < 2) return err('choix manquants');
      s.q = { key: clip(msg.key, 64), n: Number(msg.n) || 0, total: Number(msg.total) || 0, text: clip(msg.text, BANC.maxText), choices, vf: !!msg.vf, theme: clip(msg.theme, 40) };
      s.phase = 'question'; s.answers = {}; s.solution = null; s.served++;
      return { state: s };
    }
    case 'answer': {
      if (seat < 0) return err('vous n’avez pas de siège');
      if (s.phase !== 'question' || !s.q) return err('pas de question ouverte');
      if (msg.key != null && msg.key !== s.q.key) return err('question terminée');
      const c = msg.choice;
      if (!(Number.isInteger(c) && c >= 0 && c < s.q.choices.length)) return err('réponse invalide');
      s.answers[seat] = c;
      return { state: s };
    }
    case 'reveal': {
      if (!isHost) return err('réservé à l’hôte');
      if (s.phase !== 'question') return err('rien à corriger');
      const sol = msg.solution;
      if (!(Number.isInteger(sol) && sol >= 0 && sol < s.q.choices.length)) return err('solution invalide');
      s.phase = 'reveal'; s.solution = sol;
      return { state: s };
    }
    case 'lobby': {
      if (!isHost) return err('réservé à l’hôte');
      s.phase = 'lobby'; s.q = null; s.answers = {}; s.solution = null;
      return { state: s };
    }
  }
  return err('message inconnu');
}

export function nextDeadlineBanc() { return null; }

/** Vue d'un appareil : l'hôte voit toutes les réponses ; un joueur ne voit que la sienne avant la correction. */
export function viewForBanc(s, seat, now, token) {
  const isHost = !!token && token === s.hostToken;
  const revealed = s.phase === 'reveal';
  return {
    kind: 'banc', code: s.code, phase: s.phase, serverNow: now, isHost, mySeat: seat,
    units: s.units, seats: s.seats.map(x => ({ taken: !!x.token, connected: x.connected })),
    q: s.q, solution: revealed ? s.solution : null,
    answered: Object.keys(s.answers).map(Number),
    answers: isHost || revealed ? s.answers : (seat >= 0 && s.answers[seat] !== undefined ? { [seat]: s.answers[seat] } : {}),
  };
}
