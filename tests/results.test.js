'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TITLES, formatScore, describeRound, messageFor } = require('../src/results.js');
const { WORDS } = require('../src/words.js');

const round = values => ({ score: 500, endReason: 'party', golden: 0, time: 75, caught: 0, pile: Array(12).fill({}), ...values });
const titleOf = values => describeRound(round(values)).title;

test('the first title that fits is given', () => {
  assert.equal(titleOf({ score: 2400, endReason: 'caught', golden: 5 }), 'Legenda Kondangan');
  assert.equal(titleOf({ score: 2399, endReason: 'caught', golden: 5 }), 'Artis Video Nikahan');
  assert.equal(titleOf({ score: 1800, golden: 3 }), 'Pemburu Porsi Terakhir');
  assert.equal(titleOf({ score: 1700, golden: 2 }), 'Kesayangan Katering');
  assert.equal(titleOf({ score: 1000 }), 'Pejuang Prasmanan');
  assert.equal(titleOf({ score: 999, time: 19.9, endReason: 'toppled' }), 'Piringnya Kaget');
  assert.equal(titleOf({ score: 400, time: 20 }), 'Anak Kos Naik Level');
  assert.equal(titleOf({ score: 399 }), 'Tamu Pihak Siapa?');
});

test('a spill is counted as the dishes before it', () => {
  assert.deepEqual(describeRound(round({ endReason: 'toppled', golden: 2, caught: 1 })).counts,
    ['Lauk sebelum tumpah 12', 'Porsi terakhir 2', 'Ketahuan kamera 1 kali']);
  assert.equal(describeRound(round()).counts[0], 'Lauk di piring 12');
});

test('scores are written the Indonesian way', () => {
  assert.deepEqual([0, 999, 1337, 12345, 1234567].map(formatScore), ['0', '999', '1.337', '12.345', '1.234.567']);
});

test('the message starts with the plate and ends with the link alone', () => {
  assert.equal(messageFor(round({ score: 1337 }), 'https://example.com'),
    '12 lauk di satu piring, dapet gelar Pejuang Prasmanan 😎\n1.337 poin. Ada yang bisa lebih?\nhttps://example.com');
});

test('an almost empty plate gets its own first line', () => {
  const firstLine = values => messageFor(round(values), 'link').split('\n')[0];
  assert.equal(firstLine({ pile: [{}], endReason: 'caught' }), 'Belum sempet ngisi piring, udah ketahuan kamera 😭');
  assert.equal(firstLine({ pile: [], endReason: 'toppled' }), 'Piring gue tumpah sebelum ada isinya 😭');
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
  for (const words of [...Object.values(start), result.best, result.send, result.again, result.copyLink]) assert.ok(page.includes(`>${words}<`), words);
});
