"""Le Fauteuil classique (D18) dans Chromium.
Cas 1 (320 px) : 4 joueurs, express. Partie 1 sans champion (qualifications, éventuel barrage, finale) ;
le vainqueur s'assoit dans le Fauteuil. Partie 2 « défense du Fauteuil » : le champion ne joue pas les
qualifications, valide les Cash, choisit les thèmes ; rechargement en pleine qualification.
Cas 2 (390 px) : 3 équipes, partie complète (6 questions par manche)."""
import sys, re, random, os
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
OUT = '/tmp/shots-fauteuil'; os.makedirs(OUT, exist_ok=True)
errors, seen = [], set()
rnd = random.Random(18)
def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def shot(page, key):
    if key not in seen: seen.add(key); page.screenshot(path=f'{OUT}/{key}.png', full_page=True)
def no_hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

NEXT_BTN = re.compile('^(Revanche|Partie suivante \\(défense du Fauteuil\\))$')

def play(page, case, st):
    for step in range(5000):
        page.wait_for_timeout(20)
        if has(page, NEXT_BTN): return step
        t = page.inner_text('#app')
        for name in ['Commencer', 'Tirer le thème au sort', 'Voir les thèmes', 'Lancer la partie', 'Lancer la mort subite', 'Lancer le barrage', 'Manche 2', 'Découvrir la finale']:
            if has(page, name):
                shot(page, f'{case}-{name}'); no_hscroll(page, name)
                page.get_by_role('button', name=name).click()
                if name == 'Tirer le thème au sort': page.locator('.overlay').wait_for(state='detached', timeout=8000)
                if name == 'Lancer le barrage': st['barrage'] += 1
                if name == 'Lancer la mort subite': st['tb'] += 1
                if name == 'Voir les thèmes' and not st['fin']:
                    pass
                break
        else:
            if 'Qui a gagné le chifoumi' in t:
                shot(page, f'{case}-chifoumi'); st['chifoumi'] += 1
                page.locator('main .choice').nth(rnd.randrange(2)).click(); continue
            if 'choisissez' in t and page.locator('main .choice:not([disabled])').count():
                if not st['fin']:
                    st['fin'] = page.inner_text('#app')
                shot(page, f'{case}-pick-{st["picks"] % 2}'); no_hscroll(page, 'choix des thèmes'); st['picks'] += 1
                if st['champion'] and st['picks'] == 1 and not t.startswith('') : pass
                if st['champion'] and st['picks'] in (1, 2, 3) and not re.search(re.escape(st['champion']) + ', choisissez', t):
                    errors.append(f'le champion devrait choisir : {t[:120]}')
                opts = page.locator('main .choice:not([disabled])'); opts.nth(rnd.randrange(opts.count())).click(); continue
            if has(page, 'Prêts !'):
                shot(page, f'{case}-handoff'); no_hscroll(page, 'passage de main')
                m = re.search('Lumière sur (.+?) !', t)
                who = m.group(1) if m else '?'
                if 'Qualifications' in t or 'Barrage' in t:
                    st['qualif_turns'] += 1
                    if st['champion'] and who == st['champion']: errors.append('le champion joue une qualification')
                    if st['champion'] and f'👑 {st["champion"]} lit la question' not in t: errors.append('consigne du lecteur champion absente')
                page.get_by_role('button', name='Prêts !').click(); continue
            if has(page, re.compile('^Duo')):
                shot(page, f'{case}-aid'); no_hscroll(page, 'aide')
                opts = [o for o in ['^Duo', '^Carré', '^Cash'] if page.get_by_role('button', name=re.compile(o)).count()]
                o = rnd.choice(opts); st['aids'][o.strip('^')] += 1
                page.get_by_role('button', name=re.compile(o)).click(); continue
            if has(page, 'J’ai répondu à voix haute'):
                page.get_by_role('button', name='J’ai répondu à voix haute').click(); continue
            if has(page, re.compile('^✓ Accordé')):
                shot(page, f'{case}-judge')
                lab = page.get_by_role('button', name=re.compile('^✓ Accordé')).inner_text()
                if 'Barrage' not in t and 'Mort subite' not in t and '(+5)' not in lab: errors.append(f'Cash ne vaut pas 5 : {lab}')
                if st['champion'] and 'Qualifications' in t and not re.search('Validation par\\s*\\S*\\s*' + re.escape(st['champion']), t):
                    errors.append('la validation en qualification devrait revenir au champion : ' + t[t.find('Validation'):][:80])
                page.get_by_role('button', name=re.compile('^✓ Accordé' if rnd.random() < .5 else '^✗ Refusé')).click(); continue
            if page.locator('.choices .choice').count() and not has(page, 'Au suivant'):
                page.locator('.choices .choice').nth(rnd.randrange(page.locator('.choices .choice').count())).click(); page.wait_for_timeout(250); continue
            if has(page, 'Au suivant'):
                shot(page, f'{case}-correction')
                if st['reload_at'] and st['reload_at'] in t and not st['reload']:
                    page.reload(); page.wait_for_selector('text=Reprendre la partie'); page.locator('.card.selectable').first.click()
                    page.get_by_role('button', name='Reprendre').click(); st['reload'] += 1
                    if st['reload_at'] not in page.inner_text('#app'): errors.append('reprise : mauvaise étape')
                    continue
                page.get_by_role('button', name='Au suivant').click(); continue
            if has(page, 'Continuer') or has(page, 'Résultat de la finale'):
                shot(page, f'{case}-end-{st["ends"]}'); st['ends'] += 1; no_hscroll(page, 'fin de manche')
                page.get_by_role('button', name=re.compile('^(Continuer|Résultat de la finale)$')).click(); continue
            raise RuntimeError('écran inattendu : ' + t[:400])
    raise RuntimeError('trop long')

