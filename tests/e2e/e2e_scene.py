"""Tous en scène : 3 pupitres simulés (3 navigateurs isolés) sur le service local (wrangler dev).
Parcours : création du salon, QR/lien, choix des pupitres, vote, jokers, rapidité, Loges, buzzer, départage éventuel,
podium. Coupure de l'hôte en cours de partie (pause, nouvel hôte, reprise), retour de l'hôte depuis l'accueil.
Vérifie aussi l'absence d'erreur console et de défilement horizontal (320 et 390 px)."""
import sys, re, random, os
from playwright.sync_api import sync_playwright

SITE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
SERVICE = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8787'
OUT = '/tmp/shots-scene'; os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)
errors, seen = [], set()
stats = {k: 0 for k in ['votes', 'jokers', 'answers', 'buzz', 'holds', 'loges', 'next', 'reveals']}

def log(m): print(m, flush=True)
def btn(page, name): return page.get_by_role('button', name=name)
def has(page, name): return btn(page, name).count() > 0
def shot(page, key):
    if key in seen: return
    seen.add(key); page.screenshot(path=f'{OUT}/{key}.png', full_page=True)
def hscroll(page, where):
    w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
    if w[0] > w[1] + 1: errors.append(f'défilement horizontal ({where}) {w}')

def watch(page, label):
    page.set_default_timeout(3000)
    page.on('console', lambda m: errors.append(f'[{label}] console {m.type}: {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[{label}] pageerror: {e}'))

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    widths = [390, 320, 390]
    ctxs = [browser.new_context(viewport={'width': w, 'height': 800}, has_touch=True) for w in widths]
    host = ctxs[0].new_page(); watch(host, 'hôte')
    host.goto(f'{SITE}?service={SERVICE}'); host.wait_for_selector('text=Nouvelle soirée')
    btn(host, re.compile('Nouvelle soirée')).click()
    host.wait_for_selector('text=Qui joue')
    btn(host, re.compile('Chacun pour soi')).click()
    # 3 joueurs
    while host.locator('.names input').count() > 3: btn(host, re.compile('un de moins')).first.click()
    while host.locator('.names input').count() < 3: btn(host, re.compile('un de plus')).first.click()
    for i, n in enumerate(['Alice', 'Bruno', 'Chloé']): host.locator('.names input').nth(i).fill(n)
    btn(host, 'Choisir le jeu').click()
    host.get_by_role('button', name=re.compile('TOUS EN SCÈNE')).click()
    host.locator('summary').click(); host.get_by_label('Partie express (12 questions)').check()
    shot(host, '01-mode'); hscroll(host, 'mode')
    btn(host, 'Jouer').click(); host.wait_for_selector('text=Ouvrir le salon'); shot(host, '02-explain')
    btn(host, 'Ouvrir le salon').click()
    host.wait_for_selector('.live .big'); code = host.locator('.live .big').first.inner_text().strip()
    log(f'salon {code}')
    assert host.locator('svg.qr').count() == 1, 'QR code absent'
    host.get_by_role('button', name=re.compile('Alice')).click()
    host.wait_for_selector('text=ce téléphone')
    pages = [host]
    for i, name in [(1, 'Bruno'), (2, 'Chloé')]:
        pg = ctxs[i].new_page(); watch(pg, name)
        pg.goto(f'{SITE}?salon={code}&service={SERVICE}')
        pg.wait_for_selector('text=Choisissez votre pupitre', timeout=10000)
        pg.get_by_role('button', name=re.compile(name)).click()
        pg.wait_for_selector('text=ce téléphone')
        pages.append(pg)
    shot(host, '03-lobby'); shot(pages[1], '03-lobby-320'); hscroll(pages[1], 'lobby')
    btn(host, re.compile('Lever le rideau')).click()

    labels = ['hôte', 'Bruno', 'Chloé']
    st = {'did_disconnect': False, 'reconnected': False, 'podium': False}

    def act(i, pg):
        t = pg.inner_text('#app', timeout=2000)
        if 'Bravo' in t or 'Ex æquo' in t:
            if all(pp is not None and ('Bravo' in pp.inner_text('#app') or 'Ex æquo' in pp.inner_text('#app')) for pp in pages):
                st['podium'] = True; shot(pg, '20-podium'); return True
            return False
        if 'Pause' in t and has(pg, re.compile('Reprendre')):
            shot(pg, '15-pause'); log(f'pause vue par {labels[i]} : il reprend')
            btn(pg, re.compile('Reprendre')).click(); return False
        if 'Votez pour le thème' in t and pg.locator('.choice.picked').count() == 0:
            shot(pg, f'04-vote-{i}'); pg.locator('.choices button').first.click(); stats['votes'] += 1; return False
        if 'JOKER ?' in t and has(pg, 'Pas de joker'):
            shot(pg, f'05-joker-{i}'); hscroll(pg, 'joker')
            enabled = pg.locator('.joker-grid button:not([disabled])')
            if rnd.random() < 0.3 and enabled.count():
                enabled.nth(rnd.randrange(enabled.count())).click(); pg.wait_for_timeout(100)
                if 'sur quelle équipe' in pg.inner_text('#app'):
                    shot(pg, '06-joker-cible'); pg.locator('.card .row button').first.click()
                stats['jokers'] += 1
            else: btn(pg, 'Pas de joker').click()
            return False
        if pg.locator('.buzzer').count():
            shot(pg, f'10-buzzer-{i}')
            b = pg.locator('.buzzer')
            if b.is_enabled(timeout=500) and rnd.random() < 0.6: b.click(timeout=1000); stats['buzz'] += 1
            return False
        if 'À vous !' in t:
            shot(pg, '11-main'); opts = pg.locator('.choices button:not([disabled])')
            if opts.count(): opts.nth(rnd.randrange(opts.count())).click(); stats['holds'] += 1
            return False
        if pg.locator('.choices button.choice:not([disabled])').count() and ('Manche 1' in t or 'Manche 2' in t or 'simultanés' in t) and 'Réponse envoyée' not in t:
            shot(pg, f'07-question-{i}'); hscroll(pg, 'question')
            opts = pg.locator('.choices button.choice:not([disabled])')
            opts.nth(rnd.randrange(opts.count())).click(); stats['answers'] += 1; return False
        if 'À vous de choisir une loge' in t:
            shot(pg, '12-loges'); pg.locator('.loge:not([disabled])').first.click(); stats['loges'] += 1; return False
        if 'Les Loges' in t: shot(pg, f'13-loges-{i}')
        if has(pg, 'Question suivante') or has(pg, 'Résultats') or has(pg, 'Podium'):
            stats['reveals'] += 1; shot(pg, f'08-reveal-{i}')
            if i == 0 and not st['did_disconnect'] and stats['next'] == 3:
                st['did_disconnect'] = True; log('coupure du pupitre hôte')
                pg.close(); pages[0] = None; return True
            for name in ['Question suivante', 'Résultats', 'Podium']:
                if has(pg, name): btn(pg, name).first.click(); stats['next'] += 1; break
        return False

    for step in range(8000):
        for i, pg in enumerate(list(pages)):
            if pg is None: continue
            try:
                if act(i, pg): break
            except Exception as e:
                if not any(k in str(e) for k in ('Timeout', 'detached', 'closed', 'not attached')): raise
        if st['podium']: break
        if st['did_disconnect'] and not st['reconnected'] and 'Pause' not in pages[1].inner_text('#app'):
            pg = ctxs[0].new_page(); watch(pg, 'hôte-retour')
            pg.goto(SITE + f'?service={SERVICE}'); pg.wait_for_selector('text=Revenir au salon', timeout=10000)
            shot(pg, '16-revenir'); pg.get_by_role('button', name=re.compile('Revenir au salon')).click()
            pg.wait_for_selector('.live', timeout=10000); pages[0] = pg; st['reconnected'] = True; log('hôte reconnecté')
        pages[1].wait_for_timeout(60)
    podium, reconnected = st['podium'], st['reconnected']
    log(f'podium atteint : {podium} · étapes {step}')
    log(f'statistiques : {stats}')
    res = pages[1].inner_text('#app')
    log('classement final : ' + ' | '.join(l for l in res.splitlines() if l.strip())[:300])
    shot(pages[1], '21-podium-320'); hscroll(pages[1], 'podium')
    browser.close()

bad = [e for e in errors if 'WebSocket' not in e and 'ERR_CONNECTION' not in e]
log(f'erreurs : {len(bad)}'); [log('  ' + e) for e in bad[:20]]
ok = podium and reconnected and not bad
log('RÉSULTAT : ' + ('OK' if ok else 'ÉCHEC'))
sys.exit(0 if ok else 1)
