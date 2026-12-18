// Statistiques de la soirée (v0.9.0), calculées à partir de soiree.history.
// Chaque partie terminée depuis la v0.9.0 porte un `detail` : noms, clés et scores des unités, thèmes joués,
// nombre de questions. Les parties plus anciennes comptent dans les totaux et les victoires, pas dans les records.

/**
 * Renvoie {
 *   games, byMode: { mode: n }, questions,
 *   wins: [{ key, name, wins, games }],           // palmarès, trié
 *   records: { mode: { score, name, at } },        // meilleur score par mode
 *   themes: [{ theme, n }],                        // thèmes les plus joués
 *   streak: { name, n } | null,                    // plus longue série de victoires d'affilée (tous modes)
 * }
 */
export function computeStats(soiree) {
  const history = soiree?.history ?? [];
  const byMode = {}, winMap = new Map(), records = {}, themeCount = {};
  const nameOf = (key, detail) => detail?.names?.[detail.keys?.indexOf(key)] ?? peopleName(soiree, key) ?? key;
  let streak = null, run = { key: null, n: 0 };
  for (const g of history) {
    byMode[g.mode] = (byMode[g.mode] ?? 0) + 1;
    const d = g.detail;
    for (const key of d?.keys ?? []) {
      const w = winMap.get(key) ?? { key, name: nameOf(key, d), wins: 0, games: 0 };
      w.games++; w.name = nameOf(key, d);
      winMap.set(key, w);
    }
    for (const key of g.winners ?? []) {
      const w = winMap.get(key) ?? { key, name: nameOf(key, d), wins: 0, games: d ? 0 : 1 };
      w.wins++;
      winMap.set(key, w);
    }
    // Série : le même vainqueur seul, partie après partie.
    const solo = (g.winners ?? []).length === 1 ? g.winners[0] : null;
    run = solo && solo === run.key ? { key: solo, n: run.n + 1 } : { key: solo, n: solo ? 1 : 0 };
    if (run.n >= 2 && (!streak || run.n > streak.n)) streak = { key: run.key, name: nameOf(run.key, d), n: run.n };
    if (d?.scores?.length) {
      const best = Math.max(...d.scores);
      const i = d.scores.indexOf(best);
      const cur = records[g.mode];
      if (!cur || best > cur.score) records[g.mode] = { score: best, name: d.names?.[i] ?? '?', at: g.at };
    }
    for (const t of new Set(d?.themes ?? [])) themeCount[t] = (themeCount[t] ?? 0) + 1;
  }
  const wins = [...winMap.values()].sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name, 'fr'));
  const themes = Object.entries(themeCount).map(([theme, n]) => ({ theme, n })).sort((a, b) => b.n - a.n || a.theme.localeCompare(b.theme));
  return { games: history.length, byMode, questions: Object.keys(soiree?.seenSoiree ?? {}).length, wins, records, themes, streak };
}

/** Clé d'unité d'une personne seule (« p-… ») → son prénom dans la soirée. */
function peopleName(soiree, key) {
  const p = soiree?.people?.find(x => x.id === key);
  return p?.name || null;
}
