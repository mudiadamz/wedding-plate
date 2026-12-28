"""Leaves the page during a round and comes back, with real touches (about 30 seconds).

  python tests/pause_check.py [index.html or address] [folder for screenshots]

Needs Playwright for Python and Chrome. At 320, 360 and 390 wide: leaving in plain play, under a camera warning, under the
beam and during a hold. Nothing may change while paused, the tap that goes on takes no dish, and who keeps the thumb down is
not caught. The start screen, a finished round and the result do not pause.
"""
import pathlib
import sys
from concurrent.futures import ProcessPoolExecutor

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGET = sys.argv[1] if len(sys.argv) > 1 else str(ROOT / 'index.html')
ADDRESS = TARGET if '://' in TARGET else pathlib.Path(TARGET).resolve().as_uri() + '?3d'  # the 3D version, however slow it is here
SHOTS = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None

# Frames keep coming here, unlike in a really hidden page: the round has to stand still by itself.
HELPERS = '''
window.pageIs = state => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
};
window.leave = how => { if (how === 'hidden') pageIs('hidden'); else window.dispatchEvent(new Event(how)); };
window.snapshot = () => JSON.stringify({ time: game.time, score: game.score, strikes: game.strikesLeft, caught: game.caught, pile: game.pile,
  falling: game.falling, dishes: game.dishes, lean: game.lean, camera: game.camera, clock });
// A round in the middle: some dishes on the plate, one above it, and the camera where the check wants it.
window.prepare = phase => {
  startRound(); game.camera.until = 1e9;
  const step = () => { Rules.step(game, 1 / 60); if (game.over) throw new Error('the prepared round is over'); };
  for (let n = 0; n < 3; n++) {
    while (!game.dishes.some(d => Math.abs(d.x) < 6)) step();
    Rules.press(game); Rules.release(game, .05);
    for (let i = 0; i < 20; i++) step();
  }
  if (phase !== 'away') game.camera.until = game.time;
  while (game.camera.phase !== phase) step();
  if (phase === 'warning') game.camera.until = game.time + .3;
  while (phase === 'away' && !game.dishes.some(d => Math.abs(d.x) < 20)) step();
};
'''


