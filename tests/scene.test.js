'use strict';
// Runs the page's own drawHud() without a browser: only the words it writes are kept.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function openScene() {
  const written = [];
  const page = vm.createContext({ written, document: { createElement: () => ({ getContext: () => ({}) }) }, ART: { LADDER_PICTURES: [], LANDMARK_BOX: [-16, -16, 32, 32] },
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
const ORDERS = ['TAHAN!', 'Ambil dulu!', 'Berani?', 'Lewat piring baru ketuk', 'Ketuk sebelum piring', 'Ambil yang emas! Poin x3', 'Ketuk: ambil', 'Senyum...'];
const orders = words => words.filter(word => ORDERS.includes(word));

test('during a round the player is told what to do', () => {
  const draw = openScene();
  assert.deepEqual(orders(draw(GOLDEN_WARNING)), ['Ambil dulu!', 'Ambil yang emas! Poin x3']);
  assert.deepEqual(orders(draw('game.dishes = []; note = null')), ['TAHAN!']);
  assert.deepEqual(orders(draw('game = Rules.createGame(1)')), ['Ketuk: ambil']);
});

test('the ladder of heights has no end: every line a word of its own, each higher than the one before', () => {
  const read = openScene().read, lines = read('Array.from({ length: 60 }, (_, i) => heightLine(i))'), named = read('WORDS.heights');
  assert.deepEqual(lines.slice(0, named.length).map(line => line.word), named);
  assert.equal(lines[named.length].word, 'Semesta ke-2');
  assert.equal(new Set(lines.map(line => line.word)).size, lines.length);
  lines.forEach(({ height, word, i }, n) => {
    assert.equal(i, n);
    assert.ok(word, `the line at ${height} has no word`);
    assert.ok(height > (n ? lines[n - 1].height : 0), `${height} is not higher than the line before`);
    assert.equal(read(`linesPassed(${height})`), n + 1, `at ${height}`);
    assert.equal(read(`linesPassed(${height - .5})`), n, `just under ${height}`);
  });
});

test('the ladder is earned: the gaps grow, a first round passes a few, a great one reaches Monas', () => {
  const read = openScene().read, at = word => read(`heightLine(WORDS.heights.indexOf(${JSON.stringify(word)})).height`);
  const gaps = read('Array.from({ length: 40 }, (_, i) => heightLine(i + 1).height - heightLine(i).height)');
  gaps.slice(1).forEach((gap, i) => assert.ok(gap > gaps[i], `gap ${i + 1} is not wider than the one before`));
  // the scripted players' piles (npm test): a first round reaches about 350, a careful one 700, a bold one 760, its best 850
  assert.ok(read('linesPassed(350)') >= 3 && read('linesPassed(350)') <= 4);
  assert.ok(at('Setinggi Monas') > 760 && at('Setinggi Monas') < 860);
  const drawings = fs.readFileSync(path.join(__dirname, '..', 'src', 'drawings.js'), 'utf8');
  const pictures = drawings.match(/const LADDER_PICTURES = \[([^\]]*)\]/)[1].split(',').filter(name => name.trim());
  assert.equal(read('WORDS.heights.length'), pictures.length + 1); // the last, the end of the universe, is a star
});

test('late in a round the last portion is a dare', () => {
  const draw = openScene();
  assert.deepEqual(orders(draw(GOLDEN_WARNING + '; game.time = 45; game.camera.until = 46; note = null')), ['Berani?']);
});

test('the tap hint stays until two dishes are on the plate', () => {
  const draw = openScene(), plate = n => `game = Rules.createGame(1); game.time = 20; game.pile = Array(${n}).fill({ kind: 'nasi' })`;
  assert.deepEqual(orders(draw(plate(1))), ['Ketuk: ambil']);
  assert.deepEqual(orders(draw(plate(2))), []);
});

test('a leaning plate says when to tap, each time, but not while the camera says to hold', () => {
  for (const [moment, words] of [[30, 'Lewat piring baru ketuk'], [-30, 'Ketuk sebelum piring']]) {
    const draw = openScene();
    const lean = `game = Rules.createGame(1); game.time = 20; game.pile = [{ kind: 'nasi' }, { kind: 'nasi' }]; game.strain = .7; game.moment = ${moment}`;
    assert.deepEqual(orders(draw(lean)), [words]);
    assert.deepEqual(orders(draw('game.strain = 0; clock += .9')), [words]); // a second longer
    assert.deepEqual(orders(draw('clock += .2')), []);
    assert.deepEqual(orders(draw('game.strain = .7')), [words]); // again
    assert.deepEqual(orders(draw(`Object.assign(game.camera, { phase: 'warning', from: 19, until: 21 })`)), ['TAHAN!']);
  }
});

for (const reason of ['toppled', 'caught', 'party']) {
  test(`a round that is over (${reason}) no longer tells the player what to do`, () => {
    const draw = openScene(), over = `; Object.assign(game, { over: true, endReason: '${reason}' })`;
    assert.deepEqual(orders(draw(GOLDEN_WARNING + over)), []);
    assert.deepEqual(orders(draw(`game.camera.phase = 'beam'`)), []);
    assert.deepEqual(orders(draw(`game = Rules.createGame(1)${over}`)), []); // over within the first seconds
    draw(`game = Rules.createGame(1); game.strain = .7; game.moment = 30`); // the lean hint has begun
    assert.deepEqual(orders(draw(over)), []);
  });
}
