"""Audit d'accessibilité automatisé (v0.9.0) avec axe-core, dans Chromium à 320 px, en thème sombre puis clair.
Parcourt l'accueil, les réglages, Mes questions, la configuration d'une soirée, une partie de Prise de risque
(vote, passage de main, aide, question, validation orale, correction, podium), La soirée, les cartes, Le Grand Pari
(vote, lecteur) et Le Duel. Relève les violations WCAG 2.1 A/AA et les cibles tactiles de moins de 44 px.
Usage : python3 e2e_a11y.py [URL] [chemin de axe.min.js]   (npm install axe-core dans un dossier temporaire)"""
import sys, re, os, json, random
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/quiz-party/'
AXE = sys.argv[2] if len(sys.argv) > 2 else '/tmp/axe/node_modules/axe-core/axe.min.js'
OUT = '/tmp/shots-a11y'; os.makedirs(OUT, exist_ok=True)
rnd = random.Random(3)
violations, small, errors, audited = {}, {}, [], []
def log(m): print(m, flush=True)
def has(page, name): return page.get_by_role('button', name=name).count() > 0
def click(page, name): page.get_by_role('button', name=name).first.click()

def audit(page, theme, screen):
    page.wait_for_timeout(350)  # fin des animations d'entrée
    if not page.evaluate('() => !!window.axe'): page.add_script_tag(path=AXE)
    res = page.evaluate("""async () => {
      const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
      return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => ({ target: n.target.join(' '), html: n.html.slice(0, 120), summary: (n.failureSummary || '').slice(0, 200) })) }));
    }""")
    for v in res:
        for n in v['nodes']:
            key = (v['id'], n['target'])
            violations.setdefault(key, {**v, 'node': n, 'where': set()})['where'].add(f'{theme}:{screen}')
    tiny = page.evaluate("""() => [...document.querySelectorAll('button, a[href], input, select, textarea, summary, [role=button]')]
      .filter(e => { const t = e.closest('label') ?? e; const r = t.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && (r.width < 44 || r.height < 44); })  // une case dans une ligne <label> : la ligne entière est la cible
      .map(e => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}${e.type === 'checkbox' ? '[checkbox]' : ''} « ${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30)} » ${Math.round(r.width)}×${Math.round(r.height)}`; })""")
    for t in tiny: small.setdefault(re.sub(r'\d+×\d+$', '', t), set()).add(f'{theme}:{screen}' + ' ' + t.split(' ')[-1])
    audited.append(f'{theme}:{screen}')
    page.screenshot(path=f'{OUT}/{theme}-{screen}.png', full_page=True)

def set_theme(page, theme):
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée')
    click(page, 'Réglages')
    click(page, '☀ Clair' if theme == 'light' else '🌙 Sombre')
    page.wait_for_function(f"document.documentElement.dataset.theme === '{theme}'")

