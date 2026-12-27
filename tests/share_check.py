"""Plays a round in Chrome with real touches, taps "Kirim ke grup" and looks at what the share menu would get.

  python tests/share_check.py [address] [--ending caught|spilled|party] [--save picture.jpg]

Needs Playwright for Python and Chrome. Without an address the game comes from this folder, through a local server.
The share menu, the clipboard and WhatsApp are stand-ins: nothing is sent. How the round is meant to end decides how it is
played; "caught" is the default, "party" takes 75 seconds and can still end in a spill. Then, on the same page: an
iPhone, a closed menu, a browser that shares no files or nothing at all (the cover, then "Kirim teksnya"), and a picture that never comes, fails or is slow:
when the buttons wake, and what goes.
"""
import argparse
import base64
import pathlib
import sys
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

from browser_check import play_round, serve

MAX_BYTES = 400_000
PLAYERS = {'caught': {'careless': True}, 'spilled': {'balance': False}, 'party': {}}
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'

STAND_INS = '''() => {
  const set = (target, name, value) => Object.defineProperty(target, name, { configurable: true, writable: true, value });
  window.shares = []; window.copies = []; window.sharesFiles = true; window.closesMenu = false; window.setOn = set;
  set(navigator, 'canShare', data => sharesFiles || !data.files);
  set(navigator, 'share', async data => { shares.push(data); if (closesMenu) throw new DOMException('closed', 'AbortError'); });
  if (navigator.clipboard) set(navigator.clipboard, 'writeText', async value => { copies.push(value); });
}'''

# What was shared since the last look. A file is opened, so that its size is the size of the picture in it.
TAKE_SHARES = '''async () => Promise.all(shares.splice(0).map(async data => ({ keys: Object.keys(data).sort(), text: data.text,
  files: await Promise.all((data.files || []).map(async file => {
    const picture = await createImageBitmap(file), bytes = new Uint8Array(await file.arrayBuffer());
    let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
    return { type: file.type, name: file.name, width: picture.width, height: picture.height, base64: btoa(binary) };
  })) })))'''


# The boxes of the painted pixels of REC and "BRUKK!" in the photo of a spill, drawn flat or over a 3D photo: [left, top, right,
# bottom]; and the side the guest's sticker goes to.
SPILL_BOXES = '''([way, withPhoto]) => {
  const W = ShareCard.PHOTO.width, H = ShareCard.PHOTO.height;
  const pile = Array.from({ length: 12 }, (_, i) => ({ kind: 'nasi', x: 0, bottom: i * 21, tilt: 0 })), boxes = {}, { words } = ART;
  const round = Object.assign(Rules.createGame(1), { over: true, endReason: 'toppled', lean: way * .6, pile, height: 252 });
  const blank = () => Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
  const measure = (name, c, paint) => {
    const alone = blank(); alone.setTransform(c.getTransform()); paint(alone);
    const { data } = alone.getImageData(0, 0, W, H), box = [W, H, 0, 0];
    for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 20) {
      const x = i % W, y = Math.floor(i / W);
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    }
    boxes[name] = box;
  };
  const photo = withPhoto ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : null;
  const options = PiringCard.options(round, GAME_LINK, 'cowok', photo);
  try {
    ART.words = (c, value, ...rest) => measure(value, c, alone => words(alone, value, ...rest));
    options.drawArt(blank(), { x: 0, y: 0, width: W, height: H });
  } finally { Object.assign(ART, { words }); }
  return { ...boxes, side: options.stickerSide, middle: W / 2 };
}'''


