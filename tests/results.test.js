'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TITLES, formatScore, describeRound, messageFor } = require('../src/results.js');
const { WORDS } = require('../src/words.js');
const { Rules } = require('../src/rules.js');

const KINDS = ['kerupuk', 'nasi', 'sate', 'bakso', 'rendang', 'ayam', 'telur', 'mie', 'pete', 'martabak', 'escampur'];
const mixed = n => Array.from({ length: n }, (_, i) => ({ kind: KINDS[i % KINDS.length] }));
const only = (kind, n) => Array.from({ length: n }, () => ({ kind }));
const round = values => ({ score: 500, endReason: 'party', golden: 0, time: 75, caught: 0, lost: 0, centred: 0, pile: mixed(12), ...values });
const titleOf = values => describeRound(round(values)).title;

test('the first title that fits is given', () => {
  assert.equal(titleOf({ pile: only('sate', 2) }), 'Numpang Senyum');
  assert.equal(titleOf({ score: 2700, pile: only('sate', 40) }), 'Legenda Kondangan');
  assert.equal(titleOf({ pile: mixed(18).filter(dish => dish.kind !== 'nasi') }), 'Diet, Katanya');
  assert.equal(titleOf({ pile: only('kerupuk', 12) }), 'Juragan Kerupuk'); // no nasi either, but nothing else was taken
  assert.equal(titleOf({ pile: [...mixed(5), ...only('escampur', 5)] }), 'Tim Es Campur');
  assert.equal(titleOf({ pile: [...mixed(5), ...only('pete', 5)] }), 'Duta Pete');
  assert.equal(titleOf({ pile: [...mixed(5), ...only('siomay', 5)] }), 'Tim Siomay');
  assert.equal(titleOf({ lost: 4, endReason: 'caught' }), 'Donatur Kucing');
  assert.equal(titleOf({ endReason: 'caught', pile: mixed(18) }), 'Viral di Grup Keluarga');
  assert.equal(titleOf({ endReason: 'caught', pile: mixed(12) }), 'Artis Video Nikahan');
  assert.equal(titleOf({ centred: 15, golden: 6, pile: mixed(42) }), 'Arsitek Prasmanan');
  assert.equal(titleOf({ golden: 6, pile: mixed(42) }), 'Pemburu Porsi Terakhir');
  assert.equal(titleOf({ endReason: 'toppled', time: 60, score: 1800, pile: mixed(36) }), 'Dikit Lagi Padahal');
  assert.equal(titleOf({ score: 1700, pile: mixed(42) }), 'Kesayangan Katering');
  assert.equal(titleOf({ score: 1699, pile: mixed(36) }), 'Muka Tanpa Dosa');
  assert.equal(titleOf({ score: 1000, caught: 1, pile: mixed(36) }), 'Pejuang Prasmanan');
  assert.equal(titleOf({ score: 141, time: 19.9, endReason: 'toppled', pile: mixed(6) }), 'Piringnya Kaget');
  assert.equal(titleOf({ score: 400, time: 30, endReason: 'toppled' }), 'Anak Kos Naik Level');
  assert.equal(titleOf({ score: 343, time: 30, endReason: 'toppled', pile: mixed(13) }), 'Tamu Pihak Siapa?');
});

test('"Diet, Katanya" asks for the rest of the menu of that round, whichever it is', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rest = Rules.menuOf(seed).filter(kind => kind !== 'nasi').map(kind => ({ kind }));
    assert.equal(titleOf({ pile: rest }), 'Diet, Katanya');
    assert.notEqual(titleOf({ pile: [...rest.slice(1), rest[1]] }), 'Diet, Katanya');
  }
});

test('a spill is counted as the dishes before it', () => {
  assert.deepEqual(describeRound(round({ endReason: 'toppled', golden: 2, caught: 1 })).counts,
    { plate: { n: 12, words: 'Tadinya 12 lauk' }, camera: { n: 1, words: 'Ketahuan kamera: 1x' } });
  assert.equal(describeRound(round()).counts.plate.words, '12 lauk di piring');
});

test('scores are written the Indonesian way', () => {
  assert.deepEqual([0, 999, 1337, 12345, 1234567].map(formatScore), ['0', '999', '1.337', '12.345', '1.234.567']);
});

const firstLine = values => messageFor(round(values), 'link').split('\n')[0];

test('the message starts with the plate and ends with the link alone', () => {
  assert.equal(messageFor(round({ score: 1337, caught: 1 }), 'https://example.com'),
    '12 lauk di satu piring, padahal dateng sendirian 😎\n1.337 poin, dapet gelar "Pejuang Prasmanan". Ada yang bisa lebih?\nhttps://example.com');
});

