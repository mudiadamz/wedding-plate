"""Plays whole rounds in Chrome with real touches, on the clock (about 80 seconds, both sizes side by side).

  python tests/browser_check.py [folder for screenshots]

Needs Playwright for Python and Chrome. Opens index.html from disk at 360x740 and from a local server at 320x568:
Main, a round, the result, sending, copying, Main lagi, and the best score after a reload.
"""
import functools
import http.server
import json
import pathlib
import sys
import threading
import time
from concurrent.futures import ProcessPoolExecutor
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None

# What a player who balances and goes for the last portion would see now.
# Without balance every dish goes to the same side, until it spills.
STATE = '''balance => {
  const fix = kind => (balance ? Math.max(-32, Math.min(32, -game.moment / TUNING.dishes[kind].weight)) : 8) + game.lean * Rules.lever(game.height);
  const next = game.dishes.map(d => ({ golden: !!d.golden, away: d.x - fix(d.kind) })).filter(d => d.away > -6);
  return { mode, phase: game.camera.phase, over: game.over, time: game.time, pile: game.pile.length, golden: game.golden, strain: game.strain,
    next: game.falling.length ? null : next[0] || null, speed: Rules.ramp(TUNING.dishSpeed, game.time) };
}'''


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def play_round(page, touch, shoot=lambda name: None, careless=False, balance=True):
    """careless: never holds, so the camera ends the round. Without balance: it spills."""
    down = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 200, 'y': 400}]})
    up = lambda: touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    holding, seen = False, set()
    moments = {'early': lambda s: s['pile'] == 3, 'golden': lambda s: s['next'] and s['next']['golden'] and s['phase'] == 'warning',
               'beam': lambda s: s['phase'] == 'beam' and s['pile'] > 8, 'tall': lambda s: s['pile'] > 25, 'leaning': lambda s: s['strain'] > .65}
    while True:
        s = page.evaluate(STATE, balance)
        if s['mode'] == 'end':
            if holding:
                up()
            return
        near = s['next'] and s['next']['away'] < s['speed'] * .05
        takes_golden = s['next'] and s['next']['golden'] and s['phase'] == 'warning'
        if s['over']:
            pass
        elif not careless and s['phase'] != 'away' and not takes_golden:
            if not holding:
                down(); holding = True
        elif holding:
            up(); holding = False
        elif near:
            down(); time.sleep(.04); up()
        for name, happens in moments.items():
            if name not in seen and happens(s):
                seen.add(name); shoot(name)
        time.sleep(.012)