def check(address, ending, save):
    problems, outside = [], []

    def expect(condition, what):
        if not condition:
            problems.append(what)

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        context = browser.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
        # Only the game's own host is asked for anything. Others get a stand-in page: Chrome asks again for a refused one.
        context.route(lambda url: urlparse(url).scheme in ('http', 'https') and urlparse(url).hostname != urlparse(address).hostname,
                      lambda route: (outside.append(route.request.url), route.fulfill(status=200, content_type='text/html', body='stand-in')))
        page = context.new_page()
        page.on('pageerror', lambda error: problems.append(f'error: {error}'))
        page.add_init_script(f'({STAND_INS})()')

        def send(covered=False):
            """Kirim ke grup. covered: the picture must come up first, with nothing sent, and the text goes from there."""
            page.tap('#send')
            page.wait_for_timeout(300)
            expect(page.is_visible('#picture') == covered, f"the cover is {'not ' if covered else ''}there")
            if covered:
                early = page.evaluate(TAKE_SHARES)
                expect(early == [] and not [url for url in outside if url.startswith('https://wa.me/')], 'something went before "Kirim teksnya"')
                page.wait_for_timeout(400)
                page.tap('#picture-send')
                page.wait_for_timeout(300)
                expect(not page.is_visible('#picture'), 'the cover stays after "Kirim teksnya"')
            return page.evaluate(TAKE_SHARES)

        def expect_text_alone(shares, what):
            text = page.evaluate('messageFor(game, GAME_LINK)')
            expect([(s['keys'], s['text']) for s in shares] == [(['text'], text)], f'{what}: {[(s["keys"], s["text"]) for s in shares]}')

        def next_round(pause=400):
            """Main lagi, and straight to the end of the party. Gives the seconds from the result to its buttons waking."""
            page.tap('#again')
            page.evaluate('() => { game.time = TUNING.partySeconds - .01; }')
            page.wait_for_function("mode === 'end' && resultReady")
            page.wait_for_timeout(pause)
            return page.evaluate('wokeAfter')

        page.goto(address)
        page.wait_for_timeout(300)
        page.tap('#play')
        play_round(page, context.new_cdp_session(page), **PLAYERS[ending])
        page.wait_for_function('resultReady')
        page.wait_for_function('!!sendPicture', timeout=10000)
        shown = page.evaluate('''() => ({ reason: game.endReason, dishes: game.pile.length, seconds: Math.round(game.time), link: GAME_LINK,
          title: document.getElementById('title').textContent, score: document.getElementById('score').textContent })''')

        # Picture and message together.
        shares = send()
        expect(len(shares) == 1 and shares[0]['keys'] == ['files', 'text'] and len(shares[0]['files']) == 1, f'not one picture with its text: {[s["keys"] for s in shares]}')
        text = shares[0]['text'] or ''
        lines = text.split('\n')
        expect(len(lines) == 3 and lines[-1] == shown['link'], f'the text: {text!r}')
        expect(f"{shown['score']} poin" in text and f'"{shown["title"]}"' in text, f'not the score and title on the screen: {text!r}')
        expect(shown['dishes'] < 2 or f"{shown['dishes']} lauk" in lines[0], f'not the dishes of this round: {text!r}')
        expect(('umpah' in lines[0], 'erekam' in lines[0]) == (shown['reason'] == 'toppled', shown['reason'] == 'caught'), f"{shown['reason']} is told as: {lines[0]!r}")
        for picture in shares[0]['files']:
            data = base64.b64decode(picture.pop('base64'))
            shown['picture'] = {**picture, 'bytes': len(data)}
            expect((picture['type'], picture['width'], picture['height']) == ('image/jpeg', 1080, 1350) and data[:3] == b'\xff\xd8\xff', f'the picture: {picture}')
            expect(len(data) < MAX_BYTES, f'the picture is {len(data)} bytes')
            if save:
                save.parent.mkdir(parents=True, exist_ok=True)
                save.write_bytes(data)
        shown['text'] = text

        # Whichever way it spills, flat or in 3D: REC and "BRUKK!" stand under each other on the empty side without touching,
        # and the guest's sticker goes to that side too.
        for way in (-1, 1):
            for with_photo in (False, True):
                boxes = page.evaluate(SPILL_BOXES, [way, with_photo])
                rec, crash, middle = boxes['REC'], boxes['BRUKK!'], boxes['middle']
                expect(crash[1] - rec[3] >= 6, f'words touch in a spill: {boxes}')
                expect(all((box[0] + box[2]) / 2 * way < middle * way for box in (rec, crash)), f'not on the empty side of a spill: {boxes}')
                expect(boxes['side'] == ('left' if way > 0 else 'right'), f'the guest is where the dishes fly: {boxes}')

        # iPhone: the text is copied, the picture goes alone, the player is told. A closed menu says nothing.
        own_agent = page.evaluate('navigator.userAgent')
        page.evaluate("agent => setOn(navigator, 'userAgent', agent)", IPHONE)
        shares = send()
        expect([(s['keys'], len(s['files'])) for s in shares] == [(['files'], 1)], f'iPhone: {[s["keys"] for s in shares]}')
        expect(page.evaluate('copies.splice(0)') == [text], 'iPhone: the text is not copied')
        expect(page.text_content('#copied') == page.evaluate('WORDS.sending.copiedForPicture'), f"iPhone is told: {page.text_content('#copied')!r}")
        page.evaluate('() => { closesMenu = true; }')
        for agent in (IPHONE, own_agent):
            page.evaluate("agent => setOn(navigator, 'userAgent', agent)", agent)
            expect(len(send()) == 1 and page.text_content('#copied') == '', f"a closed menu is not silent: {page.text_content('#copied')!r}")
        page.evaluate('() => { closesMenu = false; }')

        # No files, then no share menu at all.
        page.evaluate('() => { sharesFiles = false; }')
        expect_text_alone(send(covered=True), 'no files')
        expect(outside == [], f'requests to other hosts: {outside}')
        page.evaluate("() => { window.realShare = navigator.share; setOn(navigator, 'share', undefined); }")
        send(covered=True)
        page.wait_for_timeout(500)
        expect([parse_qs(urlparse(url).query).get('text') for url in outside if url.startswith('https://wa.me/')] == [[text]], f'WhatsApp: {outside}')
        page.bring_to_front()
        page.evaluate("() => { setOn(navigator, 'share', realShare); sharesFiles = true; }")

        # A picture that never comes in time, then one that fails. The old round's picture must be gone, also when it comes after all.
        page.evaluate('''() => { window.realMake = ShareCard.makePicture;
          const real = setResultReady;
          setResultReady = ready => { real(ready); if (ready) window.wokeAfter = (performance.now() - resultShownAt) / 1000; };
          ShareCard.makePicture = options => new Promise(done => { window.finishLate = () => realMake(options).then(done); }); }''')
        woke = next_round()
        expect(2.5 <= woke < 2.9, f'without a picture the buttons wake after {woke:.2f} s')
        expect(page.evaluate('!!window.finishLate'), 'the late picture was never asked for')
        expect_text_alone(send(), 'picture not ready')
        page.evaluate("() => { ShareCard.makePicture = async () => { window.failed = true; throw new Error('no picture'); }; }")
        woke = next_round()
        expect(1 <= woke < 1.4, f'after a failed picture the buttons wake after {woke:.2f} s')
        page.evaluate('finishLate()')
        page.wait_for_timeout(100)
        expect(page.evaluate('!!window.failed'), 'the failing picture was never asked for')
        expect_text_alone(send(), 'picture failed')
        # A picture that comes about 0.5 s after the usual second, while the one of the round before fails late.
        page.evaluate("() => { ShareCard.makePicture = () => new Promise((done, fail) => { window.failLate = () => fail(new Error('late')); }); }")
        next_round()
        page.evaluate('''() => { ShareCard.makePicture = async options => {
          failLate(); await new Promise(done => setTimeout(done, 1100)); return realMake(options); }; }''')
        woke = next_round(pause=0)
        expect(1.4 < woke < 2.4, f'with a slow picture the buttons wake after {woke:.2f} s')
        shares = send()
        expect([(s['keys'], s['text']) for s in shares] == [(['files', 'text'], page.evaluate('messageFor(game, GAME_LINK)'))], 'the next round does not send its own')
        browser.close()
    return shown, problems


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='What "Kirim ke grup" shares after a played round.')
    parser.add_argument('address', nargs='?', help='where the game is; without it, this folder')
    parser.add_argument('--ending', choices=PLAYERS, default='caught', help='how the round is meant to end')
    parser.add_argument('--save', type=pathlib.Path, help='where to put the shared JPEG')
    options = parser.parse_args()
    shown, problems = check(options.address or serve(), options.ending, options.save)
    sys.stdout.reconfigure(encoding='utf-8')
    print(shown)
    print('PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    sys.exit(bool(problems))
