'use strict';
// Runs the page's own drawHud() without a browser: only the words it writes are kept.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function openScene() {
  const written = [];
  const page = vm.createContext({ written, document: { createElement: () => ({ getContext: () => ({}) }) }, ART: {},
    stamp() {}, text: message => written.push(message) });
  for (const name of ['rules', 'words', 'results', 'scene']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', `${name}.js`), 'utf8'), page, { filename: `${name}.js` });
  }
  vm.runInContext("mode = 'play';", page);
  const draw = code => { written.length = 0; vm.runInContext(`${code}; drawHud();`, page); return [...written]; };
  draw.read = expression => JSON.parse(vm.runInContext(`JSON.stringify(${expression})`, page));
  return draw;
}

// The first golden dish is on its way and the camera is coming: every hint that tells the player what to do is due.
const GOLDEN_WARNING = `game = Rules.createGame(1); game.time = 20;
  Object.assign(game.camera, { phase: 'warning', from: 19, until: 21 });
  game.dishes = [{ id: 1, kind: 'nasi', x: 60, golden: true }];
  note = { message: WORDS.golden.first, color: '#fff', until: clock + 1 }`;
const ORDERS = ['TAHAN!', 'Ambil dulu!', 'Ambil yang emas! Poin x3', 'Ketuk: ambil', 'Senyum...'];
const orders = words => words.filter(word => ORDERS.includes(word));

test('during a round the player is told what to do', () => {
  const draw = openScene();
  assert.deepEqual(orders(draw(GOLDEN_WARNING)), ['Ambil dulu!', 'Ambil yang emas! Poin x3']);
  assert.deepEqual(orders(draw('game.dishes = []; note = null')), ['TAHAN!']);
  assert.deepEqual(orders(draw('game = Rules.createGame(1)')), ['Ketuk: ambil']);
});

test('every height line has a word, and each is higher than the one before', () => {
  const read = openScene().read, lines = read('HEIGHT_LINES');
  assert.equal(lines.length, read('WORDS.heights.length'));
  lines.forEach(({ height, word }, i) => {
    assert.ok(word, `the line at ${height} has no word`);
    assert.ok(height > (i ? lines[i - 1].height : 0), `${height} is not higher than the line before`);
  });
});

for (const reason of ['toppled', 'caught', 'party']) {
  test(`a round that is over (${reason}) no longer tells the player what to do`, () => {
    const draw = openScene(), over = `; Object.assign(game, { over: true, endReason: '${reason}' })`;
    assert.deepEqual(orders(draw(GOLDEN_WARNING + over)), []);
    assert.deepEqual(orders(draw(`game.camera.phase = 'beam'`)), []);
    assert.deepEqual(orders(draw(`game = Rules.createGame(1)${over}`)), []); // over within the first seconds
  });
}
