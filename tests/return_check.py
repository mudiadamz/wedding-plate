"""Sends a result from a stand-in for an app's own browser (no share menu, no second window), presses Back and looks at the result.

  python tests/return_check.py [address] [--shots folder]      (about a minute, all sizes side by side)

Needs Playwright for Python and Chrome. Without an address the game comes from this folder, through a local server.
WhatsApp is a stand-in page and the counter only writes down what it would count: nothing leaves this computer.
At each size one round is played with real touches and ends in its own way. A fourth browser looks at what must stay as it was:
a page kept whole by the browser, a phone with a share menu, a refused storage, broken or old JSON, and a fresh visit.
"""
import argparse
import pathlib
import sys
from concurrent.futures import ProcessPoolExecutor
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

from browser_check import play_round, serve

SIZES = [(360, 740, 'caught'), (360, 560, 'toppled'), (320, 568, 'party')]
PLAYERS = {'caught': {'careless': True}, 'toppled': {'balance': False}, 'party': {}}
# With 12 dishes on the plate: the party is over (75 seconds are long to wait for), or so much weight on one side that it surely spills.
SOONER = {'party': 'game.time = TUNING.partySeconds - .01', 'toppled': 'game.moment += 1000'}
KEY = 'piring-kondangan.result'

# openWay: what window.open does. watch: when the result was first seen, a click that comes too early, and when the buttons woke.
STAND_INS = '''() => {
  for (const name of ['share', 'canShare']) Object.defineProperty(navigator, name, { configurable: true, writable: true, value: undefined });
  window.openWay = 'refused';
  window.open = url => { if (openWay === 'refused') return null; location.href = url; return window; };
  window.woke = null; let seen = false;
  const watch = () => {
    requestAnimationFrame(watch);
    if (typeof mode === 'undefined' || mode !== 'end') { seen = false; return; }
    if (!seen) { seen = true; woke = null; document.getElementById('again').click(); }
    if (resultReady && !woke) woke = { seconds: (performance.now() - resultShownAt) / 1000, picture: !!sendPicture };
  };
  requestAnimationFrame(watch);
}'''
LOADS_ANEW = "window.addEventListener('unload', () => {});"  # Chrome keeps no page whole that listens for this
COUNTER = "const counts = []; function count(name) { counts.push(name); console.info('count ' + name); } function countPlayer() { count('player'); }"

# All that the player sees of the result, and what the picture to send looks like.
RESULT = '''async () => {
  const blob = await ShareCard.makePicture(PiringCard.options(game, GAME_LINK));
  const hash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 8).join('-');
  const text = id => { const e = document.getElementById(id); return e.hidden ? null : e.textContent; };
  return { start: !document.getElementById('start').hidden, result: !document.getElementById('result').hidden,
    heading: text('heading'), title: text('title'), score: text('score'), best: text('best'), versus: text('versus'),
    counts: [...document.querySelectorAll('#counts li')].map(e => e.textContent), all: document.getElementById('result').innerText,
    ownPile: await hash(new TextEncoder().encode(document.getElementById('own-pile').toDataURL())),
    picture: await hash(await blob.arrayBuffer()), message: messageFor(game, GAME_LINK), keptBest: readBest() };
}'''
SCREEN = """() => ({ mode, start: !document.getElementById('start').hidden, result: !document.getElementById('result').hidden,
  cover: !document.getElementById('picture').hidden })"""
START = {'mode': 'start', 'start': True, 'result': False, 'cover': False}
END = {'mode': 'end', 'start': False, 'result': True, 'cover': False}


