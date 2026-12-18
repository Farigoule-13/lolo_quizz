// Éditeur « Mes questions » (v0.7.0) : paquets privés gardés sur ce téléphone, questions QCM et Vrai/Faux,
// thèmes perso proposables au vote, import JSON ou CSV, export JSON ou CSV.
import { h, btn, dialog, toast } from '../dom.js';
import { app, go, savePrivatePack, removePrivatePack, addPrivatePack, customThemes } from '../../app.js';
import { topbar } from './setup.js';
import { THEMES } from '../../config.js';
import { analyzeText, analyzeData, validateQuestion, normalizeQuestion, FORMAT, FORMAT_VERSION } from '../../questions/validator.js';
import { csvToPack, questionsToCsv, packIdFromFileName, resolveTheme, CSV_COLUMNS } from '../../questions/csv.js';
import { normalize } from '../../core/text.js';

const LEVELS = [{ n: 1, label: 'Facile' }, { n: 2, label: 'Moyen' }, { n: 3, label: 'Difficile' }];
/** Nombre de questions d'un thème perso à partir duquel il peut être proposé au vote (une manche de 10). */
const VOTE_MIN = 10;

// ---------- Fichiers ----------
export function downloadText(name, text, type) {
  const blob = new Blob([text], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function pickFile(accept) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', async () => { const f = input.files?.[0]; input.remove(); resolve(f ? { name: f.name, text: await f.text() } : null); });
    document.body.append(input); input.click();
  });
}
const fileBase = (pack) => `quiz-party-${pack.id}`;
export function exportPackCsv(p) { downloadText(`${fileBase(p.pack)}.csv`, questionsToCsv(p.questions, { themes: p.pack.themes ?? {} }), 'text/csv;charset=utf-8'); }
export function exportPackJson(p) {
  const { modifieLe, importeLe, ...paquet } = p.pack;
  const questions = p.questions.map(({ paquet: _p, themeConnu, ...q }) => q);
  downloadText(`${fileBase(p.pack)}.json`, JSON.stringify({ format: FORMAT, formatVersion: FORMAT_VERSION, paquet: { ...paquet, prive: true }, questions }, null, 2), 'application/json');
}
function templateCsv() {
  const sample = [
    { id: 'exemple-1', type: 'qcm', theme: 'perso-notre-bande', niveau: 1, question: 'Dans quelle ville avons-nous passé le week-end de 2024 ?', choix: ['Lisbonne', 'Porto', 'Séville', 'Madrid'], solution: 0, explication: 'Le fameux week-end des pasteis de nata.', variantes: [] },
    { id: 'exemple-2', type: 'vf', theme: 'films', niveau: 2, affirmation: 'Le Grand Bleu est sorti en 1988.', solution: true, explication: 'Le film de Luc Besson a ouvert le Festival de Cannes 1988.' },
  ];
  return questionsToCsv(sample).replace('perso-notre-bande', 'Notre bande');
}

