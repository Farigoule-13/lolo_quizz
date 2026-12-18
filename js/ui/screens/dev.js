// Mode développeur (v1.0.0-rc.1) : banc de validation de l'échantillon statistique (400 questions).
// Pensé pour un PC projeté sur la télé : grande question, réponses de chaque joueur (sur le PC ou depuis leur
// téléphone par un salon), puis verdict par question. Tout est sauvegardé après chaque action.
import { h, btn, dialog, toast } from '../dom.js';
import { app, go } from '../../app.js';
import { VERSION, THEMES, LIVE } from '../../config.js';
import { topbar } from './setup.js';
import { loadSample, displayed, newSession, loadSession, saveSession, clearSession, sameSample, setVerdict, stats, exportJson, exportCsv, importSession, download, VERDICTS, MOTIFS, PLAYER_COLORS, KEYMAP } from '../../dev/banc.js';
import { connect, createSalon, randomToken, normalizeBase } from '../../live/client.js';
import { liveBase } from '../../live/session.js';
import qrcode from '../../vendor/qrcode.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const pct = (x, d = 1) => `${(x * 100).toFixed(d).replace('.', ',')} %`;
const themeOf = (id) => THEMES.find(t => t.id === id) ?? { label: id, icon: '•' };
const catOf = (id) => app.categories?.byId.get(id) ?? null;
/** Pastille d'un joueur : initiale, ou numéro si deux joueurs ont la même initiale. */
function badge(s, p) {
  const ini = (x) => (x.name.trim()[0] ?? '?').toUpperCase();
  const dup = s.players.filter(o => ini(o) === ini(p)).length > 1;
  return dup ? String(s.players.indexOf(p) + 1) : ini(p);
}

// État d'affichage de la question en cours (non sauvegardé : la session l'est).
const ui = { phase: 'question', answers: {}, loadedFor: null, draftNames: null };

