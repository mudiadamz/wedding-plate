"""Looks at the cover with the result picture, which comes up in a browser that cannot share files.

  python tests/picture_check.py [address] [--shots folder] [--base folder]      (under a minute, all sizes side by side)

Needs Playwright for Python and Chrome. Without an address the game comes from this folder, through a local server.
The share menu and WhatsApp are stand-ins and the counter only writes down: nothing leaves this computer. At each size: the
cover as it is laid out, a double tap, sending, closing and the next round. Another browser goes through share menus that
refuse, fail, are closed or work. --base: a copy of the game from before the cover, which must share exactly the same.
"""
import argparse
import functools
import http.server
import pathlib
import sys
import threading
from concurrent.futures import ProcessPoolExecutor

from playwright.sync_api import sync_playwright

from browser_check import QuietHandler, serve
from return_check import END, Visit

SIZES = [(360, 740), (360, 560), (320, 568)]
COVER = {**END, 'cover': True}

# What the page opens, whether the cover was closed by then, and the picture addresses still in use.
WATCH = '''() => {
  window.opened = []; window.urls = new Set();
  window.open = url => { opened.push({ url, covered: !document.getElementById('picture').hidden }); return window; };
  const make = URL.createObjectURL, giveBack = URL.revokeObjectURL;
  URL.createObjectURL = file => { const url = make.call(URL, file); urls.add(url); return url; };
  URL.revokeObjectURL = url => { urls.delete(url); giveBack.call(URL, url); };
}'''
HASH = "const hash = async blob => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].join('-');"
# A share menu that writes down what it gets, byte for byte. takesFiles: canShare; error: the name of what it throws.
SHARE = '''({ takesFiles, error }) => {
  window.shares = [];
  navigator.canShare = data => takesFiles || !data.files;
  navigator.share = async data => { shares.push(data); if (error) throw new DOMException('no', error); };
}'''
TAKE_SHARES = '''async () => { %s return Promise.all(shares.splice(0).map(async ({ files = [], ...rest }) => ({ ...rest,
  files: await Promise.all(files.map(async file => [file.name, file.type, file.size, await hash(file)])) }))); }''' % HASH
OWN_PICTURE = 'async () => { %s return hash(await ShareCard.makePicture(pictureOptions(game))); }' % HASH
SHOWN_PICTURE = "async () => { %s return hash(await (await fetch(document.getElementById('picture-image').src)).blob()); }" % HASH
MESSAGE = 'messageFor(game, GAME_LINK)'

LAYOUT = '''async () => {
  const get = id => document.getElementById(id), image = get('picture-image'), cover = get('picture');
  await image.decode(); await document.fonts.ready;
  const box = e => { const { left, top, right, bottom, width, height } = e.getBoundingClientRect(); return { left, top, right, bottom, width, height }; };
  const picture = box(image), covered = [];
  for (let i = 1; i < 20; i++) for (let j = 1; j < 20; j++) {
    const top = document.elementFromPoint(picture.left + picture.width * i / 20, picture.top + picture.height * j / 20);
    if (top !== image) covered.push([i, j, top?.id]);
  }
  return { boxes: { line: box(get('picture-line')), picture, send: box(get('picture-send')), close: box(get('picture-close')) }, covered,
    natural: [image.naturalWidth, image.naturalHeight], loaded: image.complete, room: box(image.parentElement), screen: [innerWidth, innerHeight],
    scrolls: [cover, document.documentElement, document.body].some(e => e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth),
    words: ['picture-line', 'picture-send', 'picture-close'].map(id => get(id).textContent), wanted: [WORDS.cover.lineCopied, WORDS.cover.send, WORDS.cover.close],
    radius: parseFloat(getComputedStyle(image).borderTopLeftRadius), select: getComputedStyle(image).userSelect };
}'''
# Is the menu of a long press or a right click left alone?
MENU = '''id => document.getElementById(id).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))'''


def serve_folder(folder):
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_port}/'


