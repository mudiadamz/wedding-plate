'use strict';
// A screen never shows the same picture, control or piece of information twice (CLAUDE.md). Runs the page's own painters without a browser.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html'), main = read('src/main.js');
const count = (list, wanted) => list.filter(item => item === wanted).length;
const { LOOKS, CHOICES } = (() => { const page = vm.createContext({}); vm.runInContext(read('src/drawings.js'), page); return vm.runInContext('ART', page); })();

// faces: every face painted; stamps: every picture put on the canvas; written: every text.
function open() {
  const seen = { faces: [], stamps: [], written: [] };
  const pen = () => new Proxy({}, { get: (own, key) => own[key] ?? (key === 'canvas' ? { width: 100 } : () => ({ addColorStop() {} })), set: (own, key, value) => { own[key] = value; return true; } });
  const element = id => ({ id, firstElementChild: { id: `${id} canvas` } });
  const ART = new Proxy({ LOOKS, isFaceReady: () => true, LADDER_PICTURES: Array(40).fill(0), face: (c, mood, look) => seen.faces.push(look) },
    { get: (own, key) => own[key] ?? (/_BOX$/.test(String(key)) ? [0, 0, 1, 1] : key === 'dishes' ? new Proxy({}, { get: () => () => {} }) : () => {}) });
  const page = vm.createContext({ ...seen, element, ART, document: { createElement: () => ({ getContext: pen }) }, PLATE_Y: 600, FLATTEN: {},
    stamp: (name, box, paint) => { seen.stamps.push(name); paint(); }, text: message => seen.written.push(message), textWidth: () => 50, in3d: () => false,
    viewLeft: () => 0, viewTop: () => 0, viewBottom: () => 740, viewWide: () => 360, paintDishShape() {} });
  for (const name of ['rules', 'words', 'results', 'scene']) vm.runInContext(read(`src/${name}.js`), page, { filename: name });
  const run = code => vm.runInContext(code, page);
  run('ctx = document.createElement("canvas").getContext("2d"); paintOn = (picture, width, height, paint) => paint(width, height);');
  run(main.slice(main.indexOf('function paintPictures()'), main.indexOf('// The result comes while the thumb is still tapping.')));
  return { ...seen, run };
}

