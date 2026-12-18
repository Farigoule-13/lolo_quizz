// Banque SYNTHÉTIQUE réservée aux tests automatiques : ce ne sont pas de vraies questions.
import { buildBank } from '../js/questions/bank.js';
import { THEMES } from '../js/config.js';

export function syntheticPack(perThemePerLevel = 20, themes = THEMES.map(t => t.id)) {
  const questions = [];
  for (const theme of themes) {
    for (const niveau of [1, 2, 3]) {
      for (let i = 0; i < perThemePerLevel; i++) {
        const id = `test-${theme}-${niveau}-${i}`;
        questions.push({
          id, type: 'qcm', theme, niveau,
          question: `Question de test ${theme} ${niveau}.${i} ?`,
          choix: ['Alpha', 'Bravo', 'Charlie', 'Delta'],
          solution: (i + niveau) % 4,
          explication: 'Question synthétique de test.',
          typeReponse: 'autre',
        });
      }
    }
  }
  return { pack: { id: 'test-synthetique', nom: 'Test', prive: true }, questions };
}

export function syntheticBank(n = 20, themes) { return buildBank([syntheticPack(n, themes)]); }

export function units(n, config = 'teams') {
  return Array.from({ length: n }, (_, i) => ({ id: `u${i}`, name: `Unité ${i + 1}`, emblem: '★', color: '#fff', members: config === 'teams' ? [`p${2 * i}`, `p${2 * i + 1}`] : [`p${i}`] }));
}