def finish_round(page, dishes):
    """A round that ends at once, with this many dishes: the same round gives the same picture."""
    page.tap('#again' if page.evaluate("mode === 'end'") else '#play')
    page.evaluate('''n => {
      const kinds = Object.keys(TUNING.dishes);
      game = Object.assign(Rules.createGame(1), { score: n * 37, height: n * 21, time: TUNING.partySeconds - .001,
        pile: Array.from({ length: n }, (_, i) => ({ kind: kinds[i % kinds.length], x: i % 3 * 4, bottom: i * 21, tilt: 0 })) });
    }''', dishes)
    page.wait_for_function("mode === 'end' && resultReady")


def middle(page, selector):
    box = page.locator(selector).bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def check_size(width, height, address, shots):
    with sync_playwright() as p:
        visit = Visit(p, address, width, height)
        page, expect = visit.page, visit.expect
        page.evaluate(WATCH)
        page.evaluate('() => { copyText = async () => true; }')
        opened = lambda: page.evaluate('opened.splice(0)')

        def open_cover(what):
            page.wait_for_function('resultReady && !!sendPicture')
            page.tap('#send')
            page.wait_for_function("!document.getElementById('picture').hidden", timeout=3000)
            visit.expect_screen(COVER, what)

        def expect_closed(what, focus='send'):
            visit.expect_screen(END, what)
            state = page.evaluate("[document.getElementById('result').inert, urls.size, document.getElementById('picture-image').hasAttribute('src'), document.activeElement.id]")
            expect(state == [False, 0, False, focus], f'{what}: inert, addresses left, a picture left, focus: {state}')

        # The cover as it stands.
        finish_round(page, 14)
        visit.counted.clear()
        open_cover('Tantang teman')
        seen = page.evaluate(LAYOUT)
        if shots:
            page.screenshot(path=str(shots / f'cover-{width}x{height}.png'))
        boxes, picture, room = seen['boxes'], seen['boxes']['picture'], seen['room']
        expect(seen['words'] == seen['wanted'], f"the words: {seen['words']}")
        expect(seen['loaded'] and seen['natural'] == [1080, 1350], f"the picture: {seen['natural']}")
        expect(abs(picture['width'] / picture['height'] - .8) < .005, f'the picture is cropped or stretched: {picture}')
        expect(abs(picture['width'] - room['width']) < 1 or abs(picture['height'] - room['height']) < 1, f'the picture could be larger: {picture} in {room}')
        expect(seen['covered'] == [], f"something lies over the picture: {seen['covered']}")
        expect(seen['radius'] > 0, 'the corners are not rounded')
        expect(not seen['scrolls'], 'the cover scrolls')
        for name, box in boxes.items():
            expect(box['left'] >= 0 and box['top'] >= 0 and box['right'] <= width and box['bottom'] <= height, f'{name} is not all on the screen: {box}')
        order = list(boxes.items())
        for (name, box), (below, other) in zip(order, order[1:]):
            expect(box['bottom'] <= other['top'], f'{name} touches {below}: {box} {other}')
        expect(boxes['send']['height'] >= 60 and boxes['close']['height'] >= 44, 'a button is too low')
        expect(page.evaluate(SHOWN_PICTURE) == page.evaluate(OWN_PICTURE), 'the cover shows another picture')
        first = page.evaluate(SHOWN_PICTURE)

        # The picture's own menu works, all others stay blocked. The result beneath cannot be reached.
        expect(seen['select'] != 'none' and page.evaluate(MENU, 'picture-image'), 'the menu of the picture is blocked')
        expect(not page.evaluate(MENU, 'picture-line') and not page.evaluate(MENU, 'heading'), 'a menu opens beside the picture')
        expect(page.evaluate("document.activeElement.id") == 'picture-send', 'the big button has no focus')
        reached = []
        for _ in range(6):
            page.keyboard.press('Tab')
            reached.append(page.evaluate("!!document.activeElement.closest('#result')"))
        expect(page.evaluate("document.getElementById('result').inert") and not any(reached), 'the result beneath can be reached')

        # Tutup; tapped twice: nothing beneath is hit, the second tap only takes the focus away. Then Escape.
        page.wait_for_timeout(700)
        page.tap('#picture-close')
        expect_closed('Tutup')
        open_cover('after Tutup')
        page.wait_for_timeout(700)
        spot = middle(page, '#picture-close')
        page.touchscreen.tap(*spot)
        page.touchscreen.tap(*spot)
        page.wait_for_timeout(100)
        expect_closed('Tutup twice', focus='')
        open_cover('after Tutup twice')
        page.keyboard.press('Escape')
        expect_closed('Escape')
        expect(opened() == [] and visit.sent == [], f'closing sends: {visit.sent}')
        visit.expect_counted(['send'] * 3, 'closing')

        # A double tap where the thumb is, and a second tap right on each button: nothing goes. Later the big button sends the text.
        page.wait_for_function('resultReady')
        spot, buttons = middle(page, '#send'), [(box['left'] + box['width'] / 2, box['top'] + box['height'] / 2) for box in (boxes['send'], boxes['close'])]
        page.touchscreen.tap(*spot)
        page.touchscreen.tap(*spot)
        for button in buttons:
            page.touchscreen.tap(*button)
        late = page.evaluate('performance.now() - coverOpenedAt')
        expect(late < 600, f'this computer was too slow to try the double tap: {late:.0f} ms')
        visit.expect_screen(COVER, 'a double tap')
        expect(opened() == [], 'a double tap sends')
        page.wait_for_timeout(max(0, 650 - late))
        page.tap('#picture-send')
        address_sent = page.evaluate(f"'https://wa.me/?text=' + encodeURIComponent({MESSAGE})")
        sent = opened()
        expect(sent == [{'url': address_sent, 'covered': False}], f'Kirim teksnya: {sent}')
        expect_closed('Kirim teksnya')
        visit.expect_counted(['send'], 'sending')

        # The next round shows its own picture; then really leaving for WhatsApp in this window, and Back.
        finish_round(page, 23)
        open_cover('the next round')
        second = page.evaluate(SHOWN_PICTURE)
        expect(second == page.evaluate(OWN_PICTURE) and second != first, 'the next round shows an old picture')
        page.keyboard.press('Escape')
        page.wait_for_function('resultReady')
        page.evaluate('() => { window.open = () => null; }')
        visit.send(page.evaluate(MESSAGE), 'leaving')
        visit.back()
        visit.expect_screen(END, 'back from WhatsApp')
        visit.browser.close()
    size = f"picture {picture['width']:.0f}x{picture['height']:.0f}"
    return f'{width}x{height}', size, visit.problems


