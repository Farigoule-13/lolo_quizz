"""Éditeur « Mes questions » (v0.7.0) dans Chromium, à 320 px.
Écrit 11 QCM et 1 Vrai/Faux dans un thème perso, vérifie les messages d'erreur, la détection de doublon,
la modification et la suppression, exporte le paquet en CSV et en JSON, supprime le paquet, le réimporte depuis
le CSV, vérifie qu'il survit à un rechargement, puis que le thème perso est proposé au vote et jouable."""
import sys, re, os
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-editor'; os.makedirs(OUT, exist_ok=True)
errors = []
def log(m): print(m, flush=True)
def shot(page, key): page.screenshot(path=f'{OUT}/{key}.png', full_page=True)
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')
def click(page, name, exact=True): page.get_by_role('button', name=name, exact=exact).first.click()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 320, 'height': 740}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2, accept_downloads=True)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, 'Mes questions'); page.wait_for_selector('text=Aucun paquet')
    shot(page, '01-vide'); no_hscroll(page, 'mes questions vide')

    # --- Erreurs de saisie ---
    click(page, '＋ Écrire une question')
    page.get_by_label('Thème', exact=True).select_option('__new')
    click(page, 'Ajouter la question')
    msg = page.locator('.banner.danger').inner_text()
    log('erreurs affichées : ' + msg.replace('\n', ' | '))
    for want in ['thème perso']:
        if want not in msg: errors.append(f'message attendu : {want}')
    page.get_by_label('Nom du thème perso').fill('Notre bande')
    click(page, 'Ajouter la question')
    msg = page.locator('.banner.danger').inner_text()
    for want in ['question manquante', 'quatre réponses', 'explication']:
        if want not in msg: errors.append(f'message attendu : {want} / {msg}')
    shot(page, '02-erreurs'); no_hscroll(page, 'formulaire')

    # --- 11 QCM au même thème perso, niveau Moyen ---
    villes = ['Lisbonne', 'Porto', 'Séville', 'Madrid', 'Rome', 'Naples', 'Berlin', 'Prague', 'Vienne', 'Budapest', 'Cracovie']
    for i, v in enumerate(villes):
        if i > 0: page.get_by_label('Thème', exact=True).select_option(label='⭐ Notre bande (perso)') if page.get_by_label('Thème', exact=True).input_value() != 'perso-notre-bande' else None
        page.get_by_label('Question', exact=True).fill(f'Où la bande est-elle partie en voyage numéro {i + 1} ?')
        page.get_by_label('Bonne réponse', exact=True).fill(v)
        for k, w in enumerate(['Lyon', 'Nantes', 'Lille']): page.get_by_label(f'Mauvaise réponse {k + 1}').fill(f'{w} {i}')
        page.get_by_label('Explication', exact=True).fill(f'Souvenir du voyage {i + 1}.')
        click(page, 'Ajouter et écrire la suivante')
        page.wait_for_selector('text=Nouvelle question')
    # --- Doublon : même énoncé ---
    page.get_by_label('Question', exact=True).fill('Où la bande est-elle partie en voyage numéro 1 ?')
    page.get_by_label('Bonne réponse', exact=True).fill('Ailleurs'); [page.get_by_label(f'Mauvaise réponse {k + 1}').fill(f'X{k}') for k in range(3)]
    page.get_by_label('Explication', exact=True).fill('Doublon.')
    click(page, 'Ajouter la question')
    page.wait_for_selector('text=Question déjà connue ?'); shot(page, '03-doublon')
    click(page, 'Corriger')
    # --- Un Vrai/Faux ---
    click(page, 'Vrai / Faux')
    page.get_by_label('Affirmation').fill('La bande a déjà vu une aurore boréale.')
    click(page, '👎 Faux')
    page.get_by_label('Explication', exact=True).fill('Toujours raté de peu.')
    click(page, 'Ajouter la question')
    page.wait_for_selector('text=12 questions')
    t = page.inner_text('main'); shot(page, '04-paquet'); no_hscroll(page, 'paquet')
    log('paquet : ' + ' | '.join(l for l in t.split('\n')[:6]))
    if 'Notre bande : 11 QCM · proposé au vote ✓' not in t: errors.append('compteur du thème perso')

    # --- Modifier puis supprimer ---
    page.get_by_role('button', name=re.compile('voyage numéro 3 ')).click()
    page.wait_for_selector('text=Modifier la question')
    if page.get_by_label('Bonne réponse', exact=True).input_value() != 'Séville': errors.append('bonne réponse non rechargée')
    page.get_by_label('Question', exact=True).fill('Où la bande a-t-elle mangé des tapas en voyage numéro 3 ?')
    click(page, 'Enregistrer'); page.wait_for_selector('text=tapas')
    page.get_by_role('button', name=re.compile('aurore boréale')).click()
    click(page, 'Supprimer la question'); click(page, 'Supprimer')
    page.wait_for_selector('text=11 questions')

    # --- Export CSV et JSON ---
    with page.expect_download() as d: click(page, 'Exporter en CSV')
    csv_path = f'/tmp/shots-editor/{d.value.suggested_filename}'; d.value.save_as(csv_path)
    csv = open(csv_path, encoding='utf-8-sig').read()
    log(f'CSV exporté : {d.value.suggested_filename}, {len(csv.splitlines())} lignes ; 2e ligne : {csv.splitlines()[1][:90]}…')
    if not csv.startswith('type;id;theme;sous_theme;niveau;question_ou_affirmation;bonne_reponse'): errors.append('en-tête CSV')
    if 'tapas' not in csv or len(csv.strip().splitlines()) != 12: errors.append('contenu CSV')
    with page.expect_download() as d2: click(page, 'Exporter en JSON')
    import json; js = json.load(open(d2.value.path(), encoding='utf-8'))
    if js['format'] != 'quiz-party/questions' or len(js['questions']) != 11 or js['paquet']['themes'].get('perso-notre-bande', {}).get('label') != 'Notre bande': errors.append('export JSON')

    # --- Supprimer le paquet puis réimporter le CSV ---
    click(page, 'Supprimer le paquet'); click(page, 'Supprimer'); page.wait_for_selector('text=Aucun paquet')
    with page.expect_file_chooser() as fc: click(page, 'Importer un fichier (CSV ou JSON)')
    fc.value.set_files(csv_path)
    page.wait_for_selector('text=11 valide(s)'); shot(page, '05-import')
    click(page, re.compile('^Importer les 11 valides'), exact=False)
    page.wait_for_timeout(800); shot(page, '05b-apres-import'); log('après import : ' + page.inner_text('body')[:300].replace('\n', ' | '))
    page.wait_for_selector('text=📦 Mes questions')
    if 'thème perso : Notre bande' not in page.inner_text('main'): errors.append('libellé du thème perso perdu à l’import')
    # Réimporter le même fichier : remplacement proposé, sans faux doublons.
    with page.expect_file_chooser() as fc: click(page, 'Importer un fichier (CSV ou JSON)')
    fc.value.set_files(csv_path)
    page.wait_for_selector('text=sera remplacé')
    if '0 refusée' not in page.inner_text('.dialog'): errors.append('réimport : doublons signalés à tort')
    click(page, re.compile('^Remplacer par les 11'), exact=False)
    page.reload(); page.wait_for_selector('text=Nouvelle soirée')
    click(page, 'Mes questions'); page.wait_for_selector('text=Mes paquets')
    if len(page.locator('main .choice').all()) != 1 or '11 questions' not in page.inner_text('main'): errors.append('paquet perdu après rechargement')

    # --- Le thème perso dans le vote ---
    res = page.evaluate("""async () => {
      const { app } = await import('./js/app.js');
      const { voteProposals } = await import('./js/questions/draw.js');
      const { themeInfo } = await import('./js/questions/bank.js');
      let hits = 0;
      for (let seed = 0; seed < 40; seed++) if (voteProposals(app.bank, { seed, round: 0, difficulty: 'melange', tours: 5, units: 2, excluded: new Set(), played: [] }).includes('perso-notre-bande')) hits++;
      return { hits, label: themeInfo(app.bank, 'perso-notre-bande').label };
    }""")
    log(f'vote : thème perso proposé {res["hits"]}/40 tirages, libellé « {res["label"]} »')
    if not res['hits'] or res['label'] != 'Notre bande': errors.append('thème perso absent du vote')
    # Partie réelle : Apéro à 2 joueurs, on cherche le thème dans les propositions (nouvelle partie si absent).
    played = False
    for attempt in range(20):
        page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
        click(page, '✚ Nouvelle soirée')
        if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
        page.wait_for_selector('text=Qui joue ?')
        click(page, '👤 Chacun pour soi')
        for _ in range(2): page.get_by_role('button', name='Joueurs : un de moins').click()
        click(page, 'Choisir le jeu')
        page.locator('button.card', has_text=re.compile('APÉRO')).click()
        click(page, 'Jouer'); click(page, 'C’est parti !')
        page.wait_for_selector('text=Quel thème ?')
        if 'Notre bande' in page.inner_text('main'):
            shot(page, '06-vote'); no_hscroll(page, 'vote')
            page.get_by_role('button', name='Une voix de plus pour Notre bande').click()
            click(page, 'Valider le vote')
            page.wait_for_selector('text=Prêts !'); click(page, 'Prêts !')
            page.wait_for_selector('text=voyage numéro'); shot(page, '07-question')
            played = True; log(f'partie : thème perso voté et question perso posée (essai {attempt + 1})')
            break
    if not played: errors.append('thème perso jamais proposé en 20 parties')
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
sys.exit(1 if errors else 0)
