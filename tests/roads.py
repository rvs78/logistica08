"""Conducció simulada en escenaris 3D. Ús: python tests/roads.py http://localhost:8765/"""
import os
import sys
from playwright.sync_api import sync_playwright

url = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/').rstrip('/') + '/?test=1'
failures = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 820, 'height': 520})
    page.goto(url)
    shift = page.evaluate('async () => (await import("./tests/shift.js")).playShift()')
    page.close()
    assert shift['done'] and shift['trips'] == 8 and shift['grade'] == 10, shift
    assert shift['stats']['attended'] == 15 and shift['stats']['retriage'] == '2 / 2', shift
    print('Torn complet amb salts de trajecte · 15 víctimes, 8 trasllats i 2 retriatges OK')
    for seed in range(24):
        quality = ['low', 'mid', 'high'][seed % 3]
        page = browser.new_page()
        page.goto(url)
        failures.extend(page.evaluate('async ([n,q]) => (await import("./tests/roads.js")).checkRoads(n,q)', [seed, quality]))
        page.close()
    browser.close()
assert not failures, failures
print('24 escenaris × 6 avisos × 3 estats dels carrers × 2 sentits OK')
