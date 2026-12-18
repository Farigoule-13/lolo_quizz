"""Parcours du Grand Pari dans Chromium : 4 binômes (partie standard, temps libre) puis 8 joueurs (express, 15 s).
Vérifie : vote, mises, jokers, signal, grille, maintien pour révéler, correction D2, Sprint, départage, podium,
reprise après rechargement, absence d'erreur console et de défilement horizontal."""
import sys, re, random
from playwright.sync_api import sync_playwright

CASES = [(320, 8, 0, True, False)] if len(sys.argv) > 2 else [(390, 8, 4, False, True), (320, 8, 0, True, False)]
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-gp'
import os; os.makedirs(OUT, exist_ok=True)
errors, seen = [], set()
rnd = random.Random(4)

def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def shot(page, key, width):
    if key not in seen: seen.add(key); page.screenshot(path=f'{OUT}/{width}-{key}.png', full_page=True)
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

def hold(page, name):
    b = page.get_by_role('button', name=re.compile(name)).first
    b.scroll_into_view_if_needed(); box = b.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    page.mouse.down(); page.wait_for_timeout(1150); page.mouse.up(); page.wait_for_timeout(150)

def play(page, width, stats):
    for step in range(3000):
        page.wait_for_timeout(40)
        if has(page, 'Revanche'): return step
        t = page.inner_text('#app')
        if has(page, 'Valider le vote'):
            shot(page, 'vote', width)
            plus = page.get_by_role('button', name=re.compile('Une voix de plus'))
            for i in range(min(plus.count(), 2)): plus.nth(i).click()
            page.get_by_role('button', name='Valider le vote').click(); page.wait_for_timeout(300)
            page.locator('.overlay').wait_for(state='detached', timeout=8000); continue
        if has(page, 'Verrouiller les mises'):
            shot(page, 'bets', width); stats['bets'] += 1
            for card in page.locator('.vote-row').all():
                btns = [b for b in card.locator('button').all() if b.is_enabled()]
                rnd.choice(btns).click()
            page.get_by_role('button', name='Verrouiller les mises').click(); continue
        if has(page, 'J’ai tout lu'):
            shot(page, 'read', width); no_hscroll(page, 'lecture')
            page.get_by_role('button', name='J’ai tout lu').click(); continue
        if has(page, 'Valider les jokers'):
            shot(page, 'jokers', width)
            jb = page.locator('main button[title]')
            if jb.count() and rnd.random() < 0.6:
                jb.nth(rnd.randrange(jb.count())).click()
                tgt = page.locator('text=sur qui ?')
                if tgt.count():
                    page.locator('.card.stack').filter(has_text='sur qui ?').locator('.row').last.locator('button').first.click()
                stats['jokers'] += 1
            page.get_by_role('button', name='Valider les jokers').click(); continue
        if has(page, re.compile('Tout le monde est prêt')):
            shot(page, 'think', width)
            page.get_by_role('button', name=re.compile('Tout le monde est prêt')).click(); continue
        if has(page, 'Saisir maintenant'):
            shot(page, 'signal', width)
            page.get_by_role('button', name='Saisir maintenant').click(); continue
        if 'Saisissez les choix montrés' in t:
            shot(page, 'grid', width); no_hscroll(page, 'grille')
            for g in page.locator('[role=group]').all():
                bs = g.locator('button'); bs.nth(rnd.choice([0, 0, 1, 2, 3, 4])).click()
            hold(page, 'Maintenir pour révéler'); continue
        if has(page, 'Question suivante') or has(page, 'Résultats'):
            shot(page, 'correction', width); no_hscroll(page, 'correction')
            if rnd.random() < 0.08:
                page.get_by_role('button', name='✎ Corriger une saisie').click()
                page.locator('.dialog button').first.click(); page.locator('.dialog button').first.click()
                page.wait_for_timeout(100)
                if 'Correction :' in page.inner_text('#app'): stats['corrections'] += 1
                else: errors.append('bandeau de correction absent')
            name = 'Question suivante' if has(page, 'Question suivante') else 'Résultats'
            page.get_by_role('button', name=name).click(); continue
        if has(page, 'Lancer le Sprint'):
            shot(page, 'sprint-intro', width); stats['sprint'] += 1
            page.get_by_role('button', name='Lancer le Sprint').click(); continue
        if has(page, 'Signal !'):
            page.get_by_role('button', name='Signal !').click(); continue
        if has(page, re.compile('^👍 Vrai|: vrai')) and has(page, 'Révéler') is False and page.get_by_role('button', name=re.compile(': vrai$')).count():
            shot(page, 'sprint-q', width)
            for g in page.locator('.card.stack').all():
                bs = g.locator('button')
                if bs.count() >= 3: bs.nth(0 if rnd.random() < 0.6 else 1).click()
            continue
        if has(page, 'Révéler'):
            page.get_by_role('button', name='Révéler').click(); continue
        if has(page, 'Affirmation suivante') or has(page, re.compile('Fin du Sprint')):
            shot(page, 'sprint-reveal', width)
            pend = page.locator('.banner button')
            if pend.count(): stats['palier5'] += 1; pend.first.click(); continue
            name = 'Affirmation suivante' if has(page, 'Affirmation suivante') else re.compile('Fin du Sprint')
            page.get_by_role('button', name=name).click(); continue
        if has(page, 'Lancer la question'):
            shot(page, 'tb-intro', width); stats['tiebreak'] += 1
            page.get_by_role('button', name='Lancer la question').click(); continue
        if 'Départage' in t and page.locator('.card.stack .row').count() and has(page, 'Saisie en cours') or ('Départage' in t and has(page, re.compile('Maintenir pour révéler'))):
            for g in page.locator('.card.stack .row').all(): g.locator('button').nth(rnd.randrange(4)).click()
            hold(page, 'Maintenir pour révéler'); continue
        if has(page, 'Continuer'):
            page.get_by_role('button', name='Continuer').click(); continue
        raise RuntimeError('écran inattendu : ' + t[:400])
    raise RuntimeError('trop long')