def shared_by(p, address):
    """What a phone that shares files gets for one certain round, on Android and on an iPhone, and whether a cover came."""
    visit = Visit(p, address, 360, 740)
    page, shares = visit.page, []
    finish_round(page, 14)
    page.evaluate(SHARE, {'takesFiles': True, 'error': None})
    page.evaluate('() => { window.copies = []; copyText = async text => { copies.push(text); return true; }; }')
    for agent in (None, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'):
        if agent:
            page.evaluate("agent => Object.defineProperty(navigator, 'userAgent', { configurable: true, value: agent })", agent)
        page.tap('#send')
        page.wait_for_timeout(300)
        covered = page.evaluate("document.getElementById('picture')?.hidden === false")
        shares.append({'shares': page.evaluate(TAKE_SHARES), 'copies': page.evaluate('copies.splice(0)'), 'told': page.text_content('#copied'), 'covered': covered})
    message, picture = page.evaluate(MESSAGE), page.evaluate(OWN_PICTURE)
    visit.expect(visit.sent == [], f'sharing files opens: {visit.sent}')
    visit.browser.close()
    return shares, message, picture, visit.problems


def check_menus(address, base):
    with sync_playwright() as p:
        visit = Visit(p, address, 360, 740)
        page, expect = visit.page, visit.expect
        page.evaluate(WATCH)
        finish_round(page, 14)
        text_alone = [{'text': page.evaluate(MESSAGE), 'files': []}]

        def tap_send(takes_files, error=None):
            page.wait_for_function('resultReady')
            page.evaluate(SHARE, {'takesFiles': takes_files, 'error': error})
            page.tap('#send')
            page.wait_for_timeout(700)
            return page.evaluate(TAKE_SHARES)

        # Files refused, text taken: the big button gives the menu the text alone.
        expect(tap_send(False) == [], 'refused files: something is shared before the big button')
        visit.expect_screen(COVER, 'refused files')
        page.tap('#picture-send')
        page.wait_for_timeout(200)
        shares = page.evaluate(TAKE_SHARES)
        expect(shares == text_alone, f'refused files, the big button shares: {shares}')
        visit.expect_screen(END, 'refused files, sent')

        # The menu fails: the cover. The player closes it: silence.
        expect(len(tap_send(True, 'NotAllowedError')) == 1, 'a menu that fails was not asked')
        visit.expect_screen(COVER, 'a menu that fails')
        page.tap('#picture-close')
        expect(len(tap_send(True, 'AbortError')) == 1, 'a menu that is closed was not asked')
        visit.expect_screen(END, 'a menu that is closed')
        expect(page.text_content('#copied') == '', 'a menu that is closed is not silent')

        # A menu that fails only when the next round is on: no cover over it, nothing sent.
        page.evaluate(SHARE, {'takesFiles': True, 'error': None})
        page.evaluate("() => { navigator.share = () => new Promise((_, fail) => { window.failLate = () => fail(new DOMException('no', 'DataError')); }); }")
        page.tap('#send')
        page.tap('#again')
        page.evaluate('failLate()')
        page.wait_for_timeout(200)
        visit.expect_screen({'mode': 'play', 'start': False, 'result': False, 'cover': False}, 'a menu that fails in the next round')
        expect(page.evaluate('opened.length') == 0, 'a menu opened WhatsApp')

        # A picture that fails, after a round that had one: the text goes at once, by the menu or to WhatsApp.
        page.reload()
        page.evaluate(WATCH)
        finish_round(page, 14)
        page.evaluate("() => { ShareCard.makePicture = async () => { throw new Error('no picture'); }; }")
        finish_round(page, 23)
        shares = tap_send(False)
        expect(shares == [{'text': page.evaluate(MESSAGE), 'files': []}], f'a failed picture shares: {shares}')
        visit.expect_screen(END, 'a failed picture, with a menu')
        page.evaluate('() => { navigator.share = navigator.canShare = undefined; }')
        page.tap('#send')
        page.wait_for_timeout(200)
        visit.expect_screen(END, 'a failed picture, without a menu')
        sent = page.evaluate('opened')
        expect(sent == [{'url': page.evaluate(f"'https://wa.me/?text=' + encodeURIComponent({MESSAGE})"), 'covered': False}], f'a failed picture opens: {sent}')
        visit.browser.close()
        problems = visit.problems

        # A phone that shares files.
        now, message, picture, more = shared_by(p, address)
        problems += more
        for shown, wanted in zip(now, ({'text': message}, {})):
            files = shown['shares'][0]['files'] if len(shown['shares']) == 1 else []
            if shown['covered'] or len(files) != 1 or shown['shares'] != [{**wanted, 'files': files}] or files[0][3] != picture:
                problems.append(f'a phone that shares files: {shown}')
        if base:
            before, _, _, more = shared_by(p, serve_folder(base))
            problems += more
            if now != before:
                problems.append(f'shared before: {before}, now: {now}')
    return 'share menus', 'compared with base' if base else 'not compared with base', problems


def run(job):
    size, address, shots, base = job
    return check_size(*size, address or serve(), shots) if size else check_menus(address or serve(), base)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='The cover with the picture, where files cannot be shared.')
    parser.add_argument('address', nargs='?', help='where the game is; without it, this folder')
    parser.add_argument('--shots', type=pathlib.Path, help='where to put screenshots of the cover')
    parser.add_argument('--base', type=pathlib.Path, help='the game from before the cover, to compare what is shared')
    options = parser.parse_args()
    if options.shots:
        options.shots.mkdir(parents=True, exist_ok=True)
    sys.stdout.reconfigure(encoding='utf-8')
    with ProcessPoolExecutor() as pool:
        results = list(pool.map(run, [(size, options.address, options.shots, options.base) for size in [*SIZES, None]]))
    for label, shown, problems in results:
        print(label, shown, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(any(problems for _, _, problems in results))
