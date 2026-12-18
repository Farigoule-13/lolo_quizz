// Simulateur de partie : enchaîne les événements comme le ferait l'interface.
import { apply, gameCreatedEvent, emptyState, standings } from '../js/core/engine.js';
import { voteProposals, voteWinner, reserveRound, reserveTiebreak } from '../js/questions/draw.js';
import { rngFor } from '../js/core/rng.js';

export function excludedIds(state) { return new Set(state.turns.map(t => t.qid)); }

export function createSim({ bank, mode = 'apero', config = 'teams', unitsList, difficulty = 'melange', seed = 42, express = false }) {
  const events = [];
  let state = emptyState();
  const push = (ev) => { const r = apply(state, ev); if (r.accepted) { state = r.state; events.push(ev); } return r; };
  push(gameCreatedEvent({ gameId: 'g1', mode, config, units: unitsList, difficulty, seed, express, composition: 'c' }));
  return {
    get state() { return state; },
    events, push, bank,
    vote(countsFn) {
      const s = state;
      const round = s.step.round;
      const tours = s.meta.plan.toursPerRound[round];
      const n = s.meta.units.length;
      const played = s.rounds.map(r => r.theme).filter(Boolean);
      const proposals = voteProposals(bank, { seed: s.meta.seed, round, difficulty: s.meta.difficulty, tours, units: n, excluded: excludedIds(s), played });
      const counts = countsFn ? countsFn(proposals) : Object.fromEntries(proposals.map((p, i) => [p, i === 0 ? 2 : 1]));
      const { winner, tied } = voteWinner(s.meta.seed, round, proposals, counts);
      const reservation = reserveRound(bank, { seed: s.meta.seed, round, theme: winner, difficulty: s.meta.difficulty, tours, units: n, excluded: excludedIds(s) });
      return push({ type: 'VOTE_LOCKED', round, proposals, counts, theme: winner, tied, reservation });
    },
    /** Joue le tour courant. answerFn(turn, q) → { aid, choice | 'pass', oralOk } */
    playTurn(answerFn) {
      const turn = state.step.turn;
      push({ type: 'READY', turn });
      const t = state.turns[turn];
      const q = bank.byId.get(t.qid);
      const a = answerFn(t, q);
      if (state.step.name === 'aid') push({ type: 'AID_CHOSEN', turn, aid: a.aid ?? 4 });
      if (state.turns[turn].aid === 0) {
        push({ type: 'ORAL_DONE', turn });
        push({ type: 'ORAL_JUDGED', turn, ok: !!a.oralOk });
      } else {
        const choice = a.choice;
        push({ type: 'ANSWERED', turn, choice, correct: choice !== 'pass' && choice === q.solution });
      }
      return push({ type: 'NEXT', turn });
    },
    startTiebreak() {
      const s = state;
      const series = s.step.series;
      const ids = reserveTiebreak(bank, { seed: s.meta.seed, series, difficulty: s.meta.difficulty, count: s.step.units.length, excluded: excludedIds(s) });
      if (!ids) return push({ type: 'TB_SHARED', series });
      return push({ type: 'TB_STARTED', series, units: s.step.units, ids });
    },
    /** Joue toute la partie avec une stratégie. */
    playAll(answerFn, tbFn = answerFn) {
      let guard = 0;
      while (state.step.name !== 'podium' && guard++ < 1000) {
        const n = state.step.name;
        if (n === 'vote') this.vote();
        else if (n === 'handoff') this.playTurn(state.turns[state.step.turn].tb ? tbFn : answerFn);
        else if (n === 'tiebreak-intro') this.startTiebreak();
        else throw new Error('étape inattendue ' + n);
      }
      return state;
    },
    standings() { return standings(state); },
  };
}

export function randomStrategy(seed) {
  const rng = rngFor(seed, 'strategie');
  return (t, q) => {
    const r = rng();
    const aid = [2, 4, 0][Math.floor(rng() * 3)];
    const choice = r < 0.1 ? 'pass' : (r < 0.6 ? q.solution : Math.floor(rng() * 4));
    return { aid, choice, oralOk: rng() < 0.5 };
  };
}