// ---------- Accueil du mode développeur ----------
export function devScreen() {
  if (!app.sample) { loadSample().then(async () => { await loadSession(); app.render(); }); return h('main', { class: 'screen' }, topbar('🛠 Développeur', () => go('home')), h('p', {}, 'Chargement de l’échantillon…')); }
  const sample = app.sample;
  if (sample.error) return h('main', { class: 'screen' }, topbar('🛠 Développeur', () => go('home')), h('div', { class: 'banner danger' }, h('p', {}, sample.error)));
  const session = app.banc && sameSample(app.banc, sample) ? app.banc : null;
  const st = session ? stats(session, sample) : null;
  ui.draftNames ??= (app.soiree?.people?.slice(0, 6).map((p, i) => p.name || `Joueur ${i + 1}`) ?? []).filter(Boolean);
  if (ui.draftNames.length < 2) ui.draftNames = ['Joueur 1', 'Joueur 2'];
  const plan = sample.plan ?? {};
  const acc = plan.acceptation ?? {};

  return h('main', { class: 'screen' },
    topbar('🛠 Développeur', () => go('home')),
    h('section', { class: 'card stack' },
      h('h3', {}, '🧪 Banc de validation des questions'),
      h('p', {}, `Échantillon statistique de ${sample.items.length} questions tirées parmi les ${sample.population} de la base ${sample.version} (graine « ${sample.graine} »).`),
      h('ul', { class: 'list-plain small' },
        h('li', {}, `Tirage stratifié par thème × niveau × type (${plan.nombreStrates ?? '?'} strates), proportionnel : le taux observé estime celui de toute la base (marge à 95 % : ± ${pct(plan.marge95 ?? 0.049)} au pire).`),
        h('li', {}, `Règle : base acceptée si au plus ${acc.critiquesMax ?? 12} questions sont rejetées sur ${sample.items.length}. On garantit alors, avec ${Math.round((acc.confiance ?? 0.95) * 100)} % de confiance, moins de ${Math.round((acc.seuil ?? 0.05) * 100)} % de questions fautives.`),
        h('li', {}, 'Ne remplacez pas une question tirée par une autre : jugez-les toutes, dans l’ordre ou non.')),
      sample.missing.length ? h('div', { class: 'banner danger small' }, h('p', {}, `${sample.missing.length} question(s) de l’échantillon absente(s) de la banque chargée. Utilisez la banque livrée avec l’échantillon.`)) : null),

    session ? h('section', { class: 'card stack' },
      h('h3', {}, 'Session en cours'),
      progressBlock(st),
      h('p', { class: 'small muted' }, `Joueurs : ${session.players.map(p => p.name).join(', ')} · réponses ${session.input === 'phones' ? 'sur les téléphones' : 'sur ce PC'} · sauvegardée le ${new Date(session.updatedAt).toLocaleString('fr-FR')}.`),
      btn(`▶ Reprendre (question ${session.pos + 1}/${sample.items.length})`, () => openBanc(), { cls: 'btn btn-primary btn-block', repeat: true }),
      h('div', { class: 'row' },
        btn('☰ Liste des questions', () => go('bancList'), { cls: 'btn btn-small', repeat: true }),
        btn('📊 Bilan statistique', () => go('bancStats'), { cls: 'btn btn-small', repeat: true }),
        btn('💾 Exporter (JSON)', () => exportNow('json'), { cls: 'btn btn-small', repeat: true }),
        btn('📄 Exporter (CSV)', () => exportNow('csv'), { cls: 'btn btn-small', repeat: true })),
      h('div', { class: 'row' },
        btn(session.input === 'phones' ? '⌨ Passer aux réponses sur ce PC' : '📱 Passer aux réponses sur téléphones', async () => { session.input = session.input === 'phones' ? 'pc' : 'phones'; session.live = null; closeBancLive(); await saveSession(); app.render(); }, { cls: 'btn btn-small btn-ghost', repeat: true }),
        btn('Recommencer à zéro', async () => {
          const ok = await dialog('Effacer la session ?', 'Tous les verdicts seront perdus. Exportez-les d’abord si besoin.', [{ label: 'Effacer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
          if (ok) { closeBancLive(); await clearSession(); app.render(); }
        }, { cls: 'btn btn-small btn-danger', repeat: true }))) : null,

    !session ? h('section', { class: 'card stack' },
      h('h3', {}, 'Nouvelle session'),
      h('p', { class: 'small muted' }, 'Deux joueurs ou plus répondent à chaque question, puis vous décidez ensemble : valider, à corriger ou rejeter.'),
      h('div', { class: 'stack', style: { gap: '6px' } }, ui.draftNames.map((n, i) => h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
        h('span', { class: 'emblem', style: { color: PLAYER_COLORS[i] }, 'aria-hidden': 'true' }, '●'),
        h('input', { class: 'input grow', value: n, maxlength: 20, 'aria-label': `Nom du joueur ${i + 1}`, oninput: (e) => { ui.draftNames[i] = e.target.value; } }),
        ui.draftNames.length > 1 ? btn('✕', () => { ui.draftNames.splice(i, 1); app.render(); }, { cls: 'iconbtn', repeat: true, 'aria-label': `Retirer ${n}` }) : null))),
      ui.draftNames.length < KEYMAP.length ? btn('＋ Ajouter un joueur', () => { ui.draftNames.push(`Joueur ${ui.draftNames.length + 1}`); app.render(); }, { cls: 'btn btn-small btn-ghost', repeat: true }) : null,
      h('div', { class: 'row' },
        btn('⌨ Réponses sur ce PC', () => start('pc'), { cls: 'btn btn-primary', repeat: true }),
        btn('📱 Réponses sur les téléphones', () => start('phones'), { cls: 'btn', repeat: true })),
      h('p', { class: 'small muted' }, `Sur le PC, chaque joueur a sa rangée de touches : ${KEYMAP.slice(0, 4).map((k, i) => `joueur ${i + 1} ${k.join(' ').toUpperCase()}`).join(' · ')} (ou la souris). Avec les téléphones, chacun scanne le QR code affiché à l’écran (service connecté nécessaire).`)) : null,

    h('section', { class: 'card stack' },
      h('h3', {}, 'Sauvegarde'),
      h('p', { class: 'small muted' }, 'La session est enregistrée sur ce navigateur après chaque verdict. Pour la continuer sur un autre PC, exportez-la en JSON puis importez-la.'),
      btn('📂 Importer une session (JSON)', importNow, { cls: 'btn btn-small', repeat: true })),
    h('p', { class: 'center version' }, `Quiz Party v${VERSION} · mode développeur`));

  async function start(input) {
    const names = ui.draftNames.map((n, i) => (n || '').trim() || `Joueur ${i + 1}`);
    if (names.length < 1) { toast('Ajoutez au moins un joueur.'); return; }
    if (input === 'phones' && !liveBase()) { await dialog('Service connecté absent', 'Les téléphones passent par le service de Tous en scène, qui n’est pas configuré (Réglages → Tous en scène). Utilisez les réponses sur ce PC, ou déployez le service.', [{ label: 'OK', value: true }]); return; }
    app.banc = newSession(sample, names.map(name => ({ name })), input);
    await saveSession();
    openBanc();
  }
}

function progressBlock(st) {
  const decision = { 'en-cours': ['En cours', ''], acceptee: ['✅ Base acceptée', 'ok'], refusee: ['❌ Base refusée', 'danger'] }[st.decision];
  return h('div', { class: 'stack', style: { gap: '6px' } },
    h('div', { class: 'banc-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(st.total), 'aria-valuenow': String(st.judged), 'aria-label': 'Questions jugées' },
      h('span', { class: 'ok', style: { width: `${100 * st.ok / st.total}%` } }), h('span', { class: 'mineur', style: { width: `${100 * st.mineur / st.total}%` } }), h('span', { class: 'critique', style: { width: `${100 * st.critique / st.total}%` } })),
    h('p', {}, h('strong', {}, `${st.judged}/${st.total} jugées`), ` · ✅ ${st.ok} · ⚠️ ${st.mineur} · ❌ ${st.critique}`,
      h('span', { class: `tag ${decision[1]}`, style: { marginLeft: '8px' } }, decision[0])),
    h('p', { class: 'small muted' }, st.judged ? `Rejets : ${pct(st.rateCritique)} ; borne supérieure à 95 % : ${pct(st.upperCritique)}. ${st.decision === 'refusee' ? 'Le seuil est dépassé : la base doit être corrigée puis un nouvel échantillon tiré.' : `Encore ${st.marginLeft} rejet(s) toléré(s) avant refus.`}` : 'Aucune question jugée pour l’instant.'));
}

async function exportNow(kind) {
  const s = app.banc, sample = app.sample; if (!s) return;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  if (kind === 'csv') download(`quiz-party-validation-${stamp}.csv`, exportCsv(s, sample), 'text/csv;charset=utf-8');
  else download(`quiz-party-validation-${stamp}.json`, JSON.stringify(exportJson(s, sample), null, 1));
  toast('Export téléchargé');
}
async function importNow() {
  const sample = app.sample;
  const input = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  input.addEventListener('change', async () => {
    const f = input.files?.[0]; input.remove(); if (!f) return;
    try {
      const session = importSession(JSON.parse(await f.text()), sample);
      if (app.banc && sameSample(app.banc, sample)) {
        const ok = await dialog('Remplacer la session ?', 'La session de ce navigateur sera remplacée par celle du fichier.', [{ label: 'Remplacer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (!ok) return;
      }
      closeBancLive(); app.banc = session; await saveSession(); toast('Session importée'); app.render();
    } catch (e) { await dialog('Import impossible', e.message, [{ label: 'OK', value: true }]); }
  });
  document.body.append(input); input.click();
}

// ---------- Écran du banc (PC projeté) ----------
function openBanc() { ui.loadedFor = null; go('banc'); }

function currentItem() { const s = app.banc; return app.sample.items[Math.min(s.pos, app.sample.items.length - 1)]; }

function prepare() {
  const s = app.banc, item = currentItem();
  if (s.input === 'phones' && s.live?.code && !app.bancLive) connectHost(s.live.base, s.live.code, s.live.token); // reprise après rechargement
  if (ui.loadedFor === item.id) return;
  ui.loadedFor = item.id;
  const r = s.results[item.id];
  ui.answers = { ...(r?.reponses ?? {}) };
  ui.phase = r?.verdict ? 'reveal' : 'question';
  if (s.input === 'phones') pushQuestion();
}

export function bancScreen() {
  const sample = app.sample, s = app.banc;
  if (!sample || sample.error || !s) { setTimeout(() => go('dev'), 0); return h('main', { class: 'screen' }); }
  prepare();
  const item = currentItem(), d = displayed(sample, item);
  const st = stats(s, sample);
  const res = s.results[item.id] ?? null;
  const live = app.bancLive;
  if (s.input === 'phones' && live?.view) syncPhoneAnswers(live.view);
  const reveal = ui.phase === 'reveal';
  const cat = catOf(item.categorie), th = themeOf(item.theme);

  return h('main', { class: 'screen wide banc' },
    h('div', { class: 'banc-bar' },
      btn('⌂', () => go('dev'), { cls: 'iconbtn', repeat: true, 'aria-label': 'Retour au mode développeur' }),
      h('span', { class: 'grow banc-bar-title' }, h('strong', {}, `Question ${s.pos + 1}/${sample.items.length}`),
        ` · ${th.icon} ${th.label}${cat ? ` › ${cat.icon} ${cat.label}` : ''} · niveau ${'●'.repeat(item.niveau)} · ${item.type === 'vf' ? 'Vrai/Faux' : 'QCM'} · source ${item.source}`),
      h('span', { class: 'banc-bar-stats' }, `✅ ${st.ok} ⚠️ ${st.mineur} ❌ ${st.critique} · ${st.judged}/${st.total}`),
      btn('☰', () => go('bancList'), { cls: 'iconbtn', repeat: true, 'aria-label': 'Liste des questions' }),
      btn('📊', () => go('bancStats'), { cls: 'iconbtn', repeat: true, 'aria-label': 'Bilan statistique' })),

    !d ? h('div', { class: 'banner danger' }, h('p', {}, `Question ${item.id} absente de la banque chargée.`), btn('Question suivante ▶', () => move(1), { cls: 'btn', repeat: true })) :
      h('div', { class: 'banc-grid' },
        h('section', { class: 'banc-main stack' },
          h('p', { class: 'question-text banc-question' }, d.text),
          h('div', { class: 'choices banc-choices' }, d.choices.map((c, i) => h('div', {
            class: 'choice btn' + (reveal ? (i === d.solution ? ' is-ok banc-good' : ' banc-dim') : ''),
          }, h('span', { class: 'num' }, d.vf ? (i === 0 ? 'V' : 'F') : LETTERS[i]), h('span', {}, c),
            reveal ? h('span', { class: 'banc-who' }, s.players.filter(p => ui.answers[p.id] === i).map(p => h('span', { class: 'banc-dot', style: { background: p.color }, title: p.name }, badge(s, p)))) : null))),
          reveal ? h('div', { class: 'card stack banc-explain' },
            h('p', {}, h('strong', {}, `Réponse : ${d.choices[d.solution]}. `), d.q.explication),
            d.q.variantes?.length ? h('p', { class: 'small muted' }, `Variantes acceptées à l’oral : ${d.q.variantes.join(', ')}`) : null,
            (item.preuves ?? []).length ? h('div', { class: 'small' }, h('strong', {}, 'Référence : '), item.preuves.map(p => h('div', {}, h('a', { href: p.url, target: '_blank', rel: 'noopener', class: 'link-block' }, decodeURIComponent(p.url).slice(0, 110)), p.constat ? h('span', { class: 'muted' }, ` — ${p.constat}`) : null))) : null,
            h('p', { class: 'small muted' }, `${item.id} · sous-thème « ${d.q.sousTheme} »${d.q.tags?.length ? ` · ${d.q.tags.join(', ')}` : ''}`),
            h('a', { class: 'small link-block', href: `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(d.choices[d.solution] + ' ' + (d.q.sousTheme ?? ''))}`, target: '_blank', rel: 'noopener' }, '🔎 Chercher sur Wikipédia')) : null),

        h('aside', { class: 'banc-side stack' },
          playersPanel(s, d, reveal),
          s.input === 'phones' ? phonesPanel(s) : null,
          !reveal ? btn('👁 Révéler la réponse (Espace)', () => doReveal(d), { cls: 'btn btn-primary btn-block', repeat: true }) : verdictPanel(s, item, res),
          h('div', { class: 'row' },
            btn('◀ Précédente', () => move(-1), { cls: 'btn btn-small btn-ghost', repeat: true, disabled: s.pos === 0 }),
            btn('Suivante ▶', () => move(1), { cls: 'btn btn-small btn-ghost', repeat: true }),
            st.remaining ? btn('⤳ Première non jugée', () => jumpUnjudged(), { cls: 'btn btn-small btn-ghost', repeat: true }) : null),
          h('p', { class: 'small muted' }, reveal ? 'Raccourcis : V valider · C à corriger · R rejeter · Entrée question suivante · ← → navigation.' : s.input === 'pc' ? `Raccourcis : ${s.players.map((p, i) => KEYMAP[i] ? `${p.name} ${KEYMAP[i].join('').toUpperCase()}` : null).filter(Boolean).join(' · ')} · Espace révéler.` : 'Les joueurs répondent sur leur téléphone. Espace : révéler.'))));
}

function playersPanel(s, d, reveal) {
  return h('div', { class: 'card stack banc-players' },
    h('h3', {}, 'Réponses'),
    s.players.map((p, pi) => {
      const a = ui.answers[p.id];
      const answered = a !== undefined;
      const good = reveal && answered && a === d.solution;
      return h('div', { class: 'banc-player' },
        h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
          h('span', { class: 'banc-dot', style: { background: p.color } }, badge(s, p)),
          h('strong', { class: 'grow' }, p.name),
          h('span', { class: 'banc-status' }, reveal ? (answered ? `${d.vf ? (a === 0 ? 'Vrai' : 'Faux') : LETTERS[a]} ${good ? '✓' : '✗'}` : '—') : answered ? '✓ a répondu' : '⏳'),
          h('span', { class: 'small muted' }, ` ${scoreOf(s, p.id)} pt`)),
        !reveal && s.input === 'pc' ? h('div', { class: 'row banc-keys', role: 'group', 'aria-label': `Réponse de ${p.name}` },
          d.choices.map((c, i) => btn(`${d.vf ? (i === 0 ? 'Vrai' : 'Faux') : LETTERS[i]}${KEYMAP[pi] ? ` (${KEYMAP[pi][i].toUpperCase()})` : ''}`, () => { ui.answers[p.id] = i; app.render(); },
            { cls: 'btn btn-small' + (a === i ? ' picked' : ''), repeat: true, 'aria-pressed': String(a === i), 'aria-label': `${p.name} : ${d.vf ? (i === 0 ? 'Vrai' : 'Faux') : LETTERS[i]}` }))) : null);
    }));
}

function scoreOf(s, pid) {
  let n = 0;
  for (const item of app.sample.items) {
    const r = s.results[item.id];
    if (!r?.reponses || r.reponses[pid] === undefined) continue;
    const d = displayed(app.sample, item);
    if (d && r.reponses[pid] === d.solution) n++;
  }
  return n;
}

function verdictPanel(s, item, res) {
  const cur = res?.verdict ?? null;
  const motifs = new Set(res?.motifs ?? []);
  return h('div', { class: 'card stack banc-verdict' },
    h('h3', {}, 'Verdict'),
    h('div', { class: 'banc-verdicts', role: 'group', 'aria-label': 'Verdict' }, Object.entries(VERDICTS).map(([k, v]) =>
      btn(`${v.icon} ${v.label} (${v.key})`, () => decide(k), { cls: `btn banc-v banc-v-${k}`, repeat: true, 'aria-pressed': String(cur === k), title: v.desc }))),
    h('fieldset', { class: 'banc-motifs' }, h('legend', { class: 'small' }, 'Motifs (cochez)'),
      MOTIFS.map(m => h('label', { class: 'banc-check' },
        h('input', { type: 'checkbox', checked: motifs.has(m.id), onchange: async (e) => {
          const list = new Set(s.results[item.id]?.motifs ?? []);
          e.target.checked ? list.add(m.id) : list.delete(m.id);
          const verdict = s.results[item.id]?.verdict ?? (m.grave ? 'critique' : 'mineur');
          setVerdict(s, item.id, { motifs: [...list], verdict: list.size && verdict === 'ok' ? (m.grave ? 'critique' : 'mineur') : verdict, reponses: { ...ui.answers } });
          await saveSession(); app.render();
        } }), h('span', {}, `${m.label}${m.grave ? ' ⚑' : ''}`)))),
    h('textarea', { class: 'input banc-comment', rows: 2, placeholder: 'Commentaire (correction proposée, source…)', 'aria-label': 'Commentaire', value: res?.commentaire ?? '',
      oninput: (e) => { setVerdict(s, item.id, { commentaire: e.target.value, reponses: { ...ui.answers } }); saveLater(); } }),
    h('p', { class: 'small muted' }, cur ? `Enregistré : ${VERDICTS[cur].icon} ${VERDICTS[cur].label}. ⚑ = motif de rejet.` : 'Choisissez un verdict : il est enregistré aussitôt.'),
    btn('Question suivante ▶ (Entrée)', () => move(1), { cls: 'btn btn-primary btn-block', repeat: true }));
}

let saveTimer = null;
function saveLater() { clearTimeout(saveTimer); saveTimer = setTimeout(() => saveSession(), 400); }

async function decide(verdict) {
  const s = app.banc, item = currentItem();
  const prev = s.results[item.id];
  setVerdict(s, item.id, { verdict, motifs: verdict === 'ok' ? [] : prev?.motifs ?? [], reponses: { ...ui.answers } });
  await saveSession();
  app.render();
}

function doReveal(d) {
  ui.phase = 'reveal';
  const s = app.banc;
  if (s.input === 'phones') app.bancLive?.conn?.send({ type: 'reveal', solution: d.solution });
  // Les réponses sont conservées même sans verdict (reprise possible).
  const item = currentItem();
  if (Object.keys(ui.answers).length) { setVerdict(s, item.id, { verdict: s.results[item.id]?.verdict ?? null, reponses: { ...ui.answers } }); saveSession(); }
  app.render();
}

async function move(delta) {
  const s = app.banc, n = app.sample.items.length;
  s.pos = Math.max(0, Math.min(n - 1, s.pos + delta));
  ui.loadedFor = null;
  await saveSession();
  app.render();
}
async function jumpUnjudged() {
  const s = app.banc, items = app.sample.items;
  const after = items.findIndex((it, i) => i > s.pos && !s.results[it.id]?.verdict);
  const first = items.findIndex(it => !s.results[it.id]?.verdict);
  const target = after >= 0 ? after : first;
  if (target < 0) { toast('Toutes les questions sont jugées.'); return; }
  s.pos = target; ui.loadedFor = null; await saveSession(); app.render();
}

// Clavier : réponses des joueurs (rangées AZERTY), révélation, verdicts, navigation.
if (typeof document !== 'undefined') {
  document.addEventListener('keydown', (e) => {
    if (app.screen !== 'banc' || !app.banc || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    const k = e.key.toLowerCase();
    const d = displayed(app.sample, currentItem());
    if (!d) return;
    if (ui.phase === 'question') {
      if (k === ' ' || k === 'enter') { e.preventDefault(); doReveal(d); return; }
      if (app.banc.input === 'pc') {
        for (let pi = 0; pi < app.banc.players.length && pi < KEYMAP.length; pi++) {
          const ci = KEYMAP[pi].indexOf(k);
          if (ci >= 0 && ci < d.choices.length) { e.preventDefault(); ui.answers[app.banc.players[pi].id] = ci; app.render(); return; }
        }
      }
    } else {
      if (k === 'v') { e.preventDefault(); decide('ok'); return; }
      if (k === 'c') { e.preventDefault(); decide('mineur'); return; }
      if (k === 'r') { e.preventDefault(); decide('critique'); return; }
      if (k === 'enter') { e.preventDefault(); move(1); return; }
    }
    if (k === 'arrowright') { e.preventDefault(); move(1); }
    if (k === 'arrowleft') { e.preventDefault(); move(-1); }
  });
}

// ---------- Liste et bilan ----------
export function bancListScreen() {
  const sample = app.sample, s = app.banc;
  if (!sample || !s) { setTimeout(() => go('dev'), 0); return h('main', { class: 'screen' }); }
  const filter = app.params.filter ?? 'toutes';
  const items = sample.items.filter(it => {
    const v = s.results[it.id]?.verdict ?? null;
    return filter === 'toutes' || (filter === 'restantes' ? !v : v === filter);
  });
  return h('main', { class: 'screen wide' },
    topbar('☰ Questions de l’échantillon', () => go('banc')),
    h('div', { class: 'row', role: 'group', 'aria-label': 'Filtre' }, [['toutes', 'Toutes'], ['restantes', 'Non jugées'], ['ok', '✅ Validées'], ['mineur', '⚠️ À corriger'], ['critique', '❌ Rejetées']].map(([k, l]) =>
      btn(l, () => go('bancList', { filter: k }), { cls: 'btn btn-small', repeat: true, 'aria-pressed': String(filter === k) }))),
    h('div', { class: 'banc-list' }, items.map(it => {
      const r = s.results[it.id], d = displayed(sample, it);
      const v = r?.verdict;
      return h('button', { type: 'button', class: `banc-item ${v ?? 'none'}`, onclick: () => { s.pos = sample.items.indexOf(it); ui.loadedFor = null; saveSession(); go('banc'); } },
        h('span', { class: 'banc-item-n' }, String(it.rang)),
        h('span', { class: 'banc-item-v' }, v ? VERDICTS[v].icon : '·'),
        h('span', { class: 'banc-item-t' }, `${themeOf(it.theme).icon} ${d?.text ?? it.id}`),
        r?.commentaire ? h('span', { class: 'small muted' }, ` — ${r.commentaire}`) : null);
    })));
}

export function bancStatsScreen() {
  const sample = app.sample, s = app.banc;
  if (!sample || !s) { setTimeout(() => go('dev'), 0); return h('main', { class: 'screen' }); }
  const st = stats(s, sample);
  const motifs = {};
  for (const r of Object.values(s.results)) for (const m of r.motifs ?? []) motifs[m] = (motifs[m] ?? 0) + 1;
  return h('main', { class: 'screen wide' },
    topbar('📊 Bilan statistique', () => go(app.params.back ?? 'banc')),
    h('section', { class: 'card stack' }, progressBlock(st),
      h('ul', { class: 'list-plain small' },
        h('li', {}, `Défauts (rejets + corrections) : ${st.mineur + st.critique} sur ${st.judged} jugées (${pct(st.rateDefauts)}).`),
        h('li', {}, `Règle : au plus ${st.rule.critiquesMax} rejets sur ${st.total}. Borne supérieure unilatérale à 95 % (Clopper-Pearson) du taux de rejets : ${pct(st.upperCritique)} (seuil ${pct(st.rule.seuil, 0)}).`),
        st.successRate != null ? h('li', {}, `Bonnes réponses des joueurs : ${pct(st.successRate)} (indicatif de la difficulté).`) : null)),
    h('section', { class: 'card stack' }, h('h3', {}, 'Par thème (indicatif : environ 50 questions chacun, marge ± 14 points)'),
      h('table', { class: 'banc-table' },
        h('thead', {}, h('tr', {}, ['Thème', 'Tirées', 'Jugées', '✅', '⚠️', '❌', 'Rejets'].map(x => h('th', {}, x)))),
        h('tbody', {}, Object.entries(st.byTheme).map(([t, v]) => h('tr', {},
          h('td', {}, `${themeOf(t).icon} ${themeOf(t).label}`), h('td', {}, String(v.n)), h('td', {}, String(v.jugees)), h('td', {}, String(v.ok)), h('td', {}, String(v.mineur)), h('td', {}, String(v.critique)),
          h('td', {}, v.jugees ? pct(v.critique / v.jugees) : '—')))))),
    Object.keys(motifs).length ? h('section', { class: 'card stack' }, h('h3', {}, 'Motifs cochés'),
      h('ul', { class: 'list-plain' }, MOTIFS.filter(m => motifs[m.id]).map(m => h('li', {}, `${m.label} : ${motifs[m.id]}`)))) : null,
    h('div', { class: 'row' },
      btn('💾 Exporter (JSON)', () => exportNow('json'), { cls: 'btn', repeat: true }),
      btn('📄 Exporter (CSV)', () => exportNow('csv'), { cls: 'btn', repeat: true })));
}

// ---------- Téléphones : salon du banc sur le service connecté ----------
function phonesPanel(s) {
  const L = app.bancLive;
  if (!L) {
    return h('div', { class: 'card stack' }, h('h3', {}, '📱 Téléphones'),
      h('p', { class: 'small muted' }, 'Ouvrez un salon : chaque joueur scanne le QR code et choisit son nom.'),
      btn('Ouvrir le salon', () => openBancLive(), { cls: 'btn btn-block', repeat: true }));
  }
  const v = L.view;
  const link = L.code ? bancLink(L.code) : null;
  return h('div', { class: 'card stack banc-phones' },
    h('h3', {}, `📱 Salon ${L.code ?? '…'}`, h('span', { class: 'small muted' }, ` · ${({ open: 'connecté', connecting: 'connexion…', closed: 'reconnexion…', gone: 'salon expiré' })[L.status] ?? L.status}`)),
    link && v && v.seats.some(x => !x.taken) ? h('div', { class: 'banc-qr' }, qrSvg(link), h('p', { class: 'small' }, link)) : null,
    v ? h('p', { class: 'small' }, s.players.map((p, i) => `${v.seats[i]?.taken ? (v.seats[i].connected ? '🟢' : '🟠') : '⚪'} ${p.name}`).join('  ')) : null,
    L.error ? h('p', { class: 'small err' }, L.error) : null);
}

export function bancLink(code) {
  const u = new URL(location.href);
  u.search = ''; u.hash = '';
  u.searchParams.set('banc', code);
  const base = liveBase();
  if (base && base !== normalizeBase(LIVE.url)) u.searchParams.set('service', base);
  return u.href;
}

async function openBancLive() {
  const s = app.banc, base = liveBase();
  if (!base) { toast('Service connecté non configuré (Réglages → Tous en scène).'); return; }
  try {
    let code = s.live?.code, token = s.live?.token;
    if (!code) {
      token = randomToken();
      code = await createSalon(base, { units: s.players.map(p => ({ id: p.id, name: p.name, color: p.color })), settings: { kind: 'banc' }, hostToken: token });
      s.live = { base, code, token }; await saveSession();
    }
    connectHost(base, code, token);
  } catch (e) { toast(`Salon impossible : ${e.message}`); }
}

function connectHost(base, code, token) {
  closeBancLive();
  const L = app.bancLive = { base, code, token, view: null, status: 'connecting', error: null, conn: null };
  L.conn = connect({
    base, code, token,
    onView: (v) => { L.view = v; if (!L.pushed) { L.pushed = true; pushQuestion(); } if (app.screen === 'banc' && !(document.activeElement?.tagName === 'TEXTAREA')) app.render(); },
    onError: (e) => { L.error = e; if (app.screen === 'banc') app.render(); },
    onStatus: (st) => { L.status = st; if (st === 'gone') { app.banc.live = null; saveSession(); } if (app.screen === 'banc') queueMicrotask(() => app.render()); },
  });
}

export function closeBancLive() { try { app.bancLive?.conn?.close(); } catch {} app.bancLive = null; }

function pushQuestion() {
  const L = app.bancLive, s = app.banc;
  if (!L?.conn || !s) return;
  const item = currentItem(), d = displayed(app.sample, item);
  if (!d) return;
  L.conn.send({ type: 'bq', key: item.id, n: s.pos + 1, total: app.sample.items.length, text: d.text, choices: d.choices, vf: d.vf, theme: themeOf(item.theme).label });
  if (ui.phase === 'reveal') L.conn.send({ type: 'reveal', solution: d.solution });
}

function syncPhoneAnswers(v) {
  if (v.kind !== 'banc' || v.q?.key !== currentItem().id) return;
  const s = app.banc;
  for (const [seat, c] of Object.entries(v.answers ?? {})) { const p = s.players[Number(seat)]; if (p && ui.phase === 'question') ui.answers[p.id] = c; }
}

function qrSvg(text) {
  try {
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(), m = 2, size = n + m * 2;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('class', 'qr'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'QR code du salon de validation');
    const bg = document.createElementNS(svg.namespaceURI, 'rect'); bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', '#fff'); svg.append(bg);
    let dd = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) dd += `M${c + m} ${r + m}h1v1h-1z`;
    const path = document.createElementNS(svg.namespaceURI, 'path'); path.setAttribute('d', dd); path.setAttribute('fill', '#000'); svg.append(path);
    return svg;
  } catch { return null; }
}

// ---------- Téléphone d'un joueur (lien ?banc=ABCD) ----------
const P = { conn: null, view: null, status: 'connecting', code: null, token: null, error: null };

export function bancJoinScreen() {
  const code = app.params.code;
  if (!P.conn || P.code !== code) startPlayer(code);
  const v = P.view;
  const head = h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
    btn('⌂', () => { stopPlayer(); go('home'); }, { cls: 'iconbtn', repeat: true, 'aria-label': 'Accueil' }),
    h('h2', { class: 'grow' }, `🧪 Banc ${code}`), h('span', { class: 'small muted' }, ({ open: '🟢', connecting: '…', closed: '🟠', gone: '⛔' })[P.status] ?? ''));
  if (P.status === 'gone') return h('main', { class: 'screen' }, head, h('p', {}, 'Ce salon est terminé.'));
  if (!v) return h('main', { class: 'screen' }, head, h('p', {}, 'Connexion au salon…'), P.error ? h('p', { class: 'err' }, P.error) : null);
  if (v.mySeat < 0) {
    return h('main', { class: 'screen' }, head, h('p', {}, 'Qui êtes-vous ?'),
      h('div', { class: 'stack' }, v.units.map((u, i) => btn(`${v.seats[i].taken ? '🔒 ' : ''}${u.name}`, () => P.conn.send({ type: 'join', unit: i }),
        { cls: 'btn btn-block', repeat: true, disabled: v.seats[i].taken, style: { borderColor: u.color } }))));
  }
  const me = v.units[v.mySeat];
  if (v.phase === 'lobby' || !v.q) return h('main', { class: 'screen' }, head, h('p', { class: 'big center' }, `${me.name}, prêt !`), h('p', { class: 'center muted' }, 'La question va s’afficher ici.'));
  const mine = v.answers?.[v.mySeat];
  const reveal = v.phase === 'reveal';
  return h('main', { class: 'screen' }, head,
    h('p', { class: 'small muted' }, `${me.name} · question ${v.q.n}/${v.q.total} · ${v.q.theme}`),
    h('p', { class: 'question-text' }, v.q.text),
    h('div', { class: 'choices' }, v.q.choices.map((c, i) => btn(h('span', {}, h('span', { class: 'num' }, v.q.vf ? (i === 0 ? 'V' : 'F') : LETTERS[i]), ` ${c}`), () => { if (!reveal) P.conn.send({ type: 'answer', key: v.q.key, choice: i }); },
      { cls: 'choice btn' + (mine === i ? ' picked' : '') + (reveal ? (i === v.solution ? ' is-ok' : mine === i ? ' is-ko' : ' locked') : ''), repeat: true, disabled: reveal, 'aria-pressed': String(mine === i) }))),
    h('p', { class: 'center', 'aria-live': 'polite' }, reveal ? (mine === v.solution ? '✓ Bonne réponse !' : mine === undefined ? 'Pas de réponse.' : '✗ Raté.') : mine !== undefined ? 'Réponse envoyée (modifiable jusqu’à la correction).' : `${v.answered.length}/${v.units.length} ont répondu`));
}

function startPlayer(code) {
  stopPlayer();
  P.code = code;
  const key = `banc-token-${code}`;
  let token = null; try { token = sessionStorage.getItem(key) ?? localStorage.getItem(key); } catch {}
  if (!token) { token = randomToken(); try { localStorage.setItem(key, token); } catch {} }
  P.token = token;
  P.conn = { send() {}, close() {} }; // marqueur : connect() appelle onStatus tout de suite (évite un rendu récursif)
  P.conn = connect({
    base: liveBase(), code, token,
    onView: (v) => { P.view = v; if (app.screen === 'bancJoin') app.render(); },
    onError: (e) => { P.error = e; if (app.screen === 'bancJoin') app.render(); },
    onStatus: (st) => { P.status = st; if (app.screen === 'bancJoin') queueMicrotask(() => app.render()); },
  });
}
function stopPlayer() { try { P.conn?.close(); } catch {} P.conn = null; P.view = null; P.code = null; }