def setup(page, teams, express):
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    page.get_by_role('button', name='✚ Nouvelle soirée').click()
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    page.wait_for_selector('text=Qui joue ?')
    if teams:
        page.get_by_role('button', name='Équipes : un de plus').click()
        page.get_by_role('button', name='Former les équipes').click(); page.get_by_role('button', name='Choisir le jeu').click()
    else:
        page.get_by_role('button', name='👤 Chacun pour soi').click()
        page.get_by_role('button', name='Choisir le jeu').click()
    choose(page, express, f'mode-{teams}')

def choose(page, express, key):
    page.locator('button.card', has_text=re.compile('👑 LE FAUTEUIL')).click()
    page.locator('summary').click()
    page.get_by_role('button', name=re.compile(r'^3$' if express else r'^6 ★$')).click()  # questions par manche (v0.8.0)
    shot(page, key); no_hscroll(page, 'mode')
    page.get_by_role('button', name='Jouer').click(); page.wait_for_selector('text=C’est parti !'); shot(page, key + '-explain')
    page.get_by_role('button', name='C’est parti !').click()

def new_state(champion=None, reload_at=None):
    return dict(chifoumi=0, picks=0, aids={'Duo': 0, 'Carré': 0, 'Cash': 0}, reload=0, ends=0, tb=0, barrage=0, fin='', champion=champion, qualif_turns=0, reload_at=reload_at)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 320, 'height': 760}, has_touch=True, is_mobile=True, locale='fr-FR', device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))

    # ----- Cas 1 : 4 joueurs, express, deux parties -----
    setup(page, False, True)
    st = new_state()
    n = play(page, 'solo1', st); shot(page, 'solo1-podium')
    pod = page.inner_text('.spotlight')
    log(f'[solo 320px · partie 1] {n} écrans · {st | {"fin": ""}}')
    log('[solo · partie 1] podium : ' + pod.replace('\n', ' '))
    m = re.search('👑 (.+?) s’assoit dans le Fauteuil', pod)
    if st['qualif_turns'] < 4 * 2 * 3: errors.append(f'qualifications : {st["qualif_turns"]} tours')
    if not m: errors.append('partie 1 : pas de nouveau champion'); champ = None
    else: champ = m.group(1)
    if st['picks'] != 6: errors.append(f'partie 1 : 6 choix de thèmes attendus, {st["picks"]}')
    log('[solo · partie 1] qualifications : ' + page.locator('section.card', has_text=re.compile('^Qualifications')).inner_text().replace('\n', ' | '))
    page.get_by_role('button', name='Partie suivante (défense du Fauteuil)').click()
    page.wait_for_selector('text=Qualifications')
    if champ and f'👑' not in page.inner_text('#app'): errors.append('carte du champion absente')
    shot(page, 'solo2-intro')
    st2 = new_state(champion=champ, reload_at='Qualifications · manche 2/2')
    n2 = play(page, 'solo2', st2); shot(page, 'solo2-podium')
    pod2 = page.inner_text('.spotlight')
    log(f'[solo 320px · partie 2] {n2} écrans · {st2 | {"fin": ""}}')
    log('[solo · partie 2] podium : ' + pod2.replace('\n', ' '))
    if st2['qualif_turns'] < 3 * 2 * 3: errors.append(f'partie 2 : {st2["qualif_turns"]} tours de qualification')
    if st2['reload'] != 1: errors.append('partie 2 : rechargement non testé')
    if 'garde' not in pod2 and 's’assoit' not in pod2: errors.append('partie 2 : podium du Fauteuil absent')
    if 'garde' in pod2 and '1 défense réussie' not in pod2: errors.append('règne non affiché')
    # Écran des modes : le champion est annoncé, « Libérer le Fauteuil » le retire.
    page.get_by_role('button', name='Changer de mode').click(); page.wait_for_selector('text=Quel jeu ?')
    page.locator('button.card', has_text=re.compile('👑 LE FAUTEUIL')).click()
    card = page.locator('button.card', has_text=re.compile('👑 LE FAUTEUIL')).inner_text()
    log('[solo] carte du mode : ' + card.replace('\n', ' '))
    if 'défend le Fauteuil' not in card: errors.append('champion non annoncé sur la carte du mode')
    shot(page, 'mode-champion'); no_hscroll(page, 'mode avec champion')
    page.get_by_role('button', name='Libérer le Fauteuil (repartir sans champion)').click(); page.wait_for_timeout(400)
    if 'défend le Fauteuil' in page.locator('button.card', has_text=re.compile('👑 LE FAUTEUIL')).inner_text(): errors.append('Fauteuil non libéré')
    page.get_by_role('button', name='Accueil').last.click() if has(page, 'Accueil') else None

    # ----- Cas 2 : 3 équipes, partie complète -----
    page.set_viewport_size({'width': 390, 'height': 760})
    setup(page, True, False)
    st3 = new_state()
    n3 = play(page, 'equipes', st3); shot(page, 'equipes-podium')
    log(f'[équipes 390px] {n3} écrans · {st3 | {"fin": ""}}')
    log('[équipes] podium : ' + page.inner_text('.spotlight').replace('\n', ' '))
    if st3['qualif_turns'] < 3 * 2 * 6: errors.append(f'équipes : {st3["qualif_turns"]} tours de qualification')
    log('[équipes] détail : ' + page.locator('section.card', has_text='La partie en détail').inner_text().replace('\n', ' | '))
    page.get_by_role('button', name='⚔️ Historique des duels').click(); page.wait_for_selector('text=Thèmes joués')
    shot(page, 'historique'); no_hscroll(page, 'historique')
    hist = page.inner_text('main')
    if hist.count('👑 Fauteuil') != 3: errors.append(f'historique : {hist.count("👑 Fauteuil")} parties du Fauteuil')
    browser.close()
print('=== AUCUNE ERREUR ===' if not errors else '=== ERREURS ===\n' + '\n'.join(' - ' + e for e in errors[:20]))
sys.exit(1 if errors else 0)
