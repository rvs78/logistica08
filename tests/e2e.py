"""Prova de punta a punta (Playwright, spec 003 criteri 3): entrada, avatar, trucada del CECOS, avís 1 (teletransport amb el
ganxo de prova ?test=1), baixar a peu, primer contacte, PMA, box START, balanç i PDF. Sense errors de consola.
Ús: python tests/e2e.py http://localhost:8765/ <carpeta> [WxH ...]   (cal: pip install playwright && playwright install chromium)"""
import sys, os
from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/?test=1'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'e2e-out'
SIZES = sys.argv[3:] or ['1920x1080', '1366x768']
PASS = os.environ.get('CLASS_PASS', 'tes2026')  # contrasenya de classe de les proves (la de logistica07)
os.makedirs(OUT, exist_ok=True)

def run(size):
    w, h = map(int, size.split('x'))
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True)
        pg = ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/{size}-1-entrada.png')
        pg.fill('input[name=name]', 'Prova Alumna Test'); pg.fill('input[name=email]', 'alum.prova@isvh.cat'); pg.fill('input[name=pass]', PASS)
        pg.click('#lg button'); pg.wait_for_selector('#bGo')
        pg.click('.avopt[data-av=f]')  # avatar: TES noia
        pg.screenshot(path=f'{OUT}/{size}-2-briefing.png')
        pg.click('#bGo'); pg.wait_for_selector('.notif.call')  # trucada del CECOS
        pg.keyboard.press('KeyR'); pg.wait_for_function('window.__rbcn.g.announced.includes("metro")', timeout=15000)
        # Avís 1: ambulància a prop, baixar (F), anar a peu fins a les víctimes i primer contacte correcte.
        pg.evaluate('window.__rbcn.game.teleport(2*133.3-14, 133.3+2, -Math.PI/2)')
        pg.keyboard.press('KeyF'); pg.wait_for_function('window.__rbcn.game.mode === "foot"')
        pg.evaluate('window.__rbcn.game.walkTo(2*133.3-32, 133.3+4)')
        pg.wait_for_selector('#prompt:not([hidden])'); pg.screenshot(path=f'{OUT}/{size}-3-ciutat.png')
        pg.keyboard.press('KeyE'); pg.wait_for_selector('.vcard')
        for card in pg.query_selector_all('.vcard'):
            card.query_selector('[data-a=walk]').click(); card.query_selector('[data-a=breath]').click()
        pg.screenshot(path=f'{OUT}/{size}-4-contacte.png')
        cards = pg.query_selector_all('.vcard')
        cards[0].query_selector('[data-d=trobada]').click(); cards[1].query_selector('[data-d=carrega]').click()
        pg.wait_for_selector('.modal', state='detached')
        # Torna a l'ambulància i cap al PMA. Box START (FR > 30 → vermell).
        pg.evaluate('window.__rbcn.game.walkTo(window.__rbcn.game.car.x + 3, window.__rbcn.game.car.z)')
        pg.keyboard.press('KeyF'); pg.wait_for_function('window.__rbcn.game.mode === "car"')
        pg.evaluate('window.__rbcn.game.teleport(6*133.3+52, 2.5*133.3, -Math.PI/2)')
        pg.wait_for_selector('#prompt:not([hidden])'); pg.click('#prompt'); pg.wait_for_selector('.box')
        rr = pg.evaluate('window.__rbcn.g.victims.find(v => v.id === "metro-1").vit.rr')
        pg.evaluate(f'window.__tapOverride = {round(rr / 4)}')
        pg.click('.act[data-a=breath]'); pg.wait_for_function('!document.querySelector(".act[data-a=breath]").disabled', timeout=10000)
        pg.screenshot(path=f'{OUT}/{size}-5-box.png')
        pg.click('.tc.red'); pg.click('[data-z=reanim]'); pg.click('[data-t=canell]'); pg.click('#bOk')
        pg.wait_for_selector('.box', state='detached')
        # Acaba i balanç.
        pg.click('#bEnd'); pg.click('#goEnd'); pg.wait_for_selector('.result')
        pg.screenshot(path=f'{OUT}/{size}-6-balanc.png', full_page=True)
        row = pg.inner_text('.vlist li:nth-child(2)')
        assert 'Tot correcte' in row, row
        with pg.expect_download() as dl:
            pg.click('#bPdf')
        dl.value.save_as(f'{OUT}/{size}-informe.pdf')
        b.close()
    return errs

ok = True
for s in SIZES:
    e = run(s)
    print(s, 'OK' if not e else f'ERRORS: {e}'); ok = ok and not e
sys.exit(0 if ok else 1)
