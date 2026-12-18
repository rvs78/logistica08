"""Prova de punta a punta (Playwright, spec 003 criteri 3): entrada, avatar, trucada del CECOS, avís 1 (teletransport amb el
ganxo de prova ?test=1), baixar a peu, primer contacte, PMA, box START, balanç i PDF. Sense errors de consola.
Ús: python tests/e2e.py http://localhost:8765/ <carpeta> [WxH ...]   (cal: pip install playwright && playwright install chromium)"""
import sys, os
from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/?test=1'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'e2e-out'
SIZES = sys.argv[3:] or ['1920x1080', '1366x768']
PASS = os.environ.get('CLASS_PASS')
if not PASS:
    if not sys.stdin.isatty():
        sys.exit('Defineix CLASS_PASS per executar les proves de navegador.')
    from getpass import getpass
    PASS = getpass('Contrasenya de les proves: ')
os.makedirs(OUT, exist_ok=True)

def run(size):
    w, h = map(int, size.split('x'))
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
        ctx = b.new_context(has_touch=w < 800, viewport={'width': w, 'height': h}, accept_downloads=True)
        pg = ctx.new_page()
        pg.set_default_timeout(60000)
        # Permet els fitxers del joc a Pages i bloqueja enviaments de prova al rànquing.
        root = URL.split('?', 1)[0]
        pg.route('**/*', lambda route: route.continue_() if route.request.url.startswith(root)
                 and route.request.method in ('GET', 'HEAD') else route.abort())
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.on('pageerror', lambda e: (print(e, flush=True), errs.append(str(e))))
        pg.goto(URL); pg.wait_for_timeout(500)
        pg.screenshot(path=f'{OUT}/{size}-1-entrada.png')
        def check_delivery(count):
            pg.wait_for_selector('.deliv')
            rows = pg.locator('.deliv li')
            assert rows.count() == count
            # En pantalles baixes els avisos duplicats tapaven el botó de retorn al carrer.
            notices = pg.locator('#toasts').inner_text()
            for name in rows.locator('b').all_inner_texts():
                assert name not in notices
            pg.screenshot(path=f'{OUT}/{size}-5b-lliurament-{count}.png')

        def login():
            pg.fill('input[name=name]', 'Prova Alumna Test')
            pg.fill('input[name=email]', 'alum.prova@isvh.cat')
            pg.fill('input[name=pass]', PASS)
            pg.click('#lg button')
        login()
        pg.wait_for_selector('#bGo')
        pg.click('.avopt[data-av=f]')  # avatar: TES noia
        pg.screenshot(path=f'{OUT}/{size}-2-briefing.png')
        pg.click('#bGo'); pg.wait_for_selector('.notif.call:not(.queued)')  # trucada del CECOS
        pg.keyboard.press('KeyR'); pg.wait_for_function('window.__rbcn.g.announced.includes("metro")', timeout=15000)
        if w < 800:
            pg.tap('#bMap')
            pg.tap('.destinations [data-id=metro]')
            pg.wait_for_function("() => __rbcn.g.target === 'metro' && !__rbcn.game.paused")
        if w == 1366:
            # La càmera de cabina reutilitza la posició real de l'ambulància.
            pg.keyboard.press('KeyV')
            pg.wait_for_function("() => __rbcn.game.view === 'cab'")
            pg.screenshot(path=f'{OUT}/{size}-2b-cabina.png')
            pg.keyboard.press('KeyV')
            pg.wait_for_function("() => __rbcn.game.view === 'chase'")
        # Avís 1: ambulància a prop, baixar (F), anar a peu fins a les víctimes i primer contacte correcte.
        pg.evaluate('window.__rbcn.game.teleport(2*133.3-14, 133.3+2, -Math.PI/2)')
        pg.keyboard.press('KeyF'); pg.wait_for_function('window.__rbcn.game.mode === "foot"')
        pg.evaluate('window.__rbcn.game.walkTo(2*133.3-32, 133.3+4)')
        pg.wait_for_selector('#prompt[data-kind=inc]:not([hidden])'); pg.screenshot(path=f'{OUT}/{size}-3-ciutat.png')
        pg.keyboard.press('KeyE'); pg.wait_for_selector('.vcard')
        for card in pg.query_selector_all('.vcard'):
            card.query_selector('[data-a=walk]').click(); card.query_selector('[data-a=breath]').click()
        pg.screenshot(path=f'{OUT}/{size}-4-contacte.png')
        cards = pg.query_selector_all('.vcard')
        cards[1].query_selector('[data-d=carrega]').click()
        assert cards[0].query_selector('[data-d=carrega]').is_disabled()
        cards[0].query_selector('[data-d=trobada]').click()
        pg.wait_for_selector('.modal', state='detached')
        pg.wait_for_selector('.attend[data-stage=onboard]')
        assert not pg.locator('#atColor').count()
        pg.screenshot(path=f'{OUT}/{size}-4b-bord.png')
        pg.click('#atSend')
        pg.wait_for_function("() => __rbcn.game.mode === 'car' && __rbcn.g.auto === 'H'")
        assert pg.evaluate("() => !__rbcn.g.victims[1].triage && __rbcn.g.victims[1].care.man.length === 0")
        pg.wait_for_selector('#gpsTurn:not([hidden])')
        assert 'PMA' in pg.inner_text('#transfer')
        pg.screenshot(path=f'{OUT}/{size}-4b-ruta.png')
        if w < 800:
            pg.wait_for_selector('.notif.call:not(.queued) .na button')
            pg.tap('.notif.call:not(.queued) .na button')
            pg.wait_for_function("() => __rbcn.g.announced.includes('facana')")
            pg.tap('#bMap')
            assert pg.locator('.destinations [data-id=facana]').is_disabled()
            pg.tap('.destinations [data-id=H]')
            assert pg.evaluate("() => __rbcn.g.target === 'H' && !__rbcn.game.paused")
        pg.evaluate('__rbcn.hospital()')
        assert not pg.locator('.box').count()
        # Aproximació de 52 m amb la física real, independent dels fps del navegador.
        assert pg.evaluate('''() => {
            const { game, hospital } = __rbcn;
            game.teleport(6*133.3, 2.5*133.3, Math.PI/2);
            const c = game.car;
            c.input.up = 1;
            for (let i=0; i<225; i++) c.step(1/60);
            hospital();
            if (document.querySelector('.box') || c.v < 5) return false;
            c.input.up = 0; c.input.brake = 1;
            for (let i=0; i<120; i++) c.step(1/60);
            c.input.brake = 0;
            return !c.v && Math.abs(c.x - (6*133.3+52)) < 12;
        }''')
        pg.wait_for_selector('#prompt[data-kind=hosp]:not([hidden])')
        pg.wait_for_function("() => document.querySelector('#transfer').textContent.includes('Descarrega')")
        pg.screenshot(path=f'{OUT}/{size}-4c-pma.png')
        if w < 800:
            pg.tap('#prompt')
        else:
            pg.keyboard.press('KeyE')
        pg.wait_for_selector('.attend[data-stage=hospital] #atColor')
        pg.screenshot(path=f'{OUT}/{size}-5-box.png')
        pg.click('.tc.red'); pg.click('[data-t=canell]'); pg.click('#atOk')
        check_delivery(1)
        pg.click('.dlg-body [data-close]')
        pg.wait_for_function("() => __rbcn.g.victims[1].status === 'done' && !__rbcn.g.target")
        if w == 1366:
            # Segon trasllat. Una primera víctima estable permet carregar la segona.
            pg.wait_for_selector('.notif.call:not(.queued)')
            pg.keyboard.press('KeyR')
            pg.wait_for_function("() => __rbcn.g.announced.includes('facana')")
            pg.evaluate('__rbcn.game.teleport(3*133.3+24, 2*133.3, Math.PI/2)')
            pg.keyboard.press('KeyF')
            pg.evaluate('__rbcn.game.walkTo(3*133.3+36, 2*133.3)')
            pg.click('#prompt[data-kind=inc]:not([hidden])')
            cards = pg.locator('.vcard')
            cards.nth(0).locator('[data-d=carrega]').click()
            assert cards.nth(1).locator('[data-d=carrega]').is_enabled()
            cards.nth(1).locator('[data-d=carrega]').click()
            assert cards.nth(2).locator('[data-d=carrega]').is_disabled()
            pg.click('#leaveScene')
            pg.click('#atSend')
            pg.click('[data-m=bleed]')
            pg.click('#atSend')
            pg.wait_for_function("() => __rbcn.g.auto === 'H' && __rbcn.game.mode === 'car'")
            assert pg.locator('[data-id=facana]').is_disabled()
            pg.evaluate('__rbcn.game.teleport(6*133.3+52, 2.5*133.3, Math.PI/2)')
            pg.click('#prompt[data-kind=hosp]:not([hidden])')
            for color in ['yellow', 'red']:
                pg.click('.tc.' + color)
                pg.click('[data-t=canell]')
                pg.click('#atOk')
                if color == 'yellow':
                    # Si es recarrega entre dues fitxes, la primera ja queda confirmada.
                    pg.reload()
                    login()
                    pg.wait_for_selector('.attend[data-stage=hospital] #atColor')
                    assert pg.evaluate("() => __rbcn.g.victims[2].triage.color === 'yellow' && !__rbcn.g.victims[3].triage")
            check_delivery(2)
            assert pg.evaluate("() => __rbcn.g.victims[3].triage.man.includes('bleed') && __rbcn.g.victims[4].status === 'scene'")
            pg.click('.dlg-body [data-close]')
            pg.wait_for_function("() => __rbcn.g.auto === 'facana' && !__rbcn.g.target")
            # Si el tall coincideix amb l'ambulància, pot sortir-ne abans que caigui la runa.
            pg.evaluate('''() => {
                const {game, g} = __rbcn;
                game.teleport(3*133.3, 3.5*133.3, 0);
                if (!g.shocks.includes(0)) g.t = 33;
            }''')
            pg.wait_for_function('() => __rbcn.g.shocks.includes(0)')
            assert pg.evaluate('() => !__rbcn.game.car.blocked(3*133.3, 3.5*133.3)')
            pg.evaluate('__rbcn.game.teleport(3*133.3, 3.5*133.3+20, 0)')
            pg.wait_for_function('() => __rbcn.game.car.blocked(3*133.3, 3.5*133.3)')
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
