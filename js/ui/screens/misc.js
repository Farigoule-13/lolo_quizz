// Réglages et données, import de paquets, crédits, règles.
import { liveBase } from '../../live/session.js';
import { health, normalizeBase } from '../../live/client.js';
import { h, btn, dialog, toast } from '../dom.js';
import { TEXT_SCALES } from '../../app.js';
import { app, go, saveSettings, addPrivatePack, removePrivatePack, exportBackup, importBackup, eraseEvening, eraseAll, rebuildBank } from '../../app.js';
import { topbar } from './setup.js';
import { importQuestionsFile } from './editor.js';
import { VERSION, MODES_INFO, THEMES, LIVE } from '../../config.js';

function download(name, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function pickFile(accept = '.json,application/json') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', async () => { const f = input.files?.[0]; input.remove(); resolve(f ? await f.text() : null); });
    document.body.append(input); input.click();
  });
}

export function settingsScreen() {
  const counts = Object.fromEntries(THEMES.map(t => [t.id, 0]));
  app.bank.qcm.forEach(q => { if (q.theme in counts) counts[q.theme]++; });
  return h('main', { class: 'screen' },
    topbar('Réglages et données', () => go('home')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Confort'),
      h('label', { class: 'toggle' }, h('span', {}, 'Ambiance sonore (coupée par défaut)'),
        h('input', { type: 'checkbox', checked: app.settings.sound, onchange: (e) => saveSettings({ sound: e.target.checked }) })),
      h('label', { class: 'toggle' }, h('span', {}, 'Réduire les animations'),
        h('input', { type: 'checkbox', checked: app.settings.reduceMotion, onchange: (e) => saveSettings({ reduceMotion: e.target.checked }) })),
      h('div', { class: 'stack', style: { gap: '6px' } }, h('span', { style: { fontWeight: 700 } }, 'Apparence'),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Apparence', style: { gridTemplateColumns: '1fr 1fr 1fr' } },
          [['auto', '◐ Auto'], ['dark', '🌙 Sombre'], ['light', '☀ Clair']].map(([v, l]) => btn(l, async () => { await saveSettings({ theme: v }); app.render(); },
            { repeat: true, 'aria-pressed': String((app.settings.theme ?? 'auto') === v) }))),
        h('span', { class: 'small muted' }, 'Auto suit le réglage du téléphone. Le thème sombre reste conseillé dans une pièce peu éclairée.')),
      h('div', { class: 'stack', style: { gap: '6px' } }, h('span', { style: { fontWeight: 700 } }, 'Taille du texte'),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Taille du texte', style: { gridTemplateColumns: '1fr 1fr 1fr' } },
          TEXT_SCALES.map((v, i) => btn(['A', 'A+', 'A++'][i], async () => { await saveSettings({ textScale: v }); app.render(); },
            { repeat: true, 'aria-pressed': String((app.settings.textScale ?? 1) === v), 'aria-label': `${['A', 'A+', 'A++'][i]} : texte à ${Math.round(v * 100)} %`, style: { fontSize: `${v}em` } }))))),

    h('section', { class: 'card stack' },
      h('h3', {}, 'Questions'),
      h('p', {}, `${app.bank.size} questions disponibles.`),
      app.bank.size ? h('ul', { class: 'list-plain small' }, THEMES.filter(t => counts[t.id]).map(t => h('li', {}, `${t.icon} ${t.label} : ${counts[t.id]}`))) : null,
      app.loadErrors.length ? h('div', { class: 'banner danger small' }, app.loadErrors.map(e => h('p', {}, e))) : null,
      btn('✏️ Mes questions (écrire, importer, exporter)', () => go('questions', { back: 'settings' }), { cls: 'btn btn-block', repeat: true }),
      btn('Importer des questions (CSV ou JSON)', importQuestionsFile, { cls: 'btn btn-block btn-ghost', repeat: true }),
      app.privatePacks.length ? h('div', { class: 'stack' }, h('p', { class: 'muted small' }, 'Paquets privés (sur ce téléphone uniquement) :'),
        app.privatePacks.map(p => h('div', { class: 'row' }, h('span', { class: 'grow' }, `${p.pack.nom ?? p.pack.id} · ${p.questions.length} q.`),
          btn('Supprimer', async () => {
            const ok = await dialog('Supprimer ce paquet ?', `« ${p.pack.nom ?? p.pack.id} » sera retiré de ce téléphone.`, [{ label: 'Supprimer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
            if (ok) { await removePrivatePack(p.pack.id); app.render(); }
          }, { cls: 'btn btn-small btn-danger', repeat: true })))) : null,
      app.settings.contested.length ? h('div', { class: 'stack' },
        h('p', { class: 'small' }, `${app.settings.contested.length} question(s) contestée(s), retirée(s) de ce téléphone.`),
        h('div', { class: 'row' },
          btn('Exporter le rapport', () => download('quiz-party-contestations.json', { format: 'quiz-party/contestations', version: VERSION, ids: app.settings.contested }), { cls: 'btn btn-small', repeat: true }),
          btn('Remettre en jeu', async () => { await saveSettings({ contested: [] }); rebuildBank(); app.render(); }, { cls: 'btn btn-small', repeat: true }))) : null),

    liveSettings(),

    h('section', { class: 'card stack' },
      h('h3', {}, 'Sauvegarde'),
      h('p', { class: 'small muted' }, `Stockage : ${({ indexeddb: 'IndexedDB', localstorage: 'localStorage', memoire: 'mémoire (partie temporaire !)' })[app.storageKind]}${app.persisted ? ' · protégé contre l’effacement automatique' : ''}.`),
      app.storageKind === 'memoire' ? h('p', { class: 'err' }, 'Le stockage est indisponible : la partie sera perdue à la fermeture.') : null,
      h('p', { class: 'small muted' }, 'Sur iPhone, Safari peut effacer les données d’un site peu visité, et l’app ajoutée à l’écran d’accueil a un stockage séparé de Safari. Exportez une sauvegarde pour ne rien perdre.'),
      btn('Exporter une sauvegarde', async () => download(`quiz-party-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup()), { cls: 'btn btn-block', repeat: true }),
      btn('Importer une sauvegarde', async () => {
        const text = await pickFile(); if (!text) return;
        try {
          const data = JSON.parse(text);
          const ok = await dialog('Remplacer les données ?', 'La soirée, les paquets privés et la partie en cours de ce téléphone seront remplacés par la sauvegarde.', [{ label: 'Remplacer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
          if (!ok) return;
          await importBackup(data); location.reload();
        } catch (e) { await dialog('Import impossible', e.message, [{ label: 'OK', value: true }]); }
      }, { cls: 'btn btn-block', repeat: true })),

    h('section', { class: 'card stack' },
      h('h3', {}, 'Effacer'),
      btn('Effacer la soirée', async () => {
        const ok = await dialog('Effacer la soirée ?', 'Prénoms, équipes, scores, victoires et partie en cours seront effacés. Les paquets de questions privés sont conservés.', [{ label: 'Effacer la soirée', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (ok) { await eraseEvening(); toast('Soirée effacée'); go('home'); }
      }, { cls: 'btn btn-block btn-danger', repeat: true }),
      btn('Tout effacer', async () => {
        const ok = await dialog('Tout effacer ?', 'Toutes les données de Quiz Party sur ce téléphone seront supprimées, y compris les paquets de questions privés et l’historique des questions vues.', [{ label: 'Tout effacer', value: true, cls: 'btn-danger' }, { label: 'Annuler', value: false }]);
        if (ok) { await eraseAll(); toast('Toutes les données ont été effacées'); go('home'); }
      }, { cls: 'btn btn-block btn-danger', repeat: true })),
    h('p', { class: 'center version' }, `Quiz Party v${VERSION}`),
  );
}

export function creditsScreen() {
  const packs = app.publicPacks.map(p => p.pack);
  return h('main', { class: 'screen' },
    topbar('Crédits', () => go('home')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Questions'),
      packs.length ? packs.map(p => h('div', { class: 'stack' },
        h('p', {}, h('strong', {}, p.nom ?? p.id), p.licence ? ` · licence ${p.licence}` : ''),
        p.attribution ? h('p', { class: 'small' }, p.attribution) : null,
        p.sourceUrl ? h('a', { class: 'link-block', href: p.sourceUrl, target: '_blank', rel: 'noopener' }, p.sourceUrl) : null))
        : h('p', { class: 'muted' }, 'Aucune banque publique installée.'),
      h('p', { class: 'small muted' }, 'Les questions reprises de bases sous licence CC BY-SA 4.0 restent sous cette licence (attribution, partage dans les mêmes conditions). Le détail figure dans data/questions/CREDITS.md.')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Polices'),
      h('p', { class: 'small' }, 'Unbounded (The Unbounded Project Authors) et Atkinson Hyperlegible Next (Braille Institute) · SIL Open Font License 1.1.'),
      h('p', { class: 'small' }, 'QR codes : qrcode-generator, © 2009 Kazuhiko Arase · licence MIT.')),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Sons et identité'),
      h('p', { class: 'small' }, 'Sons synthétisés en direct par l’application, identité « Plateau de nuit » : créations originales pour Quiz Party.')),
    h('p', { class: 'center version' }, `Quiz Party v${VERSION}`));
}

export function rulesScreen() {
  return h('main', { class: 'screen' },
    topbar('Règles', () => go('home')),
    ...Object.values(MODES_INFO).map(m => h('section', { class: 'card stack' }, h('h3', {}, `${m.icon} ${m.label}`), h('p', {}, m.pitch))),
    h('section', { class: 'card stack' },
      h('h3', {}, 'Pour tous les modes'),
      h('ul', { class: 'list-plain' },
        h('li', {}, 'Une partie compte environ 30 questions en 3 manches (le total est arrondi pour que chacun ait autant de questions).'),
        h('li', {}, 'Avant chaque manche, la table vote pour le thème : une voix par personne, égalité tirée au sort. « Quiz général » mélange tous les thèmes.'),
        h('li', {}, 'Difficulté au choix : Facile, Moyen, Difficile ou Mélangé (même niveau pour tous à chaque tour).'),
        h('li', {}, 'Erreur ou passe : 0 point. Une question n’est jamais répétée dans la partie.'),
        h('li', {}, 'Égalité en tête : départage, une question chacun ; ceux qui trouvent restent ; après 3 séries, victoire partagée.'))));
}

// ---------- Tous en scène : adresse du service connecté ----------
function liveSettings() {
  const cur = app.settings.liveUrl ?? '';
  const out = h('p', { class: 'small', 'aria-live': 'polite' });
  const input = h('input', { class: 'input', value: cur, placeholder: LIVE.url || 'https://quiz-party-live.<compte>.workers.dev', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Adresse du service Tous en scène' });
  return h('section', { class: 'card stack' },
    h('h3', {}, '🎭 Tous en scène'),
    h('p', { class: 'small muted' }, 'Ce mode relie les smartphones par un petit service gratuit (Cloudflare). Les pupitres envoient seulement les noms d’équipes et les réponses ; tout est effacé 6 h après la partie.'),
    h('p', { class: 'small' }, `Adresse utilisée : ${liveBase() || 'aucune'}${!app.settings.liveUrl && LIVE.url ? ' (par défaut)' : ''}.`),
    input,
    h('div', { class: 'row' },
      btn('Enregistrer et tester', async () => {
        const url = normalizeBase(input.value);
        await saveSettings({ liveUrl: url });
        if (!url && !LIVE.url) { out.textContent = 'Adresse effacée.'; return; }
        out.textContent = 'Test en cours…';
        const r = await health(liveBase());
        out.textContent = r ? `✓ Service joignable (version ${r.version}).` : '✗ Service injoignable. Vérifiez l’adresse et la connexion.';
      }, { cls: 'btn btn-small', repeat: true }),
      cur ? btn('Revenir à l’adresse par défaut', async () => { await saveSettings({ liveUrl: '' }); app.render(); }, { cls: 'btn btn-small btn-ghost', repeat: true }) : null),
    out);
}