test('start: the face of the chosen guest is there once, whoever is chosen', () => {
  for (const look of CHOICES) {
    const { faces, run } = open();
    run(`mode = 'start'; look = '${look}'; paintPictures();`);
    assert.deepEqual(faces, [look]);
  }
});
test('start: no canvas that these tests do not know, and no text twice', () => {
  const start = html.slice(html.indexOf('<main id="start"'), html.indexOf('</main>'));
  assert.equal([...start.matchAll(/<canvas/g)].length, 4); // take, hold, the guest, the QR code on a computer
  const words = start.replace(/<[^>]+>/g, ' ').toLowerCase().match(/\p{L}+/gu);
  for (const word of ['kondangan', 'main', 'senyum']) assert.equal(count(words.join(' ').replace('lalu main', '').replace('tahan spasi senyum', '').split(/ +/), word), 1, word);
});
test('start: one hint is seen at a time, with one dot for each; one dice for the name', () => {
  const start = html.slice(html.indexOf('<main id="start"'), html.indexOf('</main>'));
  const dots = start.match(/<div id="hint-dots">(.*?)<\/div>/)[1];
  assert.equal([...start.matchAll(/<figure>/g)].length, 2); assert.equal([...dots.matchAll(/<button/g)].length, 2);
  assert.match(read('styles.css'), /#hints \{ overflow: hidden/); assert.match(read('styles.css'), /#hint-track figure \{ flex: 0 0 100%/);
  assert.equal([...start.matchAll(/class="icon dice"/g)].length, 1);
});
test('start: when a file is lost, the message has its place', () => {
  const inline = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.match(inline, /getElementById\('lost'\)/);
  assert.match(html, /<p id="lost" hidden><\/p>/);
});

test('round: the other guest has one face, one name and one dot', () => {
  const { faces, written, run } = open();
  run(`mode = 'play'; game = Rules.createGame(1); let dots = 0; { const dot = onlineDot; onlineDot = (...at) => { dots++; dot(...at); }; }
    rival = { name: 'Dimas Pratama', first: 'Dimas', look: 'cowok', remote: true, isLive: true, game: Rules.createGame(1) };
    drawHeightLines(); drawRival(); drawHud(); drawHudPictures();`);
  assert.equal(written.filter(words => /Dimas/.test(words)).length, 1);
  assert.equal(run('dots'), 1);
  assert.equal(faces.length, 2); // the player and the other guest
});
test('round: no picture of a height is there twice, also while a note tells of one', () => {
  for (const height of [0, 150, 300, 420]) for (const noted of [false, true]) {
    const { stamps, run } = open();
    run(`mode = 'play'; game = Rules.createGame(1); game.height = ${height}; climb = 200;`);
    if (noted) run('note = { message: "x", color: "#fff", until: clock + 1, landmark: linesPassed(game.height) - 1 };');
    run('drawHeightLines(); drawHud(); drawHudPictures();');
    const pictures = stamps.filter(name => /landmark/.test(name)).map(name => name.match(/\d+$|-1$/)[0]);
    assert.equal(new Set(pictures).size, pictures.length, `${height} ${noted}: ${stamps}`);
  }
});
test('result: few things, each once: words on the button to play again and the one to send, all others a picture with a label', () => {
  const result = html.slice(html.indexOf('<section id="result"'), html.indexOf('<section id="picture"'));
  assert.equal([...result.matchAll(/main lagi/gi)].length, 1);
  assert.doesNotMatch(html, /people-open/); // Main is the one way to a round
  assert.equal([...html.slice(html.indexOf('<main id="start"'), html.indexOf('</main>')).matchAll(/class="cup"/g)].length, 1);
  const pictures = [...result.matchAll(/<svg.*?<\/svg>/g)].map(found => found[0]); assert.equal(new Set(pictures).size, pictures.length);
  const buttons = [...result.matchAll(/<button id="([^"]+)"[^>]*?(?:aria-label="([^"]+)")?[^>]*>(.*?)<\/button>/g)];
  assert.deepEqual(buttons.map(([, id]) => id), ['medal', 'again', 'send', 'rank', 'sound-end', 'leave']);
  for (const [whole, id] of buttons) { assert.match(whole, /<svg/, id); if (!['again', 'send'].includes(id)) assert.match(whole, /aria-label="/, id); }
  assert.equal([...result.matchAll(/tantang/gi)].length, 1);
  const labels = [...result.matchAll(/aria-label="([^"]+)"/g)].map(found => found[1]); assert.equal(new Set(labels).size, labels.length);
  assert.doesNotMatch(result, /chat|challenge/); // the bot's chat said the score again and asked for the same rematch; sharing is one button
  assert.deepEqual([...result.matchAll(/<canvas/g)].length, 1);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(found => found[1]);
  assert.equal(new Set(ids).size, ids.length);
});
test('result: the button to send says what it does, and only the one to play again is gold', () => {
  const button = html.match(/<button id="send".*?<\/button>/)[0], css = read('styles.css');
  assert.equal(button.replace(/<[^>]+>/g, ''), vm.runInNewContext(`${read('src/words.js')}; WORDS.result.send`));
  assert.match(button, /class="second"/); assert.doesNotMatch(button, /aria-label/);
  assert.doesNotMatch(html, /id="copy"/); assert.doesNotMatch(main, /element\('copy'\)/);
  assert.doesNotMatch(css.match(/^#send \{.*$/m)[0], /gold|background/);
  assert.match(css, /max-width: 349\.98px\) \{ #send \.friend \{ position: absolute/); // not display: none: a screen reader says it all
});
test('nobody\'s own name is on the game, only the maker\'s address', () => {
  for (const file of ['index.html', 'src/card-art.js', 'src/share-card.js', 'src/words.js', 'src/share.js']) assert.doesNotMatch(read(file), /mudi|adam |threads\.com/i, file);
  assert.equal([...html.matchAll(/admuiux\.com/g)].filter(({ index }) => !html.slice(index - 7, index).includes('piring.')).length, 2); // the link and its words
});
test('sound starts in the tap that asks against whom, and a double tap does not take what comes up under the thumb', () => {
  const piece = main.slice(main.indexOf('const CHOICE_DEAF_SECONDS'), main.indexOf('function startRound('));
  const page = vm.createContext({ did: [], performance, finishName() {} }); page.Sound = { unlock: () => page.did.push('unlock') }; page.Duel = { choose: () => { page.did.push('choose'); return true; } };
  vm.runInContext(`${piece}; askOpponent();`, page); assert.deepEqual([...page.did], ['unlock', 'choose']);
  assert.match(main, /for \(const id of \['find', 'pick-friend'\]\) element\(id\)\.addEventListener\('click', \(\) => \{ choiceOpenedAt = performance\.now\(\); \}\)/);
});
test('out of a round and out of the result it is the same house, to the lobby', () => {
  const house = id => html.match(new RegExp(`id="${id}"[^>]*aria-label="Ke lobi"[^>]*>(<svg.*?</svg>)`))[1];
  assert.equal(house('exit'), house('leave'));
  for (const id of ['exit', 'leave']) assert.ok(main.includes(`element('${id}').addEventListener('click', leaveToStart)`));
});
test('challenge: one face, one name, one bell, one tick and one cross; what lies beneath does not show the same buttons', () => {
  const card = html.slice(html.indexOf('<div id="invite"'), html.indexOf('<section id="chat"')), css = read('styles.css');
  assert.equal([...card.matchAll(/<canvas/g)].length, 1); assert.deepEqual([...card.matchAll(/<button id="([^"]+)"/g)].map(found => found[1]), ['invite-quiet', 'invite-yes', 'invite-no']);
  assert.match(css, /:is\(#asks-start, #people-close, #board-close\) \{ visibility: hidden/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ #invite, #invite-box/);
});
test('a challenge waits while the player types, picks a photo, has a thumb down or has just tapped', () => {
  const piece = main.slice(main.indexOf('const canStay ='), main.indexOf("// The player's last scores"));
  const may = (change = {}) => { const page = vm.createContext({ mode: 'start', rival: null, thumbs: new Map(), lastTouchAt: 0, RESULT_READY: { quietSeconds: .7 }, performance: { now: () => 5000 }, resultReady: true, touch: null,
    document: { visibilityState: 'visible', activeElement: null }, Photo: { isPicking: false }, element: () => ({ hidden: true }), ...change }); return vm.runInContext(`${piece}; canAsk();`, page); };
  assert.equal(may(), true); assert.equal(may({ mode: 'end' }), true);
  for (const change of [{ document: { activeElement: { tagName: 'INPUT' } } }, { document: { visibilityState: 'hidden' } }, { Photo: { isPicking: true } }, { thumbs: new Map([[1, {}]]) }, { lastTouchAt: 4800 }, { mode: 'end', resultReady: false }, { Chat: { isOpen: () => true } }]) assert.equal(may(change), false, JSON.stringify(change));
});
test('Main and Main lagi ask against whom; only without a choice does the round start at once', () => {
  const piece = main.slice(main.indexOf('const CHOICE_DEAF_SECONDS'), main.indexOf('function startRound('));
  const tap = duel => { const page = vm.createContext({ started: 0, performance, finishName() {}, ...(duel ? { Duel: duel } : {}) }); vm.runInContext(`${piece}; function startRound() { started++; } askOpponent();`, page); return page.started; };
  assert.deepEqual([tap({ choose: () => true }), tap({ choose: () => false }), tap(null)], [0, 1, 1]);
  assert.doesNotMatch(main, /addEventListener\('click', startRound\)/);
  assert.equal([...main.matchAll(/askOpponent\(\); \}\);|'click', askOpponent\)/g)].length, 2);
});
test('while a round waits for 3D, "Sebentar..." takes the place of the words on the button, and stands nowhere else', () => {
  assert.doesNotMatch(html.slice(html.indexOf('<body>')), /Sebentar/);
  assert.equal([...main.matchAll(/WORDS\.starting/g)].length, 1); assert.match(main, /words = button\.lastChild/);
  for (const [id, label] of [['play', 'Main'], ['people-go', 'Main'], ['again', 'Main lagi']]) assert.match(html, new RegExp(`id="${id}"[^>]*>(<svg.*?</svg>)?(<span>)?${label}(</span>)?</button>`)); // the words come last
});
