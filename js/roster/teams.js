// Équipes : mélange équilibré (écart maximal d'une personne), échanges, porte-parole, composition.
import { TEAM_PRESETS, LIMITS } from '../config.js';
import { shuffle } from '../core/rng.js';

export function teamPreset(i) { return TEAM_PRESETS[i % TEAM_PRESETS.length]; }

/** Répartit les personnes au hasard en `count` équipes équilibrées. */
export function shuffleTeams(rng, people, count, previous = []) {
  const ids = shuffle(rng, people.map(p => p.id));
  const teams = [];
  for (let t = 0; t < count; t++) {
    const prev = previous[t];
    const preset = teamPreset(t);
    teams.push({
      id: prev?.id ?? `t${t + 1}`,
      name: prev?.name ?? preset.name,
      emblem: preset.emblem,
      color: preset.color,
      members: [],
    });
  }
  ids.forEach((id, i) => teams[i % count].members.push(id));
  return teams;
}

/** Échange deux personnes de deux équipes différentes (l'équilibre est conservé). */
export function swapMembers(teams, idA, idB) {
  const out = teams.map(t => ({ ...t, members: t.members.slice() }));
  const ta = out.find(t => t.members.includes(idA));
  const tb = out.find(t => t.members.includes(idB));
  if (!ta || !tb || ta === tb) return out;
  ta.members[ta.members.indexOf(idA)] = idB;
  tb.members[tb.members.indexOf(idB)] = idA;
  return out;
}

/** Déplace une personne vers une autre équipe (peut déséquilibrer : avertissement côté interface). */
export function moveMember(teams, personId, toTeamId) {
  const out = teams.map(t => ({ ...t, members: t.members.filter(m => m !== personId) }));
  out.find(t => t.id === toTeamId)?.members.push(personId);
  return out;
}

export function teamsProblems(teams) {
  const problems = [];
  const sizes = teams.map(t => t.members.length);
  if (sizes.some(s => s < LIMITS.teamSizeMin)) problems.push('vide');
  if (sizes.some(s => s > LIMITS.teamSizeMax)) problems.push('trop-grande');
  if (Math.max(...sizes) - Math.min(...sizes) > 1) problems.push('desequilibre');
  return problems;
}

/** Porte-parole d'une équipe pour son n-ième passage (tourne parmi les membres). */
export function spokesperson(team, turnOfTeam) {
  if (!team.members?.length) return null;
  return team.members[turnOfTeam % team.members.length];
}

/** Clé de composition : configuration + unités + membres (indépendante de l'ordre). */
export function compositionKey(config, units) {
  const parts = units.map(u => (u.members?.length ? u.members.slice().sort().join('+') : u.id)).sort();
  return `${config}:${parts.join('|')}`;
}