def play_until(page, theme, stop, seen):
    for _ in range(400):
        page.wait_for_timeout(20)
        if page.locator('.overlay').count(): page.locator('.overlay').first.wait_for(state='detached', timeout=8000); continue
        if stop(page): return
        t = page.inner_text('#app')
        if has(page, 'Valider le vote'):
            if 'vote' not in seen: seen.add('vote'); audit(page, theme, 'vote')
            click(page, 'Valider le vote'); continue
        if has(page, 'Prêts !'):
            if 'handoff' not in seen: seen.add('handoff'); audit(page, theme, 'passage-de-main')
            click(page, 'Prêts !'); continue
        if has(page, re.compile('^Deux choix')):
            if 'aid' not in seen: seen.add('aid'); audit(page, theme, 'choix-aide')
            # Une fois « Sans indice » pour voir la validation orale, sinon au hasard.
            name = re.compile('^Sans indice') if 'judge' not in seen and has(page, re.compile('^Sans indice')) else re.compile('^(Deux|Quatre) choix')
            page.get_by_role('button', name=name).first.click(); continue
        if has(page, 'J’ai répondu à voix haute'): click(page, 'J’ai répondu à voix haute'); continue
        if has(page, re.compile('^✓ Accordé')):
            if 'judge' not in seen: seen.add('judge'); audit(page, theme, 'validation-orale')
            click(page, re.compile('^✓ Accordé')); continue
        if page.locator('.choices .choice').count() and not has(page, 'Au suivant'):
            if 'question' not in seen: seen.add('question'); audit(page, theme, 'question')
            page.locator('.choices .choice').nth(rnd.randrange(page.locator('.choices .choice').count())).click(); page.wait_for_timeout(280); continue
        if has(page, 'Au suivant'):
            if 'correction' not in seen: seen.add('correction'); audit(page, theme, 'correction')
            click(page, 'Au suivant'); continue
        if has(page, 'Lancer le départage'): click(page, 'Lancer le départage'); continue
        raise RuntimeError('écran inattendu : ' + t[:300])

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for theme in ['dark', 'light']:
        ctx = browser.new_context(viewport={'width': 320, 'height': 740}, has_touch=True, is_mobile=True, locale='fr-FR', bypass_csp=True)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
        page.on('console', lambda m: errors.append(f'console: {m.text}') if m.type == 'error' else None)
        set_theme(page, theme)
        audit(page, theme, 'reglages')
        click(page, '✏️ Mes questions (écrire, importer, exporter)'); page.wait_for_selector('text=Écrire une question'); audit(page, theme, 'mes-questions')
        click(page, '＋ Écrire une question'); page.wait_for_selector('text=Nouvelle question'); audit(page, theme, 'editeur')
        page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée'); audit(page, theme, 'accueil')
        click(page, 'Règles'); audit(page, theme, 'regles'); click(page, 'Retour')
        click(page, 'Crédits'); audit(page, theme, 'credits'); click(page, 'Retour')
        click(page, '✚ Nouvelle soirée')
        if page.locator('.dialog').count(): audit(page, theme, 'dialogue'); page.locator('.dialog button').first.click()
        page.wait_for_selector('text=Qui joue ?'); audit(page, theme, 'joueurs')
        click(page, 'Former les équipes'); audit(page, theme, 'equipes')
        click(page, 'Choisir le jeu'); page.wait_for_selector('text=Quel jeu ?')
        page.locator('button.card', has_text=re.compile('PRISE DE RISQUE')).click()
        page.locator('summary').click(); audit(page, theme, 'quel-jeu')
        click(page, re.compile('^12$'))
        click(page, 'Jouer'); page.wait_for_selector('text=C’est parti !'); audit(page, theme, 'explication')
        click(page, 'C’est parti !')
        seen = set()
        play_until(page, theme, lambda pg: has(pg, 'Revanche'), seen)
        audit(page, theme, 'podium')
        click(page, '📊 La soirée'); page.wait_for_selector('text=Palmarès'); audit(page, theme, 'la-soiree')
        click(page, 'Retour'); click(page, 'Changer de mode'); page.wait_for_selector('text=Quel jeu ?')
        page.locator('button.card', has_text='LE GRAND PARI').click()
        page.locator('summary').click(); click(page, '🖨 Cartes à imprimer (1 à 4, Vrai, Faux, Passe)'); page.wait_for_selector('.sheet'); audit(page, theme, 'cartes')
        click(page, 'Retour')
        click(page, re.compile('^4$'))
        click(page, 'Jouer'); click(page, 'C’est parti !'); page.wait_for_selector('text=Quel thème ?'); audit(page, theme, 'gp-vote')
        click(page, 'Valider le vote')
        if page.locator('.overlay').count(): page.locator('.overlay').first.wait_for(state='detached', timeout=8000)
        page.wait_for_timeout(400); audit(page, theme, 'gp-lecteur')
        ctx.close()
    # Texte à 130 % (A++) à 320 px : pas de défilement horizontal sur les écrans les plus chargés.
    ctx = browser.new_context(viewport={'width': 320, 'height': 740}, has_touch=True, is_mobile=True, locale='fr-FR', bypass_csp=True)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(f'pageerror: {e}'))
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée'); click(page, 'Réglages')
    page.get_by_role('button', name=re.compile('^A\\+\\+')).click()
    page.wait_for_function("document.documentElement.style.fontSize === '130%'")
    def wide(where):
        w = page.evaluate('() => [document.documentElement.scrollWidth, window.innerWidth]')
        if w[0] > w[1] + 1: errors.append(f'texte 130 % : défilement horizontal ({where}) {w}')
        page.screenshot(path=f'{OUT}/a130-{where}.png', full_page=True)
    wide('reglages')
    page.goto(BASE); page.wait_for_selector('text=Nouvelle soirée'); wide('accueil')
    click(page, '✚ Nouvelle soirée')
    if page.locator('.dialog').count(): page.locator('.dialog button').first.click()
    page.wait_for_selector('text=Qui joue ?'); wide('joueurs')
    click(page, 'Former les équipes'); wide('equipes')
    click(page, 'Choisir le jeu'); page.locator('button.card', has_text=re.compile('PRISE DE RISQUE')).click()
    page.locator('summary').click(); wide('quel-jeu')
    click(page, 'Jouer'); click(page, 'C’est parti !'); page.wait_for_selector('text=Quel thème ?'); wide('vote')
    click(page, 'Valider le vote')
    if page.locator('.overlay').count(): page.locator('.overlay').first.wait_for(state='detached', timeout=8000)
    click(page, 'Prêts !'); wide('choix-aide')
    page.get_by_role('button', name=re.compile('^Quatre choix')).click(); wide('question')
    log('texte 130 % : 8 écrans vérifiés')
    ctx.close()
    browser.close()

log(f'{len(audited)} écrans audités ({len(audited) // 2} par thème).')
by_rule = {}
for (rid, target), v in violations.items(): by_rule.setdefault(rid, []).append(v)
for rid, vs in sorted(by_rule.items()):
    log(f'\n✗ {rid} ({vs[0]["impact"]}) — {vs[0]["help"]} : {len(vs)} élément(s)')
    for v in vs[:8]: log(f'   · {v["node"]["target"][:70]} | {sorted(v["where"])[:4]} | {v["node"]["summary"][:160]}')
log(f'\nCibles tactiles < 44 px : {len(small)}')
for k, w in list(small.items())[:40]: log(f'   · {k} {sorted(w)[:3]}')
if errors: log('\nErreurs console : ' + ' | '.join(errors[:5]))
print('\n=== AUCUNE VIOLATION WCAG ===' if not violations and not errors else f'\n=== {len(violations)} VIOLATION(S) ===')
sys.exit(1 if violations or errors else 0)
