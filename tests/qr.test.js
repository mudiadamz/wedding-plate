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
  assert.strictEqual(QR.ADDRESS, 'https://gaming.men/piring');
  const share = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/share.js'), 'utf8');
  assert.ok(share.includes(`GAME_LINK = '${QR.ADDRESS}'`), 'the message and the picture name the address of the code');
});

test('a name by chance is a first name and a number', () => {
  const { Rival } = require('../src/rival.js');
  assert.match(Rival.defaultName('cowok', () => .5), /^[a-z]+\d{2}$/);
});