test('the message tells how the round ended', () => {
  assert.equal(firstLine({ endReason: 'toppled' }), '12 lauk di satu piring, terus tumpah semua 😭');
  assert.equal(firstLine({ endReason: 'caught' }), '12 lauk di satu piring, kerekam kamera nikahan 3x 😭');
  assert.equal(firstLine({ pile: mixed(42) }), '42 lauk di satu piring, padahal dateng sendirian 😎');
  assert.equal(firstLine({ pile: mixed(43) }), '43 lauk di satu piring, katanya cuma mau icip-icip 😌');
  assert.equal(firstLine({ pile: mixed(9) }), 'Pestanya udah bubar, piringnya cuma isi 9 lauk 😭');
});

test('the message names what stands out on the plate', () => {
  const ice = [...mixed(5), ...only('escampur', 5)], noRice = mixed(18).filter(dish => dish.kind !== 'nasi');
  assert.equal(firstLine({ pile: ice }), '10 lauk di satu piring, es campurnya aja 5 😎');
  assert.equal(firstLine({ pile: ice, endReason: 'toppled' }), '10 lauk di satu piring, es campurnya aja 5. Terus tumpah 😭');
  assert.equal(firstLine({ pile: [...mixed(5), ...only('ayam', 6)] }), '11 lauk di satu piring, ayam gorengnya aja 6 😎');
  assert.equal(firstLine({ pile: only('kerupuk', 7) }), '7 lauk di satu piring, kerupuk semua 😎');
  assert.equal(firstLine({ pile: noRice, endReason: 'caught' }), '16 lauk di satu piring, tapi nggak ada nasinya. Kerekam kamera juga 😭');
});

test('the message explains a title that the plate alone does not', () => {
  const noRice = [...mixed(18), ...only('escampur', 5)].filter(dish => dish.kind !== 'nasi');
  assert.equal(firstLine({ pile: noRice }), '21 lauk di satu piring, tapi nggak ada nasinya 😎'); // and not the es campur: the title is Diet, Katanya
  assert.equal(firstLine({ lost: 5, endReason: 'toppled' }), '12 lauk di satu piring, 5 lagi buat kucing. Terus tumpah 😭');
  assert.equal(firstLine({ golden: 7, pile: mixed(43) }), '43 lauk di satu piring, porsi terakhirnya aja 7 😎');
  assert.equal(firstLine({ golden: 7, score: 2700 }), '12 lauk di satu piring, padahal dateng sendirian 😎'); // another title: nothing to explain
});

test('an almost empty plate gets its own first line', () => {
  assert.equal(firstLine({ pile: only('nasi', 1), endReason: 'caught' }), 'Belum sempet ngisi piring, udah kerekam kamera 😭');
  assert.equal(firstLine({ pile: only('nasi', 1), endReason: 'toppled' }), 'Baru 1 lauk, piringnya udah tumpah 😭');
  assert.equal(firstLine({ pile: [] }), 'Semenit senyum terus ke kamera, piringnya lupa diisi 😭');
});

test('a round held to the end of the party is not told as a spill', () => {
  const game = Rules.createGame(7);
  Rules.press(game);
  while (!game.over) Rules.step(game, 1 / 60);
  assert.deepEqual([game.endReason, game.pile.length, game.caught], ['party', 0, 0]);
  assert.doesNotMatch(messageFor(game, 'link'), /tumpah/);
  assert.equal(describeRound(game).title, 'Numpang Senyum');
});

test('every word the player reads stands in the design', () => {
  const design = fs.readFileSync(path.join(__dirname, '..', 'GDD.md'), 'utf8');
  const flatten = value => typeof value === 'string' ? [value] : Object.values(value).flatMap(flatten);
  const words = [...flatten(WORDS), ...TITLES.flatMap(({ title, line }) => [title, line])];
  for (const line of words.flatMap(value => value.split('\n'))) if (line !== '{n} lauk') assert.ok(design.includes(line), line);
});

test('the words in the page are the words of the game', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace('Piring<br>Kondangan', 'Piring Kondangan');
  const { start, result } = WORDS;
  for (const words of [...Object.values(start), result.again]) assert.ok(page.includes(`>${words}<`), words);
  const { playing, collection, sound } = WORDS;
  for (const words of [result.best, result.send, result.copyLink, playing.exit, collection.fresh, collection.show, sound]) assert.ok(page.includes(`aria-label="${words}"`), words);
});
