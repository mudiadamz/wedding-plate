"""On a computer the space bar is the thumb: a short press takes a dish, a held one smiles under the camera, it goes on a paused
round, and the start screen says so. Then the song: made into sound without a speaker, it never goes quiet and never clips.

  python tests/keys_check.py [address]

Needs Playwright for Python and Chrome. Without an address the game comes from this folder, through a local server.
"""
import sys

from playwright.sync_api import sync_playwright

from browser_check import serve


def check(address):
    problems = []

    def expect(condition, what):
        if not condition:
            problems.append(what)

    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(address)
        page.wait_for_timeout(500)
        expect(page.is_visible('#keys'), 'the start screen does not tell about the space bar')
        page.click('#play')
        page.wait_for_timeout(300)

        # A short press with a dish over the plate takes it.
        page.evaluate("() => { game.camera.until = 1e9; game.dishes = [{ id: 99, kind: 'nasi', x: 0 }]; }")
        page.keyboard.down(' '); page.wait_for_timeout(60); page.keyboard.up(' ')
        page.wait_for_timeout(400)
        expect(page.evaluate('game.pile.length') == 1, f"a short press took {page.evaluate('game.pile.length')} dishes")

        # Held under the camera: the guest smiles and is not caught.
        page.evaluate("() => { game.camera.until = 0; }")
        page.wait_for_function("game.camera.phase === 'warning'")
        page.keyboard.down(' ')
        page.wait_for_function("game.camera.phase === 'away'", timeout=10000)
        expect(page.evaluate('game.caught') == 0, 'caught while the space bar was held')
        page.keyboard.up(' ')
        expect(page.evaluate('game.press') is None, 'still pressed after the space bar came up')

        # Paused: the space bar goes on, and the page does not scroll.
        page.evaluate('() => pauseRound()')
        page.keyboard.down(' '); page.keyboard.up(' ')
        expect(not page.evaluate('paused'), 'the space bar does not go on after a pause')
        expect(page.evaluate('scrollY') == 0, 'the page scrolled')

        # The song.
        song = page.evaluate('''async () => { const b = await Sound.render(30), d = b.getChannelData(0), second = b.sampleRate;
          let peak = 0, quiet = 0, worst = 0, bad = 0;
          for (let s = 0; s + second <= d.length; s += second / 2) {
            let sum = 0; for (let i = s; i < s + second / 2; i++) { const v = d[i]; if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v * v; }
            const rms = Math.sqrt(sum / (second / 2)); if (rms < .005) quiet++; worst = Math.max(worst, rms);
          }
          return { peak, quiet, bad }; }''')
        expect(song['bad'] == 0, f"the song has {song['bad']} broken samples")
        expect(song['quiet'] == 0, f"the song goes quiet {song['quiet']} times")
        expect(0 < song['peak'] < 1, f"the song peaks at {song['peak']:.2f}")
        expect(not errors, f'errors: {errors}')
        browser.close()
    print(song, 'PROBLEMS: ' + '; '.join(problems) if problems else 'ok')
    return not problems


if __name__ == '__main__':
    sys.exit(0 if check(sys.argv[1] if len(sys.argv) > 1 else serve()) else 1)
