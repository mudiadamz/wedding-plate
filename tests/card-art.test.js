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
  page.round = { score: 1337, golden: 0, time: 40, caught: 0, lost: 0, centred: 0, endReason, pile, ...values };
  return vm.runInContext(`({ card: PiringCard.options(round, '${LINK}'), message: messageFor(round, '${LINK}'), special: standsOut(round) })`, page);
}

test('the picture explains a title in the words of its message', () => {
  for (const [values, words] of [[{ lost: 12 }, '43 lauk, 12 lagi buat kucing'], [{ golden: 7 }, '43 lauk, porsi terakhirnya aja 7']]) {
    const { card, message, special } = tell('toppled', mixed(43), values);
    assert.equal(card.fact, words);
    assert.ok(message.startsWith(`43 lauk di satu piring${special}. Terus tumpah`), message);
  }
});

test('"Dikit Lagi" stays together in the picture, and the message has plain spaces', () => {
  const { card, message } = tell('toppled', mixed(36), { time: 72 });
  assert.equal(card.title, 'Dikit\u00a0Lagi Padahal');
  assert.ok(message.includes('"Dikit Lagi Padahal"'), message);
});

test("the maker's line is drawn under the address, and a card without a maker still draws", async () => {
  const drawn = [], noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy({ measureText: () => ({ width: 100 }), fillText: (text, x, y) => drawn.push({ text, y }), createLinearGradient: gradient, createRadialGradient: gradient },
    { get: (own, name) => own[name] ?? noop });
  const canvas = { getContext: () => ctx, toBlob: done => done(new Blob(['x'])) };
  const browser = vm.createContext({ File, document: { fonts: { load: async () => {} }, createElement: () => canvas } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'share-card.js'), 'utf8'), browser, { filename: 'share-card.js' });
  const draw = async card => {
    drawn.length = 0;
    browser.card = { ...card, drawArt: noop, drawSticker: noop }; // the drawings need a browser
    await vm.runInContext('ShareCard.makePicture(card)', browser);
    return [...drawn];
  };
  const { card } = tell('party', mixed(12)), full = await draw(card);
  assert.deepEqual(full.slice(-2).map(line => line.text), ['example.com', 'Dibuat oleh Adam Mudianto']);
  assert.ok(full.at(-1).y > full.at(-2).y);
  assert.deepEqual(await draw({ ...card, maker: undefined }), full.slice(0, -1), 'nothing else changes');
});

for (const endReason of ['toppled', 'caught', 'party']) {
  test(`the picture agrees with its message (${endReason})`, () => {
    for (const pile of [mixed(2), mixed(5), mixed(12), mixed(43), Array(7).fill({ kind: 'sate' }), [...mixed(5), ...Array(5).fill({ kind: 'escampur' })],
      mixed(18).filter(dish => dish.kind !== 'nasi')]) {
      const { card, message, special } = tell(endReason, pile), dishes = `${pile.length} lauk`;
      assert.equal(card.fact, dishes + (special || ' di satu piring'));
      assert.ok(message.includes(dishes) && message.includes(special), message);
      assert.equal(card.score, 'Skor 1.337. Bisa ngalahin?');
      assert.ok(message.includes('1.337 poin') && message.includes(`"${card.title}"`), message);
    }
  });

  test(`with fewer than 2 dishes the picture counts none (${endReason})`, () => {
    for (const n of [0, 1]) {
      const { card } = tell(endReason, mixed(n));
      assert.deepEqual([card.fact, card.score], ['Skor 1.337', 'Bisa ngalahin?']);
    }
  });

  test(`the picture has a color, the game's name and its address (${endReason})`, () => {
    const { card } = tell(endReason, mixed(12));
    assert.match(card.color, /^#[0-9a-f]{6}$/);
    assert.deepEqual([card.header, card.address], ['Piring Kondangan', 'example.com']);
  });
}
