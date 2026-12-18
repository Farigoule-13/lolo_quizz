// Banc de validation (mode développeur, v1.0.0-rc.1) : session de relecture de l'échantillon statistique de la base.
// L'échantillon (400 questions, tiré par la base : tools/echantillon.py) est dans data/questions/echantillon-validation.json.
// La session est sauvegardée sur l'appareil après chaque action, et s'exporte ou s'importe en JSON (reprise sur un autre PC).
import { app } from '../app.js';
import { VERSION } from '../config.js';
import { rngFor, shuffle } from '../core/rng.js';
import { upperBound } from './binom.js';
export { upperBound };

export const VERDICTS = {
  ok: { label: 'Valider', icon: '✅', key: 'V', desc: 'Question juste et jouable telle quelle.' },
  mineur: { label: 'À corriger', icon: '⚠️', key: 'C', desc: 'Défaut mineur : français, leurre faible, explication, niveau ou catégorie.' },
  critique: { label: 'Rejeter', icon: '❌', key: 'R', desc: 'Défaut critique : fait faux, réponse discutable, plusieurs bonnes réponses, énoncé ambigu.' },
};
export const MOTIFS = [
  { id: 'fait-faux', label: 'Fait faux ou périmé', grave: true },
  { id: 'reponse-discutable', label: 'Réponse discutable / plusieurs bonnes réponses', grave: true },
  { id: 'ambigu', label: 'Énoncé ambigu', grave: true },
  { id: 'reponse-donnee', label: 'L’énoncé donne la réponse', grave: true },
  { id: 'leurre', label: 'Leurre faible ou absurde', grave: false },
  { id: 'francais', label: 'Faute de français ou de typographie', grave: false },
  { id: 'explication', label: 'Explication imprécise', grave: false },
  { id: 'niveau', label: 'Niveau mal choisi', grave: false },
  { id: 'categorie', label: 'Catégorie ou sous-thème mal choisis', grave: false },
];
export const PLAYER_COLORS = ['#FFC93C', '#4FC3F7', '#FF6B81', '#35D07F', '#B388FF', '#FF9E40', '#80CBC4', '#F48FB1', '#C5E1A5', '#90A4AE', '#FFD180', '#81D4FA'];
// Touches de réponse sur un clavier AZERTY, une rangée par joueur (souris ou tactile toujours possibles).
export const KEYMAP = [['a', 'z', 'e', 'r'], ['u', 'i', 'o', 'p'], ['q', 's', 'd', 'f'], ['j', 'k', 'l', 'm'], ['w', 'x', 'c', 'v']];

const DB_KEY = 'banc';

// ---------- Échantillon ----------
export async function loadSample() {
  if (app.sample) return app.sample;
  let data = globalThis.__QP_SAMPLE__ ?? null;
  if (!data) {
    try { const r = await fetch('./data/questions/echantillon-validation.json', { cache: 'no-cache' }); data = r.ok ? await r.json() : null; }
    catch { data = null; }
  }
  if (!data || data.format !== 'quiz-party/echantillon' || !Array.isArray(data.questions)) { app.sample = { error: 'Échantillon introuvable (data/questions/echantillon-validation.json).' }; return app.sample; }
  const items = [...data.questions].sort((a, b) => a.rang - b.rang);
  const missing = items.filter(x => !app.bank.byId.has(x.id)).map(x => x.id);
  app.sample = { ...data, items, missing };
  return app.sample;
}

/** Question de l'échantillon prête à afficher : énoncé, choix dans un ordre fixe pour la session, index de la solution. */
export function displayed(sample, item) {
  const q = app.bank.byId.get(item.id);
  if (!q) return null;
  if (q.type === 'vf') return { q, item, vf: true, text: q.affirmation, choices: ['Vrai', 'Faux'], solution: q.solution ? 0 : 1, order: [0, 1] };
  const order = shuffle(rngFor(sample.graine, 'banc-choix', q.id), [0, 1, 2, 3]);
  return { q, item, vf: false, text: q.question, choices: order.map(i => q.choix[i]), solution: order.indexOf(q.solution), order };
}

// ---------- Session ----------
export function newSession(sample, players, input = 'pc') {
  return {
    format: 'quiz-party/validation', formatVersion: 1, app: VERSION,
    echantillon: { version: sample.version, graine: sample.graine, taille: sample.items.length, population: sample.population },
    players: players.map((p, i) => ({ id: `j${i + 1}`, name: p.name, color: p.color ?? PLAYER_COLORS[i % PLAYER_COLORS.length] })),
    input, // 'pc' : réponses saisies sur le PC ; 'phones' : réponses envoyées par les téléphones (salon)
    pos: 0, results: {}, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), live: null,
  };
}

