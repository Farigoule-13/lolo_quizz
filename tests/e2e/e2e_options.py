"""Réglages par mode et cartes à imprimer (v0.8.0) dans Chromium, à 320 px.
Prise de risque à 2 joueurs, 12 questions, barème 1·3·5, seules les catégories du Sport actives (écran 🎯 Catégories) : chaque question doit être
de Sport, les aides afficher 1, 3 et 5 points, le Cash « Accordé (+5) ». Revanche : mêmes réglages. Les réglages
sont mémorisés pour la partie suivante. Cartes du Grand Pari : 3 équipes → 3 pages A4 (6 avec jokers et mises)."""
import sys, re, os, random, subprocess
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-options'; os.makedirs(OUT, exist_ok=True)
errors = []; rnd = random.Random(8)
def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def click(page, name): page.get_by_role('button', name=name).first.click()
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

def play(page, tag):
    st = dict(q=0, themes=set(), aids=set(), cash=0, votes=0)
    for _ in range(600):
        page.wait_for_timeout(20)
        if has(page, 'Revanche'): return st
        if page.locator('.overlay').count(): page.locator('.overlay').first.wait_for(state='detached', timeout=8000); continue
        t = page.inner_text('#app')
        if has(page, 'Valider le vote'):
            st['votes'] += 1
            props = [x for x in re.findall(r'\d · (.+)', t) if 'Quel thème' not in x]
            if any('Sport' not in p and 'Quiz général' not in p for p in props): errors.append(f'{tag} : thème exclu proposé au vote : {props}')
            click(page, 'Valider le vote'); continue
        if has(page, 'Prêts !'): click(page, 'Prêts !'); continue
        if has(page, re.compile('^Deux choix')):
            st['q'] += 1
            st['themes'].add(page.locator('main .tag').nth(0).inner_text().strip())
            st['aids'].update(b.inner_text().replace('\n', ' ') for b in page.locator('main .stack .choice').all())
            opts = page.locator('main .stack .choice'); opts.nth(rnd.randrange(opts.count())).click(); continue
        if has(page, 'J’ai répondu à voix haute'): click(page, 'J’ai répondu à voix haute'); continue
        if has(page, re.compile('^✓ Accordé')):
            lab = page.get_by_role('button', name=re.compile('^✓ Accordé')).inner_text()
            if 'Départage' not in t and '(+5)' not in lab: errors.append(f'{tag} : Cash à {lab}')
            st['cash'] += 1; click(page, re.compile('^✓ Accordé')); continue
        if page.locator('.choices .choice').count() and not has(page, 'Au suivant'):
            page.locator('.choices .choice').nth(rnd.randrange(page.locator('.choices .choice').count())).click(); page.wait_for_timeout(280); continue
        if has(page, 'Au suivant'): click(page, 'Au suivant'); continue
        if has(page, 'Lancer le départage'): click(page, 'Lancer le départage'); continue
        raise RuntimeError(f'{tag} : écran inattendu : ' + t[:300])
    raise RuntimeError('trop long')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 320, 'height': 740}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, '✚ Nouvelle soirée')
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    click(page, '👤 Chacun pour soi')
    for _ in range(2): click(page, 'Joueurs : un de moins')
    click(page, 'Choisir le jeu')
    page.locator('button.card', has_text=re.compile('PRISE DE RISQUE')).click()
    page.locator('summary').click()
    click(page, '12')
    click(page, '1 · 3 · 5')
    # Depuis la v1.0.0-rc.1, les thèmes se règlent sur l'écran 🎯 Catégories (rubriques par thème).
    page.get_by_role('button', name=re.compile('catégories · changer')).click(); page.wait_for_selector('text=Soirée à thème')
    for _ in range(10):
        todo = [c for c in page.locator('section.cat-theme').all()
                if 'Sport' not in c.locator('h3').inner_text() and c.get_by_role('button', name=re.compile('tout désactiver')).count()]
        if not todo: break
        todo[0].get_by_role('button', name=re.compile('tout désactiver')).click(); page.wait_for_timeout(80)
    page.get_by_role('button', name=re.compile('en Sport \\(tout désactiver')).click()
    if 'Gardez au moins une catégorie' not in page.inner_text('body'): errors.append('dernière catégorie désactivable')
    click(page, '✓ Terminé'); page.wait_for_selector('text=Quel jeu ?')
    if not page.locator('details[open]').count(): page.locator('summary').click()
    summ = page.locator('summary').inner_text()
    log('résumé : ' + summ)
    for want in ['nombre de questions : 12', 'barème 1 · 3 · 5', '14/103 catégories']:
        if want not in summ: errors.append(f'résumé : {want}')
    page.screenshot(path=f'{OUT}/01-personnaliser.png', full_page=True); no_hscroll(page, 'personnaliser')
    card = page.locator('button.card', has_text=re.compile('PRISE DE RISQUE')).inner_text()
    if '12 questions' not in card: errors.append('carte du mode : ' + card)
    click(page, 'Jouer'); page.wait_for_selector('text=C’est parti !')
    expl = page.inner_text('main'); log('explication : ' + [l for l in expl.split('\n') if 'Deux choix' in l][0])
    if 'Sans indice 5 points' not in expl: errors.append('explication sans le barème')
    click(page, 'C’est parti !')
    st = play(page, 'partie 1'); log(f'partie 1 : {st}')
    if st['q'] < 12: errors.append(f'{st["q"]} questions jouées')
    if any('Sport' not in x for x in st['themes']): errors.append(f'thèmes : {st["themes"]}')
    if not any('5 pts' in a for a in st['aids']) or not any('3 pts' in a for a in st['aids']): errors.append(f'aides : {st["aids"]}')
    page.screenshot(path=f'{OUT}/02-podium.png', full_page=True)
    click(page, 'Revanche')
    page.wait_for_selector('text=Quel thème ?')
    st2 = play(page, 'revanche'); log(f'revanche : {st2}')
    if st2['q'] < 12 or st2['q'] > 14 or any('Sport' not in x for x in st2['themes']): errors.append('revanche : réglages perdus')
    # Préférences mémorisées : nouvelle configuration, même mode.
    click(page, 'Changer de mode'); page.wait_for_selector('text=Quel jeu ?')
    page.locator('button.card', has_text=re.compile('PRISE DE RISQUE')).click()
    if '14/103 catégories' not in page.locator('summary').inner_text(): errors.append('réglages non mémorisés')
    # Cartes du Grand Pari, 3 équipes.
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, '✚ Nouvelle soirée')
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    click(page, 'Équipes : un de plus'); click(page, 'Former les équipes'); click(page, 'Choisir le jeu')
    page.locator('button.card', has_text='LE GRAND PARI').click()
    page.locator('summary').click()
    click(page, '🖨 Cartes à imprimer (1 à 4, Vrai, Faux, Passe)')
    page.wait_for_selector('.sheet'); no_hscroll(page, 'cartes')
    for extra, want in [(False, 3), (True, 6)]:
        if extra: page.get_by_role('checkbox').check(); page.wait_for_timeout(200)
        page.emulate_media(media='print'); page.pdf(path=f'{OUT}/cartes-{want}.pdf', format='A4', print_background=True); page.emulate_media(media='screen')
        pages = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', f'{OUT}/cartes-{want}.pdf'], capture_output=True, text=True).stdout).group(1))
        log(f'cartes{" + jokers" if extra else ""} : {pages} pages A4')
        if pages != want: errors.append(f'cartes : {pages} pages au lieu de {want}')
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
sys.exit(1 if errors else 0)