def check(size):
    width, height = size
    lines = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        page = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True, device_scale_factor=2).new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(HELPERS)
        page.goto(ADDRESS)
        touch = page.context.new_cdp_session(page)
        down = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': width / 2, 'y': height / 2}]})
        up = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        snapshot = lambda: page.evaluate('snapshot()')

        def scenario(name, phase, how, holding=False, back='hold'):
            problems = []

            def expect(condition, what):
                if not condition:
                    problems.append(what)

            page.evaluate('phase => prepare(phase)', phase)
            if holding:
                down()
                expect(page.evaluate('!!game.press'), 'the hold did not begin')
            before = page.evaluate('how => { leave(how); return snapshot(); }', how)
            expect(page.evaluate('paused && !game.press && !touch'), 'not paused, or the hold is not dropped')
            page.wait_for_timeout(700)
            if holding:
                up()  # the finger of before: it neither counts nor goes on
            page.evaluate("pageIs('visible')")
            page.wait_for_timeout(300)
            expect(page.evaluate('paused'), 'goes on without a tap')
            expect(snapshot() == before, 'something changed while paused')
            if SHOTS:
                page.screenshot(path=str(SHOTS / f'paused-{name.replace(" ", "-")}-{width}.png'))
            taken = page.evaluate('() => { const n = [game.pile.length, game.lost]; window.drops = 0; const real = Rules.release; '
                                  'Rules.release = (g, ...rest) => { const f = g.falling.length; real(g, ...rest); drops += g.falling.length - f; }; '
                                  'window.restore = () => { Rules.release = real; }; return n; }')
            if back == 'key':
                page.keyboard.press('Enter')
            else:
                down()
            if back == 'tap':
                page.wait_for_timeout(40); up()
            expect(not page.evaluate('paused'), 'the tap does not go on')
            expect(page.evaluate('!!game.press') == (back == 'hold'), 'the thumb that goes on is not the hold')
            page.wait_for_timeout(400)
            expect(page.evaluate('game.time') == page.evaluate('t => JSON.parse(t).time', before), 'no moment to get ready')
            if SHOTS:
                page.screenshot(path=str(SHOTS / f'resuming-{name.replace(" ", "-")}-{width}.png'))
            if back == 'tap':  # got ready in time: a new thumb inside the second
                down()
            page.wait_for_timeout(1700)
            expect(page.evaluate('game.time') > page.evaluate('t => JSON.parse(t).time', before) + .5, 'the round does not go on')
            if back != 'key':
                expect(page.evaluate('game.caught') == 0, 'caught with the thumb down')
                up()
            page.wait_for_timeout(300)
            expect(page.evaluate('[drops, game.pile.length, game.lost]') == [0, *taken], 'going on took a dish')
            page.evaluate('restore()')
            if phase == 'away':  # and the next tap is an ordinary one
                page.wait_for_function('game.dishes.some(d => Math.abs(d.x) < 60)')
                down(); page.wait_for_timeout(40); up()
                expect(page.evaluate('game.falling.length + game.pile.length + game.lost') > sum(taken), 'an ordinary tap takes nothing afterwards')
            lines.append((f'{width}x{height} {name}', problems + errors[:]))
            errors.clear()

        scenario('play', 'away', 'hidden', back='tap')
        scenario('keyboard', 'away', 'blur', back='key')
        scenario('warning', 'warning', 'hidden')
        scenario('warning tapped', 'warning', 'pagehide', back='tap')
        scenario('beam', 'beam', 'blur')
        scenario('hold', 'beam', 'hidden', holding=True)

        problems = []
        # Paused: painted once, and again after a resize.
        page.evaluate("() => { prepare('away'); leave('hidden'); pageIs('visible'); window.painted = 0; const real = drawWall; drawWall = () => { painted++; real(); }; }")
        page.wait_for_timeout(500)
        if page.evaluate('painted') != 1:
            problems.append(f"painted {page.evaluate('painted')} times while paused")
        page.set_viewport_size({'width': height, 'height': width})
        page.wait_for_timeout(400)
        if page.evaluate("painted < 2 || !paused || !ctx.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3]"):
            problems.append('not drawn again after a resize')
        page.set_viewport_size({'width': width, 'height': height})
        # Leaving again before the round goes on pauses again.
        page.wait_for_timeout(200); down(); up()
        if not page.evaluate("() => { const ready = !paused && resumeIn > 0; leave('hidden'); pageIs('visible'); return ready && paused && resumeIn === 0; }"):
            problems.append('leaving while getting ready does not pause')
        # A finished round goes on to its result, which does not pause, nor does the start screen.
        page.evaluate("() => { startRound(); game.time = TUNING.partySeconds - .01; }")
        page.wait_for_function('game.over')
        page.evaluate("() => { leave('hidden'); leave('blur'); pageIs('visible'); }")
        if page.evaluate('paused'):
            problems.append('a finished round pauses')
        page.wait_for_function("mode === 'end'", timeout=3000)
        page.evaluate("() => { leave('hidden'); leave('blur'); pageIs('visible'); }")
        if page.evaluate('paused'):
            problems.append('the result pauses')
        page.wait_for_function('resultReady', timeout=3000)
        page.reload()
        page.evaluate("() => { leave('hidden'); leave('blur'); pageIs('visible'); }")
        if page.evaluate("paused || mode !== 'start'"):
            problems.append('the start screen pauses')
        lines.append((f'{width}x{height} drawing and other screens', problems + errors))
        browser.close()
    return lines


if __name__ == '__main__':
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(max_workers=3) as pool:
        lines = [line for result in pool.map(check, [(320, 568), (360, 740), (390, 844)]) for line in result]
    for label, problems in lines:
        print(label, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, problems in lines))