// ---------- Import (JSON ou CSV), depuis l'éditeur ou les réglages ----------
export async function importQuestionsFile() {
  const f = await pickFile('.json,.csv,.tsv,.txt,application/json,text/csv');
  if (!f) return;
  const isJson = /^\s*[[{]/.test(f.text.replace(/^﻿/, ''));
  const analyze = (excludePack) => {
    const existing = new Set(app.bank.byId.keys());
    if (excludePack) for (const q of app.privatePacks.find(p => p.pack.id === excludePack)?.questions ?? []) existing.delete(q.id);
    if (isJson) return { ...analyzeText(f.text, existing), csvErrors: [] };
    const packId = packIdFromFileName(f.name);
    const packName = packId.replace(/^prive-/, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const c = csvToPack(f.text, { packId, packName, knownThemes: customThemes() });
    if (!c.data) return { ok: false, pack: null, valid: [], errors: c.errors, warnings: c.warnings, csvErrors: [] };
    const r = analyzeData(c.data, existing);
    return { ...r, errors: [...c.errors, ...r.errors], warnings: [...c.warnings, ...r.warnings] };
  };
  let r = analyze(null);
  const already = r.pack && app.privatePacks.find(p => p.pack.id === r.pack.id);
  if (already) r = analyze(r.pack.id); // même paquet : ses propres identifiants ne sont pas des doublons
  const report = h('div', { class: 'stack' },
    h('p', {}, `${isJson ? 'JSON' : 'CSV'} · ${r.valid.length} valide(s), ${r.errors.length} refusée(s), ${r.warnings.length} avertissement(s).`),
    already ? h('p', { class: 'warn' }, `Ce paquet existe déjà sur ce téléphone (${already.questions.length} questions) : il sera remplacé.`) : null,
    (r.errors.length || r.warnings.length) ? h('div', { class: 'report' },
      r.errors.slice(0, 60).map(e => h('p', { class: 'err' }, e)), r.warnings.slice(0, 30).map(w => h('p', { class: 'warn' }, w)),
      r.errors.length > 60 ? h('p', { class: 'muted' }, `… et ${r.errors.length - 60} autres.`) : null) : null,
    h('p', { class: 'muted small' }, 'Rien n’est modifié tant que vous n’avez pas confirmé. Les questions restent sur ce téléphone.'));
  const buttons = r.ok ? [{ label: already ? `Remplacer par les ${r.valid.length} valides` : `Importer les ${r.valid.length} valides`, value: true, cls: 'btn-primary' }, { label: 'Annuler', value: false }] : [{ label: 'Fermer', value: false }];
  const ok = await dialog(r.ok ? `Paquet « ${r.pack.nom ?? r.pack.id} »` : 'Import impossible', report, buttons);
  if (!ok) return;
  await addPrivatePack(r);
  toast('Paquet importé'); app.render();
  return r.pack.id;
}

// ---------- Écran 1 : mes paquets ----------
export function questionsScreen() {
  const packs = app.privatePacks;
  return h('main', { class: 'screen' },
    topbar('✏️ Mes questions', () => go(app.params.back ?? 'settings')),
    h('p', { class: 'muted small' }, 'Vos questions restent sur ce téléphone, jamais dans le dépôt public. Elles se mélangent à la banque ; un thème perso est proposé au vote dès qu’il a assez de questions.'),
    btn('＋ Écrire une question', () => newQuestion(), { cls: 'btn btn-primary btn-block', repeat: true }),
    packs.length ? h('section', { class: 'stack' }, h('h3', {}, 'Mes paquets'),
      packs.map(p => btn(h('span', { class: 'stack', style: { gap: '2px', textAlign: 'left', width: '100%' } },
        h('span', { style: { fontWeight: 700 } }, `📦 ${p.pack.nom ?? p.pack.id}`),
        h('span', { class: 'small muted' }, `${p.questions.length} question${p.questions.length > 1 ? 's' : ''}${themesLine(p)}`)),
      () => go('pack', { id: p.pack.id }), { cls: 'btn choice', repeat: true, 'aria-label': `Ouvrir le paquet ${p.pack.nom ?? p.pack.id}` })))
      : h('p', { class: 'muted' }, 'Aucun paquet pour l’instant.'),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Importer et exporter'),
      btn('Importer un fichier (CSV ou JSON)', importQuestionsFile, { cls: 'btn btn-block', repeat: true }),
      btn('Télécharger un modèle CSV', () => downloadText('quiz-party-modele.csv', templateCsv(), 'text/csv;charset=utf-8'), { cls: 'btn btn-block btn-ghost', repeat: true }),
      h('details', {}, h('summary', { style: { cursor: 'pointer' } }, 'Format CSV'),
        h('p', { class: 'small' }, 'Une ligne par question, séparateur « ; » (la virgule est aussi acceptée). Colonnes :'),
        h('p', { class: 'small', style: { wordBreak: 'break-word', fontFamily: 'monospace' } }, CSV_COLUMNS.join(';')),
        h('ul', { class: 'list-plain small' },
          h('li', {}, 'Obligatoires : theme, question_ou_affirmation, bonne_reponse, explication ; pour un QCM, les trois leurres.'),
          h('li', {}, 'theme : un thème du jeu (« Films », « Sport »…) ou un nom libre, qui devient un thème perso.'),
          h('li', {}, 'niveau : 1, 2, 3 ou facile, moyen, difficile. id : facultatif, créé automatiquement.'),
          h('li', {}, 'Vrai/Faux : bonne_reponse = VRAI ou FAUX, leurres vides.'),
          h('li', {}, 'variantes (réponses acceptées à l’oral) séparées par « | » ; oral_ok = non pour interdire la réponse libre.'),
          h('li', {}, 'Même format que le fichier questions.csv de la base de questions.')))));
}
function themesLine(p) {
  const custom = Object.values(p.pack.themes ?? {}).map(t => t.label);
  return custom.length ? ` · thème${custom.length > 1 ? 's' : ''} perso : ${custom.join(', ')}` : '';
}

// ---------- Écran 2 : un paquet ----------
export function packScreen() {
  const p = app.privatePacks.find(x => x.pack.id === app.params.id);
  if (!p) { go('questions'); return h('main'); }
  const filter = app.params.filter ?? '';
  const list = p.questions.filter(q => !filter || normalize(q.question ?? q.affirmation).includes(normalize(filter)));
  const themeLabel = (id) => (THEMES.find(t => t.id === id)?.label ?? p.pack.themes?.[id]?.label ?? id);
  const customCounts = Object.keys(p.pack.themes ?? {}).map(id => ({ id, label: p.pack.themes[id].label, n: app.bank.qcm.filter(q => q.theme === id).length }));
  const search = h('input', { class: 'input', type: 'search', value: filter, placeholder: 'Chercher une question', 'aria-label': 'Chercher une question',
    oninput: (e) => { app.params.filter = e.target.value; clearTimeout(packScreen.t); packScreen.t = setTimeout(() => { app.render(); const s = document.querySelector('input[type=search]'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }, 250); } });
  return h('main', { class: 'screen' },
    topbar(`📦 ${p.pack.nom ?? p.pack.id}`, () => go('questions')),
    h('p', { class: 'muted small' }, `${p.questions.length} question${p.questions.length > 1 ? 's' : ''} · sur ce téléphone uniquement`),
    customCounts.length ? h('section', { class: 'card stack' }, h('h3', {}, 'Thèmes perso'),
      h('ul', { class: 'list-plain small' }, customCounts.map(t => h('li', {}, `⭐ ${t.label} : ${t.n} QCM ${t.n >= VOTE_MIN ? '· proposé au vote ✓' : `· proposé au vote à partir de ${VOTE_MIN} environ`}`)))) : null,
    btn('＋ Ajouter une question', () => newQuestion(p.pack.id), { cls: 'btn btn-primary btn-block', repeat: true }),
    p.questions.length > 8 ? search : null,
    h('ol', { class: 'list-plain stack' }, list.map(q => h('li', {}, btn(h('span', { class: 'stack', style: { gap: '2px', textAlign: 'left', width: '100%' } },
      h('span', {}, q.question ?? q.affirmation),
      h('span', { class: 'small muted' }, `${q.type === 'vf' ? 'Vrai/Faux' : 'QCM'} · ${themeLabel(q.theme)} · ${'●'.repeat(q.niveau)}${app.settings.contested.includes(q.id) ? ' · contestée' : ''}`)),
    () => go('qedit', { pack: p.pack.id, id: q.id }), { cls: 'btn choice', repeat: true })))),
    filter && !list.length ? h('p', { class: 'muted' }, 'Aucune question ne correspond.') : null,
    h('section', { class: 'card stack' },
      h('h3', {}, 'Paquet'),
      h('div', { class: 'row' },
        btn('Exporter en CSV', () => exportPackCsv(p), { cls: 'btn btn-small', repeat: true }),
        btn('Exporter en JSON', () => exportPackJson(p), { cls: 'btn btn-small', repeat: true })),
      btn('Renommer', async () => {
        const input = h('input', { class: 'input', value: p.pack.nom ?? '', maxlength: 40, 'aria-label': 'Nom du paquet' });
        const ok = await dialog('Renommer le paquet', input, [{ label: 'Renommer', value: true, cls: 'btn-primary' }, { label: 'Annuler', value: false }]);
        if (ok && input.value.trim()) { await savePrivatePack({ ...p.pack, nom: input.value.trim() }, p.questions); app.render(); }
      }, { cls: 'btn btn-small btn-ghost', repeat: true }),
      btn('Supprimer le paquet', async () => {
        const ok = await dialog('Supprimer ce paquet ?', `« ${p.pack.nom ?? p.pack.id} » et ses ${p.questions.length} questions seront retirés de ce téléphone. Exportez-le d’abord pour le garder.`, [{ label: 'Supprimer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (ok) { await removePrivatePack(p.pack.id); toast('Paquet supprimé'); go('questions'); }
      }, { cls: 'btn btn-small btn-danger', repeat: true })));
}

// ---------- Écran 3 : une question ----------
const DEFAULT_PACK = { id: 'prive-mes-questions', nom: 'Mes questions', langue: 'fr', licence: null, themes: {} };
function newQuestion(packId) {
  go('qedit', { pack: packId ?? app.privatePacks[0]?.pack.id ?? DEFAULT_PACK.id, id: null });
}
function formFrom(q) {
  if (!q) return { type: 'qcm', theme: 'culture-generale', newTheme: '', niveau: 2, sousTheme: '', text: '', right: '', wrong: ['', '', ''], vf: null, explication: '', variantes: '', oralOk: true };
  const qcm = q.type !== 'vf';
  return {
    type: q.type ?? 'qcm', theme: q.theme, newTheme: '', niveau: q.niveau, sousTheme: q.sousTheme ?? '',
    text: qcm ? q.question : q.affirmation,
    right: qcm ? q.choix[q.solution] : '', wrong: qcm ? q.choix.filter((_, i) => i !== q.solution) : ['', '', ''],
    vf: qcm ? null : q.solution, explication: q.explication ?? '', variantes: (q.variantes ?? []).join(', '), oralOk: q.oralOk !== false,
  };
}

export function qeditScreen() {
  const P = app.params;
  const p = app.privatePacks.find(x => x.pack.id === P.pack) ?? { pack: { ...DEFAULT_PACK, id: P.pack }, questions: [] };
  const old = P.id ? p.questions.find(q => q.id === P.id) : null;
  if (P.id && !old) { go('pack', { id: p.pack.id }); return h('main'); }
  const f = P.form ??= formFrom(old);
  const custom = customThemes();
  const field = (label, el, hint) => h('label', { class: 'stack', style: { gap: '4px' } }, h('span', { style: { fontWeight: 700 } }, label), el, hint ? h('span', { class: 'small muted' }, hint) : null);
  const text = (key, attrs = {}) => h('input', { class: 'input', value: f[key], oninput: (e) => { f[key] = e.target.value; }, ...attrs });
  const area = (key, attrs = {}) => h('textarea', { class: 'input', rows: 3, oninput: (e) => { f[key] = e.target.value; }, ...attrs }, f[key]);
  const themeSelect = h('select', { class: 'input', 'aria-label': 'Thème', onchange: (e) => { f.theme = e.target.value; app.render(); } },
    THEMES.map(t => h('option', { value: t.id, selected: f.theme === t.id }, `${t.icon} ${t.label}`)),
    Object.entries(custom).map(([id, t]) => h('option', { value: id, selected: f.theme === id }, `⭐ ${t.label} (perso)`)),
    h('option', { value: '__new', selected: f.theme === '__new' }, '＋ Nouveau thème perso…'));
  const errBox = h('div', { 'aria-live': 'polite' });
  const seg = (items, cur, set, label) => h('div', { class: 'seg', role: 'group', 'aria-label': label, style: { gridTemplateColumns: `repeat(${items.length}, 1fr)` } }, items.map(it => btn(it.label, () => { set(it.value); app.render(); }, { repeat: true, 'aria-pressed': String(cur === it.value) })));
  const qcm = f.type === 'qcm';
  return h('main', { class: 'screen' },
    topbar(old ? 'Modifier la question' : 'Nouvelle question', () => go(app.privatePacks.some(x => x.pack.id === p.pack.id) ? 'pack' : 'questions', { id: p.pack.id })),
    h('p', { class: 'muted small' }, `Paquet : ${p.pack.nom ?? p.pack.id}`),
    seg([{ label: 'QCM (4 choix)', value: 'qcm' }, { label: 'Vrai / Faux', value: 'vf' }], f.type, (v) => { f.type = v; }, 'Type de question'),
    field('Thème', themeSelect),
    f.theme === '__new' ? field('Nom du thème perso', text('newTheme', { maxlength: 30, placeholder: 'Ex. : Notre bande, Le bureau, Famille Martin', 'aria-label': 'Nom du thème perso' })) : null,
    field('Niveau', seg(LEVELS.map(l => ({ label: l.label, value: l.n })), f.niveau, (v) => { f.niveau = v; }, 'Niveau')),
    field(qcm ? 'Question' : 'Affirmation', area('text', { maxlength: 220, placeholder: qcm ? 'Ex. : Qui a réalisé Jurassic Park ?' : 'Ex. : La tour Eiffel mesure plus de 300 mètres.', 'aria-label': qcm ? 'Question' : 'Affirmation' })),
    qcm ? h('div', { class: 'stack' },
      field('✓ Bonne réponse', text('right', { maxlength: 80, 'aria-label': 'Bonne réponse' })),
      f.wrong.map((w, i) => field(`✗ Mauvaise réponse ${i + 1}`, h('input', { class: 'input', value: w, maxlength: 80, 'aria-label': `Mauvaise réponse ${i + 1}`, oninput: (e) => { f.wrong[i] = e.target.value; } }))),
      h('p', { class: 'small muted' }, 'Les quatre réponses sont mélangées à l’affichage.'))
      : field('Réponse', seg([{ label: '👍 Vrai', value: true }, { label: '👎 Faux', value: false }], f.vf, (v) => { f.vf = v; }, 'Réponse')),
    field('Explication', area('explication', { maxlength: 300, placeholder: 'Affichée après la réponse : une précision, une anecdote.', 'aria-label': 'Explication' })),
    h('details', { class: 'card', open: !!(f.sousTheme || f.variantes || !f.oralOk) },
      h('summary', { style: { cursor: 'pointer', fontWeight: 700 } }, 'Options'),
      field('Sous-thème (facultatif)', text('sousTheme', { maxlength: 30, 'aria-label': 'Sous-thème' }), 'Sert aux thèmes précis du Duel et du Fauteuil.'),
      qcm ? field('Autres réponses acceptées à l’oral', text('variantes', { maxlength: 160, 'aria-label': 'Autres réponses acceptées', placeholder: 'Séparées par des virgules' }), 'Pour les réponses « Sans indice » et « Cash ».') : null,
      qcm ? h('label', { class: 'toggle' }, h('span', {}, 'Réponse libre (sans les choix) possible'),
        h('input', { type: 'checkbox', checked: f.oralOk, onchange: (e) => { f.oralOk = e.target.checked; } })) : null),
    errBox,
    h('div', { class: 'bottom' },
      btn(old ? 'Enregistrer' : 'Ajouter la question', () => saveQuestion(p, old, f, errBox), { cls: 'btn btn-primary', repeat: true }),
      !old ? btn('Ajouter et écrire la suivante', () => saveQuestion(p, old, f, errBox, true), { cls: 'btn btn-block', repeat: true }) : null,
      old ? btn('Supprimer la question', async () => {
        const ok = await dialog('Supprimer cette question ?', old.question ?? old.affirmation, [{ label: 'Supprimer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (!ok) return;
        await savePrivatePack(p.pack, p.questions.filter(q => q.id !== old.id));
        toast('Question supprimée'); go('pack', { id: p.pack.id });
      }, { cls: 'btn btn-block btn-ghost', repeat: true }) : null));
}

function newId() { return `perso-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`; }

async function saveQuestion(p, old, f, errBox, again = false) {
  const pack = { ...p.pack, themes: { ...(p.pack.themes ?? {}) } };
  let theme = f.theme;
  if (theme === '__new') {
    const t = resolveTheme(f.newTheme, customThemes());
    if (!t) return showErrors(errBox, ['donnez un nom au thème perso']);
    theme = t.id;
    if (t.custom) pack.themes[t.id] = { label: t.label, icon: '⭐' };
  } else if (theme.startsWith('perso-') && !pack.themes[theme]) pack.themes[theme] = customThemes()[theme] ?? { label: theme.slice(6), icon: '⭐' };
  const q = { id: old?.id ?? newId(), type: f.type, theme, niveau: f.niveau, explication: f.explication.trim() };
  if (f.sousTheme.trim()) q.sousTheme = f.sousTheme.trim();
  if (f.type === 'qcm') {
    q.question = f.text.trim();
    q.choix = [f.right.trim(), ...f.wrong.map(w => w.trim())];
    q.solution = 0;
    const v = f.variantes.split(',').map(s => s.trim()).filter(Boolean);
    if (v.length) q.variantes = v;
    if (!f.oralOk) q.oralOk = false;
  } else {
    q.affirmation = f.text.trim();
    q.solution = f.vf;
  }
  let errors = validateQuestion(q).map(e => e.replace('énoncé manquant', 'question manquante (5 caractères au moins)').replace('explication manquante', 'ajoutez une explication (3 caractères au moins)').replace('solution attendue : true ou false', 'choisissez Vrai ou Faux').replace('un choix est vide', 'remplissez les quatre réponses'));
  // Réponses vides : inutile d'ajouter « deux choix identiques ».
  if (errors.includes('remplissez les quatre réponses')) errors = errors.filter(e => e !== 'deux choix sont identiques');
  if (errors.length) return showErrors(errBox, errors);
  // Doublon probable : même énoncé déjà dans la banque.
  const key = normalize(q.question ?? q.affirmation);
  const twin = [...app.bank.byId.values()].find(x => x.id !== q.id && normalize(x.question ?? x.affirmation) === key);
  if (twin) {
    const ok = await dialog('Question déjà connue ?', `Une question identique existe déjà : « ${twin.question ?? twin.affirmation} ». L’enregistrer quand même ?`, [{ label: 'Enregistrer quand même', value: true }, { label: 'Corriger', value: false, cls: 'btn-primary' }]);
    if (!ok) return;
  }
  const nq = normalizeQuestion(q, pack);
  const questions = old ? p.questions.map(x => (x.id === old.id ? nq : x)) : [...p.questions, nq];
  // Thèmes perso plus utilisés dans le paquet : retirés de sa liste.
  const used = new Set(questions.map(x => x.theme));
  for (const id of Object.keys(pack.themes)) if (!used.has(id)) delete pack.themes[id];
  await savePrivatePack(pack, questions);
  toast(old ? 'Question modifiée' : 'Question ajoutée ✓');
  if (again) { const keep = { type: f.type, theme, niveau: f.niveau }; go('qedit', { pack: pack.id, id: null, form: { ...formFrom(null), ...keep } }); }
  else go('pack', { id: pack.id });
}
function showErrors(box, errors) {
  box.replaceChildren(h('div', { class: 'banner danger' }, h('p', {}, 'À corriger :'), h('ul', { class: 'list-plain small' }, errors.map(e => h('li', {}, e)))));
  box.scrollIntoView?.({ block: 'center' });
}
