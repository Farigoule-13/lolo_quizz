"""Le Duel dans Chromium.
Cas 1 (320 px) : 2 joueurs, express (3 questions par manche) : manches 1 et 2, chifoumi ou choix, 3 parties de finale
avec choix des thèmes, Cash validé par l'adversaire, rectification, rechargement en pleine finale, historique.
Cas 2 (390 px) : 2 équipes, partie complète (6 questions), deuxième duel : l'historique doit compter 2 parties."""
import sys, re, random, os
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-duel'; os.makedirs(OUT, exist_ok=True)
errors, seen = [], set()
rnd = random.Random(5)
def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def shot(page, key):
    if key not in seen: seen.add(key); page.screenshot(path=f'{OUT}/{key}.png', full_page=True)
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

def play(page, case, st):
    for step in range(3000):
        page.wait_for_timeout(25)
        if has(page, 'Revanche'): return step
        t = page.inner_text('#app')
        for name in ['Commencer', 'Tirer le thème au sort', 'Voir les thèmes', 'Lancer la partie', 'Lancer la mort subite']:
            if has(page, name):
                shot(page, f'{case}-{name}'); no_hscroll(page, name)
                page.get_by_role('button', name=name).click()
                if name == 'Tirer le thème au sort':
                    page.locator('.overlay').wait_for(state='detached', timeout=8000)
                    st['m2'] = page.locator('.tag').filter(has_text=re.compile('.')).first.inner_text() if page.locator('.tag').count() else '?'
                if name == 'Lancer la mort subite': st['tb'] += 1
                break
        else:
            if 'Qui a gagné le chifoumi' in t:
                shot(page, f'{case}-chifoumi'); st['chifoumi'] += 1
                page.locator('main .choice').nth(rnd.randrange(2)).click(); continue
            if 'choisissez' in t and page.locator('main .choice:not([disabled])').count():
                shot(page, f'{case}-pick-{st["picks"] % 2}'); no_hscroll(page, 'choix des thèmes'); st['picks'] += 1
                opts = page.locator('main .choice:not([disabled])'); opts.nth(rnd.randrange(opts.count())).click(); continue
            if has(page, 'Prêts !'):
                shot(page, f'{case}-handoff'); page.get_by_role('button', name='Prêts !').click(); continue
            if has(page, re.compile('^Duo')):
                shot(page, f'{case}-aid'); no_hscroll(page, 'aide')
                opts = [o for o in ['^Duo', '^Carré', '^Cash'] if page.get_by_role('button', name=re.compile(o)).count()]
                o = rnd.choice(opts); st['aids'][o.strip('^')] += 1
                page.get_by_role('button', name=re.compile(o)).click(); continue
            if has(page, 'J’ai répondu à voix haute'):
                shot(page, f'{case}-cash'); page.get_by_role('button', name='J’ai répondu à voix haute').click(); continue
            if has(page, re.compile('^✓ Accordé')):
                shot(page, f'{case}-judge')
                lab = page.get_by_role('button', name=re.compile('^✓ Accordé')).inner_text()
                if 'Mort subite' not in t and '(+5)' not in lab: errors.append(f'Cash ne vaut pas 5 : {lab}')
                page.get_by_role('button', name=re.compile('^✓ Accordé' if rnd.random() < .5 else '^✗ Refusé')).click(); continue
            if page.locator('.choices .choice').count() and not has(page, 'Au suivant'):
                page.locator('.choices .choice').nth(rnd.randrange(page.locator('.choices .choice').count())).click(); page.wait_for_timeout(300); continue
            if has(page, 'Au suivant'):
                shot(page, f'{case}-correction')
                if has(page, '↺ Rectifier l’arbitrage') and not st['rect']:
                    page.get_by_role('button', name='↺ Rectifier l’arbitrage').click(); st['rect'] += 1
                if 'Finale · partie 2' in t and not st['reload']:
                    page.reload(); page.wait_for_selector('text=Reprendre la partie'); page.locator('.card.selectable').first.click()
                    page.get_by_role('button', name='Reprendre').click(); st['reload'] += 1
                    if 'Finale · partie 2' not in page.inner_text('#app'): errors.append('reprise : mauvaise étape')
                    continue
                page.get_by_role('button', name='Au suivant').click(); continue
            if has(page, 'Continuer') or has(page, 'Résultat de la finale'):
                shot(page, f'{case}-end-{st["ends"]}'); st['ends'] += 1
                page.get_by_role('button', name=re.compile('^(Continuer|Résultat de la finale)$')).click(); continue
            raise RuntimeError('écran inattendu : ' + t[:400])
    raise RuntimeError('trop long')

def setup(page, teams, express):
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    page.get_by_role('button', name='✚ Nouvelle soirée').click()
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    page.wait_for_selector('text=Qui joue ?')
    if teams:
        page.get_by_role('button', name='Former les équipes').click(); page.get_by_role('button', name='Choisir le jeu').click()
    else:
        page.get_by_role('button', name='👤 Chacun pour soi').click()
        for _ in range(2): page.get_by_role('button', name='Joueurs : un de moins').click()
        page.get_by_role('button', name='Choisir le jeu').click()
    page.locator('button.card', has_text=re.compile('⚔️ LE DUEL')).click()
    page.locator('summary').click()
    page.get_by_role('button', name=re.compile(r'^3$' if express else r'^6 ★$')).click()  # questions par manche (v0.8.0)
    shot(page, f'mode-{teams}'); no_hscroll(page, 'mode')
    page.get_by_role('button', name='Jouer').click(); page.wait_for_selector('text=C’est parti !'); shot(page, f'explain-{teams}')
    page.get_by_role('button', name='C’est parti !').click()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = None
    for case, width, teams, express in [('solo', 320, False, True), ('equipes', 390, True, False)]:
        if ctx is None:
            ctx = browser.new_context(viewport={'width': width, 'height': 760}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
            page = ctx.new_page()
            page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        else: page.set_viewport_size({'width': width, 'height': 760})
        setup(page, teams, express)
        st = dict(chifoumi=0, picks=0, aids={'Duo': 0, 'Carré': 0, 'Cash': 0}, rect=0, reload=0, ends=0, tb=0, m2='')
        n = play(page, case, st)
        shot(page, f'{case}-podium')
        log(f'[{case} {width}px] terminé ({n} écrans) · {st}')
        log(f'[{case}] podium : ' + page.inner_text('.spotlight').replace('\n', ' '))
        if st['picks'] != 6: errors.append(f'{case} : 6 choix de thèmes attendus, {st["picks"]} faits')
        detail = page.locator('section.card', has_text='Le duel en détail').inner_text()
        log(f'[{case}] détail : ' + detail.replace('\n', ' | '))
        page.get_by_role('button', name='⚔️ Historique des duels').click(); page.wait_for_selector('text=Thèmes joués')
        shot(page, f'{case}-historique'); no_hscroll(page, 'historique')
        nb = page.locator('main section.card').count() - 1
        log(f'[{case}] historique : {nb} duel(s)')
        if nb != (1 if case == 'solo' else 2): errors.append(f'historique : {nb} duels')
        page.get_by_role('button', name='Retour').click()
        page.get_by_role('button', name='Accueil').last.click()
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
sys.exit(1 if errors else 0)
