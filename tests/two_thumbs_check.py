"""Plays with two thumbs, with real touches (about 20 seconds).

  python tests/two_thumbs_check.py [index.html or address]

Needs Playwright for Python and Chrome. Whichever thumb lifts first, the other one holds under the beam; thumbs that overlap
in turn all count; a thumb put down before the round goes on takes no dish when it takes over; and the result's buttons sleep
as long as one of two thumbs holds.
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGET = sys.argv[1] if len(sys.argv) > 1 else str(ROOT / 'index.html')
ADDRESS = TARGET if '://' in TARGET else pathlib.Path(TARGET).resolve().as_uri() + '?3d'  # the 3D version, however slow it is here
LEFT, RIGHT = {'x': 90, 'y': 640, 'id': 1}, {'x': 270, 'y': 640, 'id': 2}


def check():
    lines = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        page = browser.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2).new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ADDRESS)
        cdp = page.context.new_cdp_session(page)
        send = lambda kind, *points: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': list(points)})

        def both_then_lift(thumb):
            send('touchStart', LEFT); page.wait_for_timeout(60)
            send('touchStart', LEFT, RIGHT); page.wait_for_timeout(60)
            send('touchEnd', thumb)  # lifts this one only; an empty list lifts all

        def report(name, *expected):
            lines.append((name, [what for condition, what in expected if not condition] + errors))
            errors.clear()

        for name, thumb in (('left first', LEFT), ('right first', RIGHT)):
            page.evaluate("() => { startRound(); game.camera.until = 0; }")
            page.wait_for_function("game.camera.phase === 'warning'")
            both_then_lift(thumb)
            page.wait_for_function("game.camera.phase === 'beam'")
            holding = page.evaluate('!!game.press')
            page.wait_for_function("game.camera.phase === 'away'")
            report(f'under the beam, {name}', (holding, 'the thumb that stays does not hold'),
                   (page.evaluate('game.caught') == 0, 'caught with a thumb down'))
            send('touchEnd')

            page.evaluate("() => { startRound(); game.time = TUNING.partySeconds - 1; game.camera.until = 1e9; }")
            both_then_lift(thumb)
            page.wait_for_function("mode === 'end'")
            page.wait_for_timeout(2500)
            asleep = not page.evaluate('resultReady')
            send('touchEnd'); page.wait_for_timeout(1200)
            report(f'the result, {name}', (asleep, 'the buttons wake under a thumb'),
                   (page.evaluate('resultReady'), 'the buttons stay asleep without a thumb'))

        page.evaluate("""() => { startRound(); game.camera.until = 1e9; window.presses = 0;
          const real = Rules.press; Rules.press = g => { if (g === game) presses++; real(g); }; /* the rival presses too */ window.restore = () => { Rules.press = real; }; }""")
        for i in range(8):
            first, second = (LEFT, RIGHT) if i % 2 == 0 else (RIGHT, LEFT)
            send('touchStart', first); page.wait_for_timeout(70)
            send('touchStart', first, second); page.wait_for_timeout(60)
            send('touchEnd', first); page.wait_for_timeout(70)
            send('touchEnd'); page.wait_for_timeout(150)
        presses = page.evaluate('() => { restore(); return presses; }')
        report('overlapping taps', (presses == 16, f'{presses} of 16 count'))

        # Both thumbs go down while the round stands still; the first lifts, over a dish, when it moves again.
        page.evaluate("() => { startRound(); game.camera.until = 1e9; leavePage(); }")
        send('touchStart', LEFT); send('touchStart', LEFT, RIGHT)
        page.wait_for_function("!standsStill() && game.dishes.some(d => Math.abs(d.x) < 20)")
        send('touchEnd', LEFT)
        report('after a pause', (page.evaluate('!!game.press'), 'the second thumb does not take over'),
               (page.evaluate('!!touch && touch.onlyHolds && !game.press.dish'), 'the second thumb can take a dish'))
        send('touchEnd')
        browser.close()
    return lines


if __name__ == '__main__':
    lines = check()
    for label, problems in lines:
        print(label, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, problems in lines))
