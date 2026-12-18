"""Catégories multiples et collections (v1.0.0-rc.2, base v1.2.0) dans Chromium, à 320 px.
1. Écran 🎯 Catégories : 103 catégories en rubriques repliables, 16 collections, aucun défilement horizontal.
2. Collection « Animaux » choisie, puis Apéro express (12 questions) : chaque question affichée doit appartenir à la
   collection. 3. Seule la catégorie « Comédies musicales, B.O. et scène » active : les musiques de films (thème
   Films, catégorie secondaire) sont proposées, aucune autre question de films."""
import sys, re, os, json, glob
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'data', 'questions')
OUT = '/tmp/shots-categories'; os.makedirs(OUT, exist_ok=True)
errors = []
def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def click(page, name): page.get_by_role('button', name=name).first.click()
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

cats = json.load(open(os.path.join(ROOT, 'categories.json'), encoding='utf-8'))
qs = []
for f in glob.glob(os.path.join(ROOT, '**', '*.json'), recursive=True):
    if os.path.basename(f) in ('index.json', 'categories.json', 'echantillon-validation.json'): continue
    qs += json.load(open(f, encoding='utf-8'))['questions']
text = lambda q: (q.get('question') or q.get('affirmation') or '').strip()
animaux = next(c for c in cats['collections'] if c['id'] == 'col-animaux')
in_col = {text(q) for q in qs if q['id'] in set(animaux['questions'])}
principale = {f"{c['theme']}::{s}": c['id'] for c in cats['categories'] for s in c['sousThemes']}
def cats_of(q): return [principale.get(f"{q['theme']}::{q.get('sousTheme','')}")] + cats['secondaires'].get(q['id'], [])
scene_texts = {text(q) for q in qs if 'mu-scene' in cats_of(q)}

def play(page, tag, allowed):
    seen = 0
    for _ in range(500):
        page.wait_for_timeout(40)
        if has(page, 'Revanche'): return seen
        if page.locator('.overlay').count(): page.locator('.overlay').first.wait_for(state='detached', timeout=8000); continue
        if has(page, 'Valider le vote'):
            plus = page.get_by_role('button', name=re.compile('Une voix de plus')); plus.nth(0).click()
            click(page, 'Valider le vote'); continue
        if has(page, 'Prêts !'): click(page, 'Prêts !'); continue
        ch = page.locator('button.choice')
        if ch.count() and 'Réponse 1' in (ch.first.text_content() or ''):
            q = page.locator('.question-text').first.inner_text().strip() if page.locator('.question-text').count() else ''
            seen += 1
            if q and q not in allowed: errors.append(f'{tag} : question hors sélection : {q[:90]}')
            no_hscroll(page, f'{tag} question')
            ch.nth(0).click(); page.wait_for_timeout(300); continue
        if has(page, 'Au suivant'): click(page, 'Au suivant'); continue
        if has(page, 'Lancer le départage'): click(page, 'Lancer le départage'); continue
        raise RuntimeError(f'{tag} : écran inattendu : ' + page.inner_text('#app')[:300])
    raise RuntimeError('partie trop longue')

def express(page, tag, allowed):
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, re.compile('Apéro express'))
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    for _ in range(40):
        page.wait_for_timeout(100)
        if has(page, 'C’est parti !'): click(page, 'C’est parti !'); break
        if has(page, 'Jouer'): click(page, 'Jouer')
        elif page.locator('button.choice').count() or has(page, 'Valider le vote') or has(page, 'Prêts !'): break
    n = play(page, tag, allowed)
    log(f'{tag} : {n} questions, toutes dans la sélection' if not errors else f'{tag} : {n} questions')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 320, 'height': 740}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    log('version : ' + page.inner_text('.version'))
    click(page, re.compile('^🎯 Catégories'))
    page.wait_for_selector('text=Soirée à thème')
    t = page.inner_text('#app')
    if '103/103 catégories' not in t: errors.append('résumé : 103/103 attendu : ' + t[:120])
    n_sum = page.locator('details.cat-details').count()
    if n_sum != 8: errors.append(f'{n_sum} rubriques repliables (8 attendues)')
    if page.locator('details.cat-details[open]').count(): errors.append('rubriques ouvertes au départ')
    page.screenshot(path=f'{OUT}/1-categories.png', full_page=True); no_hscroll(page, 'catégories')
    page.locator('details.cat-details > summary').first.click()
    page.wait_for_timeout(200)
    k = page.locator('details.cat-details[open] .cat-chip').count()
    h3 = page.locator('section.cat-theme h3').first.inner_text()
    attendu = int(re.search(r'/(\d+)', h3).group(1))
    if k != attendu: errors.append(f'{h3} : {attendu} catégories attendues, {k} affichées')
    click(page, re.compile('^Animaux, '))
    page.wait_for_timeout(200)
    t = page.inner_text('#app')
    if '🐾 Animaux' not in page.inner_text('.cat-summary'): errors.append('collection absente du résumé : ' + page.inner_text('.cat-summary'))
    if page.locator('details.cat-details[open]').count() != 1: errors.append('la rubrique ouverte doit le rester après un choix')
    page.screenshot(path=f'{OUT}/2-collection.png', full_page=True); no_hscroll(page, 'collection')
    click(page, '✓ Terminé')
    if 'Animaux' not in page.inner_text('#app'): errors.append('accueil : résumé sans la collection')
    express(page, 'Apéro collection Animaux', in_col)

    # Une seule catégorie active (mu-scene) et pas de collection
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, re.compile('^🎯 Catégories'))
    click(page, re.compile('^Aucune'))  # aucune collection
    for _ in range(8):
        b = page.get_by_role('button', name=re.compile('tout désactiver'))
        if not b.count(): break
        b.first.click(); page.wait_for_timeout(100)
    # dernier thème : impossible de tout désactiver ; on active Musique puis on n'y garde que mu-scene
    page.get_by_role('button', name=re.compile('en Musique \\(tout activer')).first.click(); page.wait_for_timeout(100)
    def musique():
        return next(c for c in page.locator('section.cat-theme').all() if re.search(r'\bMusique\b', c.locator('h3').inner_text()))
    musique().locator('summary').click(); page.wait_for_timeout(100)
    for _ in range(20):
        on = [c for c in musique().locator('.cat-chip[aria-pressed="true"]').all() if 'Comédies musicales' not in (c.get_attribute('aria-label') or '')]
        if not on: break
        on[0].click(); page.wait_for_timeout(80)
    for _ in range(10):
        todo = [c for c in page.locator('section.cat-theme').all()
                if not re.search(r'\bMusique\b', c.locator('h3').inner_text()) and c.get_by_role('button', name=re.compile('tout désactiver')).count()]
        if not todo: break
        todo[0].get_by_role('button', name=re.compile('tout désactiver')).click(); page.wait_for_timeout(80)
    s = page.inner_text('.cat-summary')
    log('sélection : ' + s.replace('\n', ' '))
    if not s.startswith('1/103'): errors.append('une seule catégorie attendue : ' + s)
    page.screenshot(path=f'{OUT}/3-une-categorie.png', full_page=True)
    click(page, '✓ Terminé')
    express(page, 'Apéro « Comédies musicales, B.O. et scène »', scene_texts)
    browser.close()

print('\n=== ' + ('AUCUNE ERREUR' if not errors else f'{len(errors)} ERREUR(S)') + ' ===')
for e in errors[:30]: print(' -', e)
sys.exit(1 if errors else 0)