class Visit:
    """One browser at the game, with everything outside replaced."""

    def __init__(self, p, address, width, height, keeps_page=False):
        self.address, self.problems, self.sent, self.counted = address, [], [], []
        # Playwright turns off the keeping of whole pages; for one part it must be on.
        self.browser = p.chromium.launch(channel='chrome', ignore_default_args=['--disable-back-forward-cache'] if keeps_page else None)
        self.context = self.browser.new_context(viewport={'width': width, 'height': height}, has_touch=True, is_mobile=True, device_scale_factor=2)
        self.context.route(lambda url: urlparse(url).scheme in ('http', 'https') and urlparse(url).hostname != urlparse(address).hostname, self.stand_in)
        self.context.route('**/src/count.js', lambda route: route.fulfill(content_type='text/javascript', body=COUNTER))
        self.context.add_init_script(f'({STAND_INS})()')
        if not keeps_page:
            self.context.add_init_script(LOADS_ANEW)
        self.page = self.open()

    def open(self):
        page = self.context.new_page()
        page.on('pageerror', lambda error: self.problems.append(f'error: {error}'))
        page.on('console', lambda message: self.counted.append(message.text[6:]) if message.text.startswith('count ') else None)
        page.goto(self.address)
        page.wait_for_timeout(300)
        return page

    def stand_in(self, route):
        self.sent.append(route.request.url)
        route.fulfill(status=200, content_type='text/html', body='stand-in')

    def expect(self, condition, what):
        if not condition:
            self.problems.append(what)

    def expect_screen(self, wanted, what):
        shown = self.page.evaluate(SCREEN)
        self.expect(shown == wanted, f'{what}: {shown}')
        return shown == wanted

    def expect_counted(self, wanted, what):
        self.expect(self.counted == wanted, f'{what}, counted: {self.counted}')
        self.counted.clear()

    def quick_round(self):
        """A round that is over at once, from the start or the result screen."""
        self.page.tap('#again' if self.page.evaluate("mode === 'end'") else '#play')
        self.page.evaluate('() => { game.time = TUNING.partySeconds - .01; }')
        self.page.wait_for_function("mode === 'end' && resultReady")

    def send(self, message, what):
        """Tantang teman, the cover with the picture, Kirim teksnya: the page leaves for the stand-in, with this message."""
        self.sent.clear()
        self.page.wait_for_function('!!sendPicture')
        self.page.tap('#send')
        self.page.wait_for_timeout(700)
        self.expect_screen({**END, 'cover': True}, f'{what}, before Kirim teksnya')
        self.expect(self.sent == [], f'{what} sends before Kirim teksnya: {self.sent}')
        self.page.tap('#picture-send')
        self.page.wait_for_url('https://wa.me/**', timeout=5000)
        texts = [parse_qs(urlparse(url).query).get('text') for url in self.sent if url.startswith('https://wa.me/')]
        self.expect(texts == [[message]], f'{what} sends: {texts}')

    def back(self):
        self.page.go_back(wait_until='commit')  # a page that was kept whole does not load again
        self.page.wait_for_function("document.readyState === 'complete'")
        self.page.wait_for_timeout(300)


def check_return(width, height, ending, address, shots):
    with sync_playwright() as p:
        visit = Visit(p, address, width, height)
        page, expect = visit.page, visit.expect
        shoot = lambda name: shots and page.screenshot(path=str(shots / f'return-{width}x{height}-{name}.png'))
        page.tap('#play')
        if ending in SOONER:
            page.evaluate(f'() => {{ const wait = setInterval(() => {{ if (game.pile.length >= 12) {{ clearInterval(wait); {SOONER[ending]}; }} }}, 50); }}')
        play_round(page, visit.context.new_cdp_session(page), **PLAYERS[ending])
        page.wait_for_function('resultReady')
        before = page.evaluate(RESULT)
        expect(page.evaluate('game.endReason') == ending, f"the round ended otherwise: {page.evaluate('game.endReason')}")
        expect(before['best'] == 'Skor terbaikmu!', 'the first score is not the best')
        visit.expect_counted(['opened', 'player', 'finished'], 'a round')
        shoot('before')

        for way in ('refused', 'same window'):  # the second time from the result that came back
            page.evaluate('way => { openWay = way; }', way)
            visit.send(before['message'], f'window.open {way}')
            visit.expect_counted(['send'], 'sending')
            visit.back()
            if not visit.expect_screen(END, f'back, window.open {way}'):
                shoot('after')
                return f'{width}x{height} {ending}', before, visit.problems  # nothing more to compare
            page.wait_for_function('resultReady && woke')
            woke = page.evaluate('woke')
            expect(woke['seconds'] >= 1 and woke['picture'], f'the buttons that came back woke: {woke}')
            after = page.evaluate(RESULT)
            for name in before:
                expect(after[name] == before[name], f'{name} was {before[name]!r}, came back as {after[name]!r}')
            visit.expect_counted([], 'coming back')
        shoot('after')

        page.evaluate("() => { copyText = async value => { window.copied = value; return true; }; }")
        page.tap('#send')
        page.wait_for_timeout(700)
        page.tap('#picture-close')
        expect(page.evaluate('copied === GAME_LINK') and page.text_content('#copied') == 'Link disalin.', 'without a share menu the link is not copied')
        visit.expect_counted(['send'], 'copying')
        page.wait_for_function('resultReady')
        page.tap('#again')
        again = page.evaluate('[mode, game.score, game.strikesLeft, game.over, game.pile.length]')
        expect(again == ['play', 0, 3, False, 0], f'Main lagi: {again}')
        visit.expect_counted(['player'], 'Main lagi')

        # The next round is no best score, also when it comes back.
        page.evaluate('() => { game.time = TUNING.partySeconds - .01; }')
        page.wait_for_function("mode === 'end' && resultReady")
        second = page.evaluate(RESULT)
        visit.send(second['message'], 'the next round')
        visit.back()
        expect(second['best'] is None and page.evaluate(RESULT) == second, 'the next round came back otherwise')
        page.wait_for_function('resultReady')
        page.tap('#again')
        page.reload()
        page.wait_for_timeout(300)
        visit.expect_screen(START, 'a page loaded anew during a round')
        expect(page.evaluate('readBest()') == before['keptBest'], 'the best score has changed')
        visit.browser.close()
    return f'{width}x{height} {ending}', before, visit.problems


