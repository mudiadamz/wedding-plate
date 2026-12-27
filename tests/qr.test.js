'use strict';
// The QR code of the game is kept as it was made (src/qr.js): its shape is checked here; that it reads back as the address
// was checked on the result picture with OpenCV when it was made (NOTES.md).
const test = require('node:test');
const assert = require('node:assert');
const { QR } = require('../src/qr.js');

test('the QR code is a version 2 code with its three finder squares', () => {
  assert.strictEqual(QR.ROWS.length, 25);
  for (const row of QR.ROWS) assert.match(row, /^[01]{25}$/);
  const finder = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
  for (const [top, left] of [[0, 0], [0, 18], [18, 0]]) {
    finder.forEach((line, i) => assert.strictEqual(QR.ROWS[top + i].slice(left, left + 7), line));
  }
  const timing = QR.ROWS[6].slice(8, 17); // the timing row between the top finders: dark and light by turns
  assert.strictEqual(timing, '101010101');
  assert.strictEqual(QR.ADDRESS, 'https://piring.admuiux.com');
});

test('a chat from the rival after the round fits who won', () => {
  global.WORDS = require('../src/words.js').WORDS;
  const { Rival } = require('../src/rival.js');
  const { WORDS } = require('../src/words.js');
  const strip = list => list.map(line => line.split('{')[0]);
  const fits = (line, list) => strip(list).some(start => line.startsWith(start));
  for (let i = 0; i < 30; i++) {
    const random = Math.random;
    assert.ok(fits(Rival.chatLine({ score: 2000, endReason: 'party' }, 900, 'yoga77', random), WORDS.chat.lost));
    assert.ok(fits(Rival.chatLine({ score: 500, endReason: 'party' }, 500, 'yoga77', random), WORDS.chat.tie));
    const line = Rival.chatLine({ score: 300, endReason: 'toppled' }, 900, 'yoga77', random);
    assert.ok(fits(line, [...WORDS.chat.won, ...WORDS.chat.toppled]), line);
    assert.ok(!/\{/.test(line), line);
  }
  assert.match(Rival.defaultName('cowok', () => .5), /^[a-z]+\d{2}$/);
});
