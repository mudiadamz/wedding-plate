'use strict';
// The words on the result picture against the message that is sent with it. The drawing itself needs a browser: share_check.py.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const page = vm.createContext({});
for (const name of ['rules', 'words', 'results', 'card-art']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', `${name}.js`), 'utf8'), page, { filename: `${name}.js` });
}
const LINK = 'https://example.com';
const KINDS = ['kerupuk', 'nasi', 'sate', 'bakso', 'rendang', 'ayam', 'telur', 'mie', 'pete', 'martabak', 'escampur'];
const mixed = n => Array.from({ length: n }, (_, i) => ({ kind: KINDS[i % KINDS.length] }));
function tell(endReason, pile, values) { // the picture's words and the message of one round
  page.round = { score: 1337, golden: 0, time: 40, caught: 0, lost: 0, centred: 0, endReason, pile, height: pile.length * 20, ...values };
  return vm.runInContext(`({ card: PiringCard.options(round, '${LINK}', 'cowok', null, 'Sari'), bare: PiringCard.options(round, '${LINK}'), title: describeRound(round).title, message: messageFor(round, '${LINK}') })`, page);
}

test('few things, each once: the name, one headline, the dare with the score, the address', async () => {
  const drawn = [], noop = () => {};
  const ctx = new Proxy({ measureText: text => ({ width: text.length * 55 }), fillText: (text, x, y) => drawn.push({ text, y }) }, { get: (own, name) => own[name] ?? noop });
  const canvas = { getContext: () => ctx, toBlob: done => done(new Blob(['x'])) };
  const browser = vm.createContext({ File, document: { fonts: { load: async () => {} }, createElement: () => canvas } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'share-card.js'), 'utf8'), browser, { filename: 'share-card.js' });
  for (const [n, words] of [[43, ['Sari', 'Setinggi Patung GWK', 'Bisa ngalahin', '1.337 poin?', 'example.com']], [1, ['Sari', 'Kamu pasti bisa', 'lebih tinggi!', 'example.com']]]) {
    const { card, title } = tell('party', mixed(n), n > 1 ? { height: 760 } : {});
    drawn.length = 0; browser.card = { ...card, drawArt: noop, drawFace: noop, drawCode: noop };
    await vm.runInContext('ShareCard.makePicture(card)', browser);
    if (n === 1) words.splice(1, 0, title);
    assert.deepEqual(drawn.map(line => line.text), words);
    assert.ok(drawn.every(({ y }) => y > 135 && y < 1215), 'a chat may cut off the rest');
    const { FOOD } = vm.runInContext('PiringCard', page); // nothing is written over the food
    assert.ok(drawn.every(({ y }) => y < FOOD.top * 1350 || y - 60 * .7 > FOOD.bottom * 1350 - 25), JSON.stringify(drawn));
  }
});

for (const endReason of ['toppled', 'caught', 'party']) {
  test(`the picture agrees with its message (${endReason})`, () => {
    for (const n of [2, 5, 12, 43]) {
      const { card, bare, message } = tell(endReason, mixed(n));
      assert.deepEqual([card.name, bare.name, card.dare, card.score, card.address], ['Sari', 'Piring Kondangan', 'Bisa ngalahin', '1.337 poin?', 'example.com']);
      assert.ok(message.includes('1.337 poin'), message);
    }
  });
  test(`one headline: how high it came, else the title (${endReason})`, () => {
    assert.equal(tell(endReason, mixed(12), { height: 150 }).card.headline, 'Setinggi pengantin');
    const low = tell(endReason, mixed(3), { height: 30 }); assert.equal(low.card.headline, low.title);
  });
}
