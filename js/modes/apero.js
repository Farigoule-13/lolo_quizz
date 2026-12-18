// Apéro : quatre propositions, une bonne réponse = 1 point.
export default {
  id: 'apero',
  label: 'Apéro',
  configs: ['solo', 'teams'],
  needsAid: false,
  points(turn, correct) { return correct ? 1 : 0; },
};