def check_others(address):
    problems = []
    with sync_playwright() as p:
        visit = Visit(p, address, 360, 740)
        page, expect = visit.page, visit.expect
        kept = f"sessionStorage.getItem('{KEY}')"

        # A share menu: nothing is kept. One that fails, then works after coming back: picture and text, as the first time.
        share = '''works => { window.shares = []; navigator.canShare = () => true;
          navigator.share = async data => { shares.push({ text: data.text, files: (data.files || []).length }); if (!works) throw new DOMException('no', 'DataError'); }; }'''
        visit.quick_round()
        page.evaluate(share, True)
        page.tap('#send')
        page.wait_for_timeout(300)
        message = page.evaluate('messageFor(game, GAME_LINK)')
        expect(page.evaluate('shares') == [{'text': message, 'files': 1}] and page.evaluate(kept) is None, 'a share menu: something is kept, or it got something else')
        page.evaluate(share, False)
        visit.send(message, 'a share menu that fails')
        visit.back()
        if not visit.expect_screen(END, 'back after a share menu that failed'):
            return 'others', {}, visit.problems  # nothing more to look at
        page.wait_for_function('resultReady')
        page.evaluate(share, True)
        page.tap('#send')
        page.wait_for_timeout(300)
        expect(page.evaluate('shares') == [{'text': message, 'files': 1}], f"shared after coming back: {page.evaluate('shares')}")

        # A fresh visit next to it, then old, broken and foreign JSON.
        fresh = visit.open()
        expect(fresh.evaluate(SCREEN) == START, 'a fresh visit does not start on the start screen')
        fresh.close()
        page.bring_to_front()
        whole = page.evaluate(kept)
        for name, value in {'old': f"JSON.stringify({{ ...JSON.parse({kept}), keptAt: Date.now() - 31 * 60000 }})", 'broken': f'{kept}.slice(0, -5)',
                            'foreign': "'{\"score\":\"many\",\"pile\":7}'"}.items():
            page.evaluate(f"whole => {{ sessionStorage.setItem('{KEY}', whole); sessionStorage.setItem('{KEY}', {value}); }}", whole)
            visit.counted.clear()
            page.reload()
            page.wait_for_timeout(300)
            visit.expect_screen(START, f'{name} JSON')
            visit.expect_counted(['opened'], f'{name} JSON')

        # A browser that refuses storage: sending works, coming back starts anew.
        page.add_init_script('''for (const name of ['sessionStorage', 'localStorage']) {
          Object.defineProperty(window, name, { get() { throw new DOMException('refused', 'SecurityError'); } }); }''')
        page.reload()
        visit.quick_round()
        visit.send(page.evaluate('messageFor(game, GAME_LINK)'), 'without storage')
        visit.back()
        visit.expect_screen(START, 'back without storage')
        problems += visit.problems
        visit.browser.close()

        # A page that the browser keeps whole goes on as it was.
        visit = Visit(p, address, 360, 740, keeps_page=True)
        page = visit.page
        visit.quick_round()
        page.evaluate('() => { window.sameLife = true; }')
        message = page.evaluate('messageFor(game, GAME_LINK)')
        visit.send(message, 'a page that is kept')
        visit.back()
        visit.expect(page.evaluate('window.sameLife === true'), 'Chrome did not keep the page, so this part shows nothing')
        visit.expect_screen(END, 'a page that was kept')
        page.wait_for_function('resultReady')
        visit.send(message, 'a page that was kept, again')
        visit.back()
        page.wait_for_function('resultReady')
        page.tap('#again')
        visit.expect(page.evaluate('mode') == 'play' and page.evaluate(kept) is None, 'Main lagi on a page that was kept')
        # Asked of the page: Chrome writes its old console lines again when it comes back.
        visit.expect(page.evaluate('counts') == ['opened', 'player', 'finished', 'send', 'send', 'player'], f"a page that was kept, counted: {page.evaluate('counts')}")
        problems += visit.problems
        visit.browser.close()
    return 'others', {}, problems


def run(job):
    size, address, shots = job
    return check_return(*size, address or serve(), shots) if size else check_others(address or serve())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Does the result come back after WhatsApp opened in the same window?')
    parser.add_argument('address', nargs='?', help='where the game is; without it, this folder')
    parser.add_argument('--shots', type=pathlib.Path, help='where to put screenshots of the result before and after')
    options = parser.parse_args()
    if options.shots:
        options.shots.mkdir(parents=True, exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8')
    with ProcessPoolExecutor() as pool:
        results = list(pool.map(run, [(size, options.address, options.shots) for size in [*SIZES, None]]))
    for label, shown, problems in results:
        print(label, {name: shown[name] for name in ('title', 'score', 'counts') if name in shown}, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, _, problems in results))
