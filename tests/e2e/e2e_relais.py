"""Contre-la-montre dans Chromium.
Cas 1 (390 px) : 4 binômes, 3 manches ; pause en pleine série (D6) puis reprise ; rechargement brutal en pleine série
(temps restant conservé) ; une série laissée filer jusqu'au bout des 45 s.
Cas 2 (320 px) : 3 joueurs, express, tout le monde passe tout → égalité à 0 → mini-relais de départage.
Vérifie aussi l'absence d'erreur console et de défilement horizontal."""
import sys, re, random, os, time
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-relais'; os.makedirs(OUT, exist_ok=True)
errors, seen = [], set()
rnd = random.Random(11)

def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def shot(page, key):
    if key not in seen: seen.add(key); page.screenshot(path=f'{OUT}/{key}.png', full_page=True)
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')
def remaining(page):
    m = re.search(r'(\d+) s', page.locator('.relais-timer').inner_text()); return int(m.group(1)) if m else None

def setup(page, people, teams, express):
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
        for _ in range(4 - people): page.get_by_role('button', name='Joueurs : un de moins').click()
        page.get_by_role('button', name='Choisir le jeu').click()
    page.locator('button.card', has_text='CONTRE-LA-MONTRE').click()
    page.locator('summary').click()
    page.get_by_role('button', name=re.compile(r'^1$' if express else r'^3 ★$')).click()  # nombre de manches (v0.8.0)
    shot(page, f'mode-{people}'); no_hscroll(page, 'mode')
    page.get_by_role('button', name='Jouer').click()
    page.wait_for_selector('text=C’est parti !'); shot(page, f'explain-{people}')
    page.get_by_role('button', name='C’est parti !').click()

def play(page, case, stats, policy):
    for step in range(4000):
        page.wait_for_timeout(30)
        if has(page, 'Revanche'): return step
        t = page.inner_text('#app')
        if has(page, 'Valider le vote'):
            shot(page, f'vote-{case}')
            page.get_by_role('button', name=re.compile('Une voix de plus')).nth(rnd.randrange(2)).click()
            page.get_by_role('button', name='Valider le vote').click(); page.wait_for_timeout(300)
            page.locator('.overlay').wait_for(state='detached', timeout=8000); continue
        if has(page, 'Partez !'):
            shot(page, f'handoff-{case}'); no_hscroll(page, 'passage'); stats['series'] += 1
            page.get_by_role('button', name='Partez !').click(); continue
        if page.locator('.relais-timer').count():
            shot(page, f'question-{case}'); no_hscroll(page, 'question')
            action = policy(stats, t)
            if action == 'pause':
                before = remaining(page)
                page.get_by_role('button', name='Pause').click(); page.wait_for_selector('text=PAUSE')
                shot(page, 'pause-generale'); page.wait_for_timeout(2500)
                page.get_by_role('button', name='Reprendre', exact=True).click()
                page.wait_for_selector('text=Série en pause'); shot(page, 'pause-serie')
                frozen = int(re.search(r'Chrono figé : (\d+) s', page.inner_text('#app')).group(1))
                if abs(frozen - before) > 1: errors.append(f'chrono non figé à la pause : {before} → {frozen}')
                page.get_by_role('button', name='Reprendre la série').click()
                after = remaining(page)
                log(f'[{case}] pause : {before} s → figé {frozen} s → reprise {after} s')
                if abs(after - frozen) > 1: errors.append('temps perdu à la reprise')
                stats['pauses'] += 1; continue
            if action == 'reload':
                page.wait_for_timeout(2200); before = remaining(page)
                page.reload(); page.wait_for_selector('text=Reprendre la partie'); page.locator('.card.selectable').first.click()
                page.wait_for_selector('text=PAUSE'); page.get_by_role('button', name='Reprendre', exact=True).click()
                page.wait_for_selector('text=Série en pause')
                frozen = int(re.search(r'Chrono figé : (\d+) s', page.inner_text('#app')).group(1))
                log(f'[{case}] rechargement : {before} s avant → {frozen} s après')
                if frozen > before or before - frozen > 2: errors.append(f'temps restant perdu au rechargement : {before} → {frozen}')
                page.get_by_role('button', name='Reprendre la série').click(); stats['reloads'] += 1; continue
            if action == 'wait':
                t0 = time.time(); page.wait_for_selector('text=Temps écoulé', timeout=60000)
                stats['timeups'] += 1; log(f'[{case}] série laissée filer : fin après {time.time() - t0:.0f} s'); continue
            if action == 'pass': page.get_by_role('button', name='↷ Passer').click(); stats['answers'] += 1; continue
            page.locator('.choices button').nth(rnd.randrange(4)).click(); stats['answers'] += 1; continue
        if has(page, 'Au suivant'):
            shot(page, f'correction-{case}'); no_hscroll(page, 'correction')
            page.get_by_role('button', name='Au suivant').click(); continue
        if has(page, 'Lancer le départage'):
            shot(page, f'tiebreak-{case}'); stats['tiebreaks'] += 1
            page.get_by_role('button', name='Lancer le départage').click(); continue
        raise RuntimeError('écran inattendu : ' + t[:400])
    raise RuntimeError('trop long')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for case, width, people, teams, express in [('binomes', 390, 8, 4, False), ('solo', 320, 3, 0, True)]:
        ctx = browser.new_context(viewport={'width': width, 'height': 760}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        setup(page, people, teams, express)
        stats = dict(series=0, answers=0, pauses=0, reloads=0, timeups=0, tiebreaks=0)
        if case == 'binomes':
            def policy(st, t):
                if st['series'] == 2 and st['pauses'] == 0 and st['answers'] > 0: return 'pause'
                if st['series'] == 4 and st['reloads'] == 0: return 'reload'
                if st['series'] == 6 and st['timeups'] == 0 and 'Question 3/' in t: return 'wait'
                return 'answer'
        else:
            def policy(st, t): return 'answer' if st['tiebreaks'] else 'pass'
        n = play(page, case, stats, policy)
        page.screenshot(path=f'{OUT}/podium-{case}.png', full_page=True)
        log(f'[{case} {width}px] terminé ({n} écrans) · {stats}')
        log(f'[{case}] podium : ' + page.inner_text('.spotlight').replace('\n', ' '))
        if case == 'solo' and not stats['tiebreaks']: errors.append('départage attendu (égalité à 0)')
        ctx.close()
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
sys.exit(1 if errors else 0)
