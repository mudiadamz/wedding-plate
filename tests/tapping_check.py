"""Keeps tapping while the result comes, on every button, as a player's thumb does (about 40 seconds).

  python tests/tapping_check.py [index.html or address] [folder for screenshots]

Needs Playwright for Python and Chrome. Taps every 0.3, 0.45 and 0.6 s at 360x740 and 320x568. Nothing may happen under
the tapping, nor from a touch that began before the buttons were ready; one tap after a pause has to work.
"""
import pathlib
import sys
import time
from concurrent.futures import ProcessPoolExecutor

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TARGET = sys.argv[1] if len(sys.argv) > 1 else str(ROOT / 'index.html')
ADDRESS = TARGET if '://' in TARGET else pathlib.Path(TARGET).resolve().as_uri() + '?3d'  # the 3D version, however slow it is here
SHOTS = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
BUTTONS = ['send', 'again', 'copy']
TAPPING_SECONDS = 3.5  # after the result came
QUIET_SECONDS = .7     # a slower tap than this may open the buttons: such a run proves nothing

STUB = '''window.done = [];
navigator.share = async () => { window.done.push('send'); };
window.open = () => { window.done.push('send'); return {}; };
document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
  if (document.getElementById('copied').textContent) window.done.push('copy');
}).observe(document.getElementById('copied'), { childList: true, characterData: true, subtree: true }));'''
DONE = "() => mode === 'play' ? 'again' : window.done[0] || null"


def check(size_and_interval):
    (width, height), interval = size_and_interval
    lines = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        for button in BUTTONS:
            page = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True, device_scale_factor=2).new_page()
            page.add_init_script(STUB)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(ADDRESS)
            touch = page.context.new_cdp_session(page)
            # Where the button is going to be: the result once shown and hidden again, without playing for it.
            x, y = page.evaluate('''id => { const result = document.getElementById('result'); result.hidden = false;
              const box = document.getElementById(id).getBoundingClientRect(); result.hidden = true;
              return [box.x + box.width / 2, box.y + box.height / 2]; }''', button)
            down = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            up = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})

            def tap():
                down(); time.sleep(.04); up()

            def finish_round():
                page.evaluate("startRound(); game.time = TUNING.partySeconds - 1")

            finish_round()
            shown, happened, last, widest, dimmed = None, None, None, 0, False
            while not happened and (shown is None or time.time() - shown < TAPPING_SECONDS):
                now = time.time()
                if last:
                    widest = max(widest, now - last)
                last = now
                tap()
                if shown is None and page.evaluate("mode === 'end'"):
                    shown = time.time()
                if shown:
                    happened = page.evaluate(DONE)
                    if SHOTS and not dimmed and time.time() - shown > .6:
                        dimmed = True; page.screenshot(path=str(SHOTS / f'waiting-{width}.png'))
                time.sleep(max(0, now + interval - time.time()))
            problems = list(errors)
            if happened:
                problems.append(f'{happened} fired {time.time() - shown:.1f} s after the result, under the tapping')
            elif widest >= QUIET_SECONDS:
                problems.append(f'this computer was too slow: {widest:.2f} s between two taps')
            else:
                time.sleep(1)
                if SHOTS:
                    page.screenshot(path=str(SHOTS / f'ready-{width}.png'))
                tap(); page.wait_for_timeout(250)
                if page.evaluate(DONE) != button:
                    problems.append(f'a tap after a pause does not work: {page.evaluate(DONE)}')
                # A touch that begins too early and ends when the buttons are ready.
                page.evaluate("document.getElementById('copied').textContent = ''"); page.wait_for_timeout(50)
                finish_round()
                page.wait_for_function("mode === 'end'")
                page.evaluate('window.done = []')
                time.sleep(.3); down(); time.sleep(1.4); up(); page.wait_for_timeout(250)
                if page.evaluate(DONE):
                    problems.append('a touch that began too early fired')
            lines.append((f'{width}x{height} every {interval} s, {button}', problems))
            page.context.close()
        browser.close()
    return lines


if __name__ == '__main__':
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    runs = [(size, interval) for size in ((360, 740), (320, 568)) for interval in (.3, .45, .6)]
    with ProcessPoolExecutor(max_workers=3) as pool:
        lines = [line for result in pool.map(check, runs) for line in result]
    for label, problems in lines:
        print(label, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, problems in lines))
