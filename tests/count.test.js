'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/count.js'), 'utf8');

function open(address, { store = new Map(), storage = true, webdriver = false, fetch } = {}) {
  const sent = [], module = { exports: {} }, url = new URL(address);
  const refuse = () => { throw new Error('no storage'); };
  const localStorage = storage
    ? { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) }
    : { getItem: refuse, setItem: refuse, removeItem: refuse };
  vm.runInNewContext(source, { module, navigator: { webdriver }, URLSearchParams, Date, location: { hostname: url.hostname, search: url.search }, localStorage,
    fetch: fetch || ((to, options) => { sent.push({ to, options }); return Promise.resolve(); }) });
  return { ...module.exports, sent, store };
}
const PUBLIC = { piring: 'https://piring.admuiux.com/', vercel: 'https://piring-kondangan.vercel.app/' };

test('a day starts at midnight in Jakarta', () => {
  const { jakartaDay } = open(PUBLIC.piring);
  assert.equal(jakartaDay(Date.parse('2026-12-31T16:59:59Z')), '2026-12-31');
  assert.equal(jakartaDay(Date.parse('2026-12-31T17:00:00Z')), '2027-01-01');
});

for (const [name, home] of Object.entries(PUBLIC)) {
  test(`${name}: each of the four counts goes out under this address, with nothing else in it`, () => {
    const page = open(home); page.count('opened'); page.countPlayer(); page.count('finished'); page.count('send');
    const day = page.jakartaDay(Date.now());
    assert.deepEqual(page.sent.map(({ to }) => to), ['opened', 'player', 'finished', 'send']
      .map(what => `https://abacus.jasoncameron.dev/hit/piring-kondangan/${what}.${name}.${day}`));
    for (const { options } of page.sent) {
      assert.equal(options.credentials, 'omit');
      assert.equal(options.referrerPolicy, 'no-referrer');
      assert.equal(options.body, undefined);
    }
  });
  test(`${name}: a link with something behind it is counted the same`, () => {
    const page = open(home + '?fbclid=abc#top'); page.count('opened');
    assert.equal(page.sent.length, 1);
    assert.doesNotMatch(page.sent[0].to, /fbclid|abc/);
  });
  test(`${name}: a player is counted once in a browser`, () => {
    const first = open(home); first.countPlayer(); first.countPlayer();
    const later = open(home, { store: first.store }); later.countPlayer();
    assert.equal(first.sent.length + later.sent.length, 1);
  });
  test(`${name}: a tester is not counted, also later without ?uji, until ?uji=off`, () => {
    const tester = open(home + '?uji'); tester.count('opened'); tester.countPlayer();
    const later = open(home, { store: tester.store }); later.count('opened');
    assert.equal(tester.sent.length + later.sent.length, 0);
    const back = open(home + '?uji=off', { store: tester.store }); back.count('opened'); back.countPlayer();
    assert.equal(back.sent.length, 2);
  });
  test(`${name}: no storage, still counted, a player once a visit, a tester not`, () => {
    const page = open(home, { storage: false }); page.countPlayer(); page.countPlayer(); page.count('finished');
    assert.equal(page.sent.length, 2);
    const tester = open(home + '?uji', { storage: false }); tester.count('finished');
    assert.equal(tester.sent.length, 0);
  });
  test(`${name}: a counter that is down or missing never stops the game`, async () => {
    open(home, { fetch: () => Promise.reject(new Error('down')) }).count('opened');
    open(home, { fetch: () => { throw new Error('missing'); } }).count('opened');
    await new Promise(done => setTimeout(done, 20)); // an unhandled rejection would fail the test
  });
}

test('a browser that a script drives is not counted', () => {
  for (const home of Object.values(PUBLIC)) {
    const page = open(home, { webdriver: true }); page.count('opened'); page.countPlayer(); page.count('finished'); page.count('send');
    assert.equal(page.sent.length, 0);
  }
});

test('a copy on this computer, a preview or a look-alike address is not counted', () => {
  for (const address of ['http://127.0.0.1:8000/', 'http://localhost:8000/', 'file:///D:/game/index.html', 'https://wedding-plate-abc.vercel.app/',
    'https://admuiux.com/', 'https://nota.admuiux.com/', 'https://www.piring.admuiux.com/', 'https://piring.admuiux.com.example.com/',
    'https://piring-kondangan.vercel.app.example.com/']) {
    const page = open(address); page.count('opened'); page.countPlayer(); page.count('finished'); page.count('send');
    assert.equal(page.sent.length, 0, address);
  }
});
