"""Parcours de bout en bout dans Chromium (Playwright) : 4 binômes en Apéro, puis revanche en
individuel (Prise de risque), reprise après rechargement, 320 px, sous-chemin /quiz-party/."""
import sys, json, re
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots'
import os; os.makedirs(OUT, exist_ok=True)
errors, report = [], []

def log(m): report.append(m); print(m, flush=True)

def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal sur {where} : {w}')

def click(page, name, exact=False):
    page.get_by_role('button', name=name, exact=exact).first.click()

def play_until_podium(page, width, mode, shots):
    steps = 0
    while steps < 400:
        steps += 1
        page.wait_for_timeout(60)
        txt = page.inner_text('#app')
        if page.get_by_role('button', name='Revanche').count():
            return steps
        btns = page.locator('#app button')
        def has(n): return page.get_by_role('button', name=n).count() > 0
        if has('Valider le vote'):
            if 'vote' not in shots: page.screenshot(path=f'{OUT}/{width}-vote.png', full_page=True); shots.add('vote')
            # 2 voix pour le 2e thème, 2 pour le 3e → égalité → roue
            plus = page.get_by_role('button', name=re.compile('Une voix de plus'))
            k = plus.count()
            if k >= 3: plus.nth(1).click(); plus.nth(1).click(); plus.nth(2).click(); plus.nth(2).click()
            else: plus.nth(0).click(); log(f'[{width}px] vote avec {k} thème(s) proposé(s)')
            click(page, 'Valider le vote'); page.wait_for_timeout(300); page.locator('.overlay').wait_for(state='detached', timeout=8000)
            no_hscroll(page, 'vote'); continue
        if has('Prêts !'):
            if 'handoff' not in shots: page.screenshot(path=f'{OUT}/{width}-handoff.png', full_page=True); shots.add('handoff')
            click(page, 'Prêts !'); continue
        if has(re.compile('^Deux choix')):
            if 'aid' not in shots: page.screenshot(path=f'{OUT}/{width}-aid.png', full_page=True); shots.add('aid')
            opts = [o for o in ['^Deux choix', '^Quatre choix', '^Sans indice'] if page.get_by_role('button', name=re.compile(o)).count()]
            if len(opts) == 2: log(f'[{width}px] question sans réponse orale possible : « Sans indice » masqué')
            page.get_by_role('button', name=re.compile(opts[steps % len(opts)])).click(); continue
        if has('J’ai répondu à voix haute'):
            click(page, 'J’ai répondu à voix haute'); continue
        if has(re.compile('Accordé')):
            if 'judge' not in shots: page.screenshot(path=f'{OUT}/{width}-judge.png', full_page=True); shots.add('judge')
            page.get_by_role('button', name=re.compile('Accordé')).click(); continue
        choices = page.locator('button.choice')
        if choices.count() and 'Réponse 1' in (choices.first.text_content() or ''):  # texte pour lecteur d'écran (v0.9.0)
            if 'question' not in shots: page.screenshot(path=f'{OUT}/{width}-question.png', full_page=True); shots.add('question')
            no_hscroll(page, 'question')
            choices.nth(steps % choices.count()).click(); page.wait_for_timeout(350); continue
        if has('Au suivant'):
            if 'correction' not in shots: page.screenshot(path=f'{OUT}/{width}-correction.png', full_page=True); shots.add('correction')
            click(page, 'Au suivant'); continue
        if has('Lancer le départage'):
            page.screenshot(path=f'{OUT}/{width}-tiebreak.png', full_page=True)
            click(page, 'Lancer le départage'); continue
        raise RuntimeError('écran inattendu : ' + txt[:300])
    raise RuntimeError('partie trop longue')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for width in (320, 390):
        ctx = browser.new_context(viewport={'width': width, 'height': 740}, device_scale_factor=2, has_touch=True, is_mobile=True, locale='fr-FR')
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(f'console {m.type}: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
        page.screenshot(path=f'{OUT}/{width}-home.png', full_page=True); no_hscroll(page, 'accueil')
        log(f'[{width}px] accueil affiché, version : ' + page.inner_text('.version'))
        click(page, '✚ Nouvelle soirée')
        page.wait_for_selector('text=Qui joue ?')
        # 8 personnes, 4 équipes
        for _ in range(4): page.get_by_role('button', name='Personnes : un de plus').click()
        for _ in range(2): page.get_by_role('button', name='Équipes : un de plus').click()
        names = ['Léa', 'Malik', 'Inès', 'Tom', 'Chloé', 'Yanis', 'Sarah', 'léa ']
        inputs = page.locator('.names input')
        assert inputs.count() == 8, inputs.count()
        for i, n in enumerate(names): inputs.nth(i).fill(n)
        page.wait_for_timeout(100)
        dup = page.inner_text('.warn')
        log(f'[{width}px] doublon signalé : {dup!r}')
        if 'double' not in dup: errors.append('doublon non signalé')
        inputs.nth(7).fill('Hugo')
        page.screenshot(path=f'{OUT}/{width}-players.png', full_page=True); no_hscroll(page, 'joueurs')
        click(page, 'Former les équipes')
        page.wait_for_selector('text=Touchez deux prénoms')
        sizes = page.evaluate("() => [...document.querySelectorAll('.team-card')].map(c => c.querySelectorAll('.member').length)")
        log(f'[{width}px] équipes : {sizes}')
        if sizes != [2, 2, 2, 2]: errors.append(f'équipes déséquilibrées {sizes}')
        members = page.locator('button.member')
        a, b = members.nth(0).inner_text(), members.nth(2).inner_text()
        members.nth(0).click(); page.locator('button.member').nth(2).click()
        after = page.locator('button.member').nth(0).inner_text()
        log(f'[{width}px] échange {a} ↔ {b} : première place = {after}')
        if after != b: errors.append('échange non effectué')
        page.screenshot(path=f'{OUT}/{width}-teams.png', full_page=True); no_hscroll(page, 'équipes')
        click(page, 'Choisir le jeu')
        page.wait_for_selector('text=Quel jeu ?')
        page.screenshot(path=f'{OUT}/{width}-mode.png', full_page=True); no_hscroll(page, 'mode')
        mode_txt = page.inner_text('#app')
        log(f'[{width}px] carte Apéro : ' + re.search(r'\d+ questions · \d manches?[^\n]*', mode_txt).group(0))
        click(page, 'Jouer')
        page.wait_for_selector('text=C’est parti !')
        click(page, 'C’est parti !')
        shots = set()
        # interruption : recharger en pleine partie
        page.wait_for_selector('text=Valider le vote');
        plus = page.get_by_role('button', name=re.compile('Une voix de plus')); plus.nth(0).click()
        click(page, 'Valider le vote'); page.wait_for_timeout(600)
        click(page, 'Prêts !')
        page.locator('button.choice').first.wait_for()
        before = page.inner_text('#app')
        page.reload(); page.wait_for_selector('text=Reprendre la partie')
        log(f'[{width}px] après rechargement : ' + page.inner_text('.card.selectable').replace('\n', ' | '))
        page.locator('.card.selectable').click()
        page.wait_for_selector('text=PAUSE'); page.screenshot(path=f'{OUT}/{width}-pause.png', full_page=True)
        click(page, 'Reprendre')
        page.locator('button.choice').first.wait_for()
        q_after = page.inner_text('.question-text')
        if q_after not in before: errors.append('question différente après reprise')
        n = play_until_podium(page, width, 'apero', shots)
        page.screenshot(path=f'{OUT}/{width}-podium.png', full_page=True); no_hscroll(page, 'podium')
        podium = page.inner_text('#app')
        log(f'[{width}px] Apéro 4 binômes terminé en {n} actions ; ' + podium.split('\n')[0])
        if 'Victoires ce soir' not in podium: errors.append('victoires de la soirée absentes')
        # Revanche en individuel avec Prise de risque, sans ressaisie
        click(page, 'Changer de mode')
        page.wait_for_selector('text=Quel jeu ?')
        page.get_by_role('button', name='👤 Chacun pour soi').click()
        page.locator('button.card', has_text='PRISE DE RISQUE').click()
        page.get_by_role('button', name=re.compile('Difficile')).click()
        txt = page.inner_text('#app'); log(f'[{width}px] individuel : ' + re.search(r'8 joueurs', txt).group(0) + ' · ' + re.search(r'\d+ questions · \d manches?', txt).group(0))
        click(page, 'Jouer')
        if page.get_by_text('Pas assez de questions').count():
            log(f'[{width}px] stock insuffisant en Difficile → dialogue affiché')
            page.screenshot(path=f'{OUT}/{width}-stock.png', full_page=True)
            click(page, 'Passer en Mélangé')
        page.wait_for_selector('text=C’est parti !')
        click(page, 'C’est parti !')
        n = play_until_podium(page, width, 'risque', shots)
        page.screenshot(path=f'{OUT}/{width}-podium-risque.png', full_page=True)
        log(f'[{width}px] Prise de risque 8 joueurs terminé en {n} actions')
        # Réglages
        click(page, 'Accueil'); click(page, 'Réglages', exact=True) if page.get_by_role('button', name='Réglages', exact=True).count() else None
        page.wait_for_selector('text=Réglages et données'); page.screenshot(path=f'{OUT}/{width}-settings.png', full_page=True); no_hscroll(page, 'réglages')
        log(f'[{width}px] stockage : ' + page.inner_text('text=Stockage'))
        ctx.close()
    browser.close()

print('\n=== ERREURS ===' if errors else '\n=== AUCUNE ERREUR ===')
for e in errors: print(' -', e)