export async function loadSession() { app.banc ??= await app.db.get(DB_KEY) ?? null; return app.banc; }
export async function saveSession() {
  if (!app.banc) return;
  app.banc.updatedAt = new Date().toISOString();
  await app.db.set(DB_KEY, app.banc);
}
export async function clearSession() { app.banc = null; await app.db.del(DB_KEY); }

/** Session compatible avec l'échantillon chargé ? */
export const sameSample = (session, sample) => session?.echantillon?.graine === sample.graine && session?.echantillon?.taille === sample.items.length;

export function setVerdict(session, id, patch) {
  const cur = session.results[id] ?? { verdict: null, motifs: [], commentaire: '', reponses: {} };
  session.results[id] = { ...cur, ...patch, at: new Date().toISOString() };
}

// ---------- Statistiques (règle de décision : reports/ECHANTILLON-VALIDATION.md de la base) ----------
export function stats(session, sample) {
  const rule = sample.plan?.acceptation ?? { critiquesMax: 12, confiance: 0.95, seuil: 0.05 };
  const c = { ok: 0, mineur: 0, critique: 0 };
  const byTheme = {};
  let found = 0, asked = 0;
  for (const item of sample.items) {
    const r = session.results[item.id];
    const t = byTheme[item.theme] ??= { n: 0, jugees: 0, ok: 0, mineur: 0, critique: 0 };
    t.n++;
    if (!r?.verdict) continue;
    c[r.verdict]++; t.jugees++; t[r.verdict]++;
    const d = displayed(sample, item);
    for (const v of Object.values(r.reponses ?? {})) { asked++; if (d && v === d.solution) found++; }
  }
  const judged = c.ok + c.mineur + c.critique, total = sample.items.length;
  const decision = c.critique > rule.critiquesMax ? 'refusee' : judged === total ? 'acceptee' : 'en-cours';
  return {
    ...c, judged, total, remaining: total - judged, rule, byTheme, decision,
    rateCritique: judged ? c.critique / judged : 0, rateDefauts: judged ? (c.critique + c.mineur) / judged : 0,
    upperCritique: upperBound(c.critique, judged, rule.confiance ?? 0.95),
    marginLeft: rule.critiquesMax - c.critique, // défauts critiques encore tolérés
    successRate: asked ? found / asked : null,
  };
}

// ---------- Exports ----------
export function exportJson(session, sample) {
  const s = stats(session, sample);
  return {
    ...session,
    synthese: { jugees: s.judged, total: s.total, valides: s.ok, aCorriger: s.mineur, rejetees: s.critique, decision: s.decision,
      borneSuperieure95Critiques: Number(s.upperCritique.toFixed(4)), regle: s.rule },
    detail: sample.items.map(item => {
      const r = session.results[item.id] ?? {};
      const d = displayed(sample, item);
      return { rang: item.rang, id: item.id, theme: item.theme, niveau: item.niveau, type: item.type, categorie: item.categorie, source: item.source,
        enonce: d?.text ?? null, solution: d ? d.choices[d.solution] : null,
        verdict: r.verdict ?? null, motifs: r.motifs ?? [], commentaire: r.commentaire ?? '',
        reponses: Object.fromEntries(Object.entries(r.reponses ?? {}).map(([pid, v]) => [session.players.find(p => p.id === pid)?.name ?? pid, d?.choices[v] ?? v])) };
    }),
  };
}

export function exportCsv(session, sample) {
  const rows = exportJson(session, sample).detail;
  const esc = (v) => { const s = Array.isArray(v) ? v.join(' | ') : typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ['rang', 'id', 'theme', 'niveau', 'type', 'categorie', 'source', 'enonce', 'solution', 'verdict', 'motifs', 'commentaire', 'reponses'];
  return '\uFEFF' + [head.join(';'), ...rows.map(r => head.map(k => esc(r[k])).join(';'))].join('\n') + '\n';
}

/** Import d'une session exportée : elle remplace la session courante (même échantillon obligatoire). */
export function importSession(data, sample) {
  if (data?.format !== 'quiz-party/validation' || !data.results || !Array.isArray(data.players)) throw new Error('Ce fichier n’est pas une sauvegarde du banc de validation.');
  if (data.echantillon?.graine !== sample.graine) throw new Error(`Cette sauvegarde porte sur un autre échantillon (${data.echantillon?.graine ?? 'inconnu'}).`);
  const { synthese, detail, ...session } = data;
  session.live = null;
  return session;
}

export function download(name, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
