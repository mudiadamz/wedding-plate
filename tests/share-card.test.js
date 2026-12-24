'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ShareCard } = require('../src/share-card.js');

const file = { name: 'result.jpg' }, TEXT = '12 lauk di satu piring\nhttps://example.com';
const ANDROID = { userAgent: 'Mozilla/5.0 (Linux; Android 14; K) Chrome/131 Mobile' };
const IPHONE = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)' };
const IPAD = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 };
const MAC = { ...IPAD, maxTouchPoints: 0 };
const named = name => Object.assign(new Error(name), { name });

function setUp(device, { share = async () => {}, canShare = data => Array.isArray(data.files), copy = async () => true } = {}) {
  const log = [];
  const nav = { ...device, canShare, share: data => { log.push(['share', data]); return share(); } };
  const send = ShareCard.createSender({ file, text: TEXT, nav, copy: text => { log.push(['copy', text]); return copy(); }, onTextCopied: () => log.push(['told']) });
  return { send, log, nav };
}

test('Android and others: picture and text together', async () => {
  for (const device of [ANDROID, MAC, {}]) {
    const { send, log } = setUp(device);
    assert.equal(await send(), 'shared');
    assert.deepEqual(log, [['share', { files: [file], text: TEXT }]]);
  }
});

test('iPhone and iPad: the text is copied, the picture goes alone, the player is told', async () => {
  for (const device of [IPHONE, IPAD]) {
    const { send, log } = setUp(device);
    assert.equal(await send(), 'shared');
    assert.deepEqual(log, [['copy', TEXT], ['share', { files: [file] }], ['told']]);
  }
});

test('share runs directly in the tap: nothing is waited for, not even the copying', () => {
  for (const device of [ANDROID, IPHONE]) {
    const { send, log } = setUp(device, { share: () => new Promise(() => {}), copy: () => new Promise(() => {}) });
    send();
    assert.equal(log.at(-1)[0], 'share');
  }
});

test('iPhone: when copying fails the picture still goes, and nobody is told to paste', async () => {
  for (const copy of [async () => false, async () => { throw new Error('no'); }]) {
    const { send, log } = setUp(IPHONE, { copy });
    assert.equal(await send(), 'shared');
    assert.deepEqual(log.map(([what]) => what), ['copy', 'share']);
  }
});

test('iPhone: when the menu is closed before the copying is done, nobody is told to paste', async () => {
  let copied;
  const { send, log } = setUp(IPHONE, { copy: () => new Promise(resolve => { copied = resolve; }), share: async () => { throw named('AbortError'); } });
  assert.equal(await send(), 'cancelled');
  copied(true);
  await new Promise(setImmediate);
  assert.deepEqual(log.map(([what]) => what), ['copy', 'share']);
});

test('closing the menu is silent, and sending again is possible', async () => {
  const { send, log } = setUp(ANDROID, { share: async () => { throw named('AbortError'); } });
  assert.equal(await send(), 'cancelled');
  assert.equal(await send(), 'cancelled');
  assert.equal(log.length, 2);
});

test('files cannot be shared: failed, and nothing is shared or copied', async () => {
  for (const canShare of [undefined, () => false, () => { throw new TypeError(); }]) {
    const { send, log, nav } = setUp(IPHONE);
    nav.canShare = canShare;
    assert.equal(await send(), 'failed');
    assert.deepEqual(log, []);
  }
});

test('any other error: failed, so that the text can go alone', async () => {
  for (const share of [async () => { throw named('NotAllowedError'); }, () => Promise.reject(undefined), () => { throw new TypeError(); }])
    assert.equal(await setUp(ANDROID, { share }).send(), 'failed');
});

test('a second tap while the menu is open does nothing', async () => {
  let close;
  const { send, log } = setUp(ANDROID, { share: () => new Promise(resolve => { close = resolve; }) });
  const first = send();
  assert.equal(await send(), 'busy');
  assert.equal(log.length, 1);
  close();
  assert.equal(await first, 'shared');
});

test('text is broken and shrunk until it fits', () => {
  const ctx = { font: '', measureText: line => ({ width: line.length * 50 }) }; // every letter .5 wide at size 100
  const box = { width: 960, maxSize: 136, maxLines: 2 };
  for (const text of ['A', 'PEMBURU PORSI TERAKHIR', 'X'.repeat(80), 'KATA '.repeat(30)]) {
    const { lines, size } = ShareCard.fitText(ctx, text, box);
    assert.ok(lines.length <= 2 && size > 0 && size <= box.maxSize);
    for (const line of lines) assert.ok(line.length * .5 * size <= box.width + 1e-6);
    assert.equal(lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''), 'no letter is lost');
  }
  const linesOf = text => ShareCard.fitText(ctx, text, box).lines;
  assert.deepEqual(linesOf('DIKIT\u00a0LAGI PADAHAL'), ['DIKIT\u00a0LAGI', 'PADAHAL'], 'a no-break space is never the break');
  assert.deepEqual(linesOf('PEMBURU\n\tPORSI\r\nTERAKHIR'), linesOf('PEMBURU PORSI TERAKHIR'), 'a newline or a tab is a space like any other');
});