def check(width, height, address, careless):
    label, problems, outside = f'{width}x{height}', [], []

    def expect(condition, what):
        if not condition:
            problems.append(what)

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True, device_scale_factor=2)
        # Nothing leaves this computer: a request to another host is written down and stopped.
        context.route(lambda url: urlparse(url).scheme in ('http', 'https') and urlparse(url).hostname != '127.0.0.1',
                      lambda route: (outside.append(route.request.url), route.abort()))
        page = context.new_page()
        page.on('pageerror', lambda error: problems.append(f'error: {error}'))
        page.on('console', lambda message: problems.append(f'console: {message.text}') if message.type in ('error', 'warning') else None)
        shoot = lambda name: SHOTS and page.screenshot(path=str(SHOTS / f'{name}-{width}.png'))
        # Every button and the maker's line in sight without scrolling.
        fits = '''() => [...document.querySelectorAll('.screen:not([hidden])')].every(e => e.scrollTop === 0 && e.scrollWidth <= e.clientWidth)
          && [...document.querySelectorAll('.screen:not([hidden]) button')].filter(b => b.getClientRects().length && !b.closest('#looks')) // the guests scroll in their grid, which is checked as one
          .concat([...document.querySelectorAll('.screen:not([hidden]) #looks')].map(grid => ({ offsetHeight: 44, getBoundingClientRect: () => grid.getBoundingClientRect() }))).every(b => b.offsetHeight >= 44 && b.getBoundingClientRect().bottom <= innerHeight)
          && [...document.querySelectorAll('.screen:not([hidden]) #maker')].every(e => e.getBoundingClientRect().bottom <= innerHeight)'''

        page.goto(address)
        page.wait_for_timeout(300)
        shoot('start')
        expect(page.evaluate(fits), 'the start screen does not fit')
        page.tap('#play')
        expect(page.evaluate('mode') == 'play', 'Main does not start a round')
        page.evaluate('''() => { window.frames60 = []; let last = 0;
          const count = now => { if (last && mode === 'play') window.frames60.push(now - last); last = now; requestAnimationFrame(count); }; requestAnimationFrame(count); }''')
        play_round(page, context.new_cdp_session(page), shoot, careless)
        page.wait_for_function('resultReady')
        page.wait_for_timeout(300)
        shoot('result')
        expect(page.evaluate(fits), 'the result does not fit')
        shown = page.evaluate('''() => ({ score: game.score, reason: game.endReason, seconds: Math.round(game.time), dishes: game.pile.length, golden: game.golden,
          title: document.getElementById('title').textContent, written: document.getElementById('score').textContent, best: !document.getElementById('best').hidden,
          slowest: Math.round(Math.max(...window.frames60)), fps: Math.round(1000 * window.frames60.length / window.frames60.reduce((a, b) => a + b)) })''')
        expect(shown['best'], 'the first score is not kept as the best')
        expect(shown['written'].replace('.', '') == str(shown['score']), 'the score is written wrong')
        expect(outside == [], f'requests to other hosts: {outside}')

        # The phone's share menu gets the message; without one, WhatsApp opens with it.
        page.evaluate('''() => { window.shared = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async data => { window.shared.push(data); } }); }''')
        page.tap('#send')
        message = page.evaluate('window.shared[0]?.text') or ''
        expect(message.split('\n')[-1] == 'https://gaming.men/piring' and message.startswith(f"{shown['dishes']} lauk"), f'shared: {message!r}')
        page.evaluate("Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })")
        page.evaluate('copyText = async () => true')
        page.tap('#send')
        page.wait_for_timeout(700)
        expect(page.text_content('#picture-line') == page.evaluate('WORDS.cover.lineCopied'), 'the cover does not say that the link is copied')
        expect(page.is_visible('#picture') and page.evaluate(fits), 'the cover with the picture is not there, or does not fit')
        page.tap('#picture-send')
        page.wait_for_timeout(700)
        sent = [url for url in outside if url.startswith('https://wa.me/')]
        expect(len(sent) == 1 and parse_qs(urlparse(sent[0]).query)['text'][0] == message, f'WhatsApp fallback: {outside}')
        page.bring_to_front()
        expect(page.text_content('#copied') == 'Link disalin.', f"copying says: {page.text_content('#copied')}")
        shoot('copied')
        page.evaluate("copyText = async () => false")
        page.wait_for_function('resultReady')
        page.tap('#send')
        page.wait_for_timeout(700)
        expect(page.text_content('#picture-line') == page.evaluate('WORDS.cover.line'), 'the cover says that the link is copied, and it is not')
        page.tap('#picture-close')
        page.wait_for_function('resultReady')
        expect(page.text_content('#copied') == 'Salin link ini: https://gaming.men/piring', 'no link to copy by hand')

        page.tap('#again')
        again = page.evaluate('[mode, game.score, game.strikesLeft]')
        expect(again == ['play', 0, 3], f'Main lagi: {again}')
        page.reload()
        expect(page.evaluate('readBest()') == shown['score'], 'the best score is gone after a reload')
        browser.close()
    return label, shown, problems


def serve():
    """Starts a local server for the game and gives its address, with ?3d: the 3D version, also without a graphics chip or on a busy computer."""
    http.server.ThreadingHTTPServer.request_queue_size = 64  # with 5, the default, Chrome is refused some of the scripts
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_port}/?3d'


def run(size):
    """One size, in its own process: from disk or from its own local server."""
    width, height, from_disk, careless = size
    return check(width, height, (ROOT / 'index.html').as_uri() + '?3d' if from_disk else serve(), careless)


if __name__ == '__main__':
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor() as pool:
        results = list(pool.map(run, [(360, 740, True, False), (320, 568, False, False), (412, 915, False, True)]))
    for label, shown, problems in results:
        print(label, json.dumps(shown, ensure_ascii=False), 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, _, problems in results))