def setup(page, width, people, teams, express, think_free):
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    page.get_by_role('button', name='✚ Nouvelle soirée').click()
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    page.wait_for_selector('text=Qui joue ?')
    if teams:
        for _ in range(people - 4): page.get_by_role('button', name='Personnes : un de plus').click()
        for _ in range(teams - 2): page.get_by_role('button', name='Équipes : un de plus').click()
        page.get_by_role('button', name='Former les équipes').click(); page.get_by_role('button', name='Choisir le jeu').click()
    else:
        page.get_by_role('button', name='👤 Chacun pour soi').click()
        for _ in range(people - 4): page.get_by_role('button', name='Joueurs : un de plus').click()
        page.get_by_role('button', name='Choisir le jeu').click()
    page.locator('button.card', has_text='LE GRAND PARI').click()
    shot(page, 'mode', width)
    page.locator('summary').click()
    page.get_by_role('button', name=re.compile(r'^4$' if express else r'^10 ★$')).click()  # longueur (v0.8.0)
    if think_free: page.get_by_role('button', name='Temps libre').click()
    page.get_by_role('button', name='Jouer').click()
    page.wait_for_selector('text=C’est parti !'); shot(page, 'explain', width)
    page.get_by_role('button', name='C’est parti !').click()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for width, people, teams, express, free in (CASES if 'CASES' in dir() else [(390, 8, 4, False, True), (320, 8, 0, True, False)]):
        seen.clear()
        ctx = browser.new_context(viewport={'width': width, 'height': 760}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        setup(page, width, people, teams, express, free)
        stats = dict(bets=0, jokers=0, corrections=0, sprint=0, palier5=0, tiebreak=0)
        # reprise en pleine saisie : jusqu'à la première grille, puis rechargement
        for _ in range(40):
            page.wait_for_timeout(60)
            t = page.inner_text('#app')
            if 'Saisissez les choix montrés' in t: break
            for name in ['Valider le vote', 'J’ai tout lu', 'Valider les jokers', re.compile('Tout le monde est prêt'), 'Saisir maintenant']:
                if has(page, name):
                    if name == 'Valider le vote':
                        page.get_by_role('button', name=re.compile('Une voix de plus')).first.click()
                    page.get_by_role('button', name=name).first.click()
                    if name == 'Valider le vote': page.wait_for_timeout(300); page.locator('.overlay').wait_for(state='detached', timeout=8000)
                    break
        page.locator('[role=group]').first.locator('button').first.click()
        page.reload(); page.wait_for_selector('text=Reprendre la partie'); page.locator('.card.selectable').click()
        page.get_by_role('button', name='Reprendre').click()
        resumed = page.locator('[role=group]').first.locator('button[aria-pressed=true]').count()
        log(f'[{width}px] reprise en pleine saisie : saisie conservée = {resumed == 1}')
        if resumed != 1: errors.append('saisie perdue après rechargement')
        n = play(page, width, stats)
        page.screenshot(path=f'{OUT}/{width}-podium.png', full_page=True)
        log(f'[{width}px] Grand Pari {"8 joueurs express 15 s" if not teams else "4 binômes, 30 questions, temps libre"} terminé ({n} écrans) · {stats}')
        log(f'[{width}px] podium : ' + page.inner_text('.spotlight').replace('\n', ' '))
        ctx.close()
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
