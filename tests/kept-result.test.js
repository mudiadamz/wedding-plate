'use strict';
// Keeping a result and reading it back, with a stand-in for the browser's storage. The screen itself: return_check.py.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const KEY = 'piring-kondangan.result', MINUTE = 60 * 1000;
const refuse = () => { throw new Error('no storage'); };
function openPage(store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) }) {
  const page = vm.createContext({ sessionStorage: storage });
  for (const name of ['rules', 'words', 'results', 'kept-result']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', `${name}.js`), 'utf8'), page, { filename: `${name}.js` });
  }
  return Object.assign(code => vm.runInContext(code, page), { store });
}

// A round really played: a tap whenever a dish is over the plate, until it ends.
const PLAY = `var round = Rules.createGame(7);
  while (!round.over) { if (round.dishes.some(d => Math.abs(d.x) < 6)) { Rules.press(round); Rules.release(round, .05); } Rules.step(round, 1 / 60); }`;
const TELL = `JSON.stringify([describeRound(round), messageFor(round, 'https://example.com'), round.height, round.lean, round.travelled,
  round.pile.map(({ kind, x, bottom, tilt }) => [kind, x, bottom, tilt])])`;

function keptStore() { // the storage after a result was kept in it
  const page = openPage();
  page(`${PLAY}; keepResult(round, true)`);
  return page.store;
}
const isRead = store => openPage(store)('readKeptResult()') !== null;
const changed = change => { // the same, with something else in it
  const store = keptStore(), kept = JSON.parse(store.get(KEY));
  return store.set(KEY, JSON.stringify(change(kept) || kept));
};

for (const isBest of [true, false]) {
  test(`a kept result is told the same by the page that comes after (best score: ${isBest})`, () => {
    const page = openPage();
    page(`${PLAY}; keepResult(round, ${isBest})`);
    assert.ok(page('round.pile.length') >= 2);
    const next = openPage(page.store);
    assert.equal(next('var kept = readKeptResult(), round = kept.round; kept.isBest'), isBest);
    assert.equal(next(TELL), page(TELL));
    assert.equal(next('round.over'), true);
  });
}

test('the other guest comes back with the result; a strange one is left out, not the result', () => {
  const page = openPage();
  page(`${PLAY}; round.rival = { name: 'Dimas P.', score: 812 }; keepResult(round, false)`);
  assert.equal(openPage(page.store)('JSON.stringify(readKeptResult().round.rival)'), '{"name":"Dimas P.","score":812}');
  page(`round.rival.look = 'cowok'; keepResult(round, false)`);
  assert.equal(openPage(page.store)('readKeptResult().round.rival.look'), 'cowok');
  for (const rival of [null, { name: 'Dimas' }, { name: 7, score: 1 }, { name: 'x'.repeat(40), score: 1 }, 'Dimas']) {
    const store = changed(kept => { kept.rival = rival; });
    assert.equal(openPage(store)('readKeptResult().round.rival'), undefined, JSON.stringify(rival));
  }
});

test('nothing kept, or forgotten: nothing is read', () => {
  assert.equal(isRead(new Map()), false);
  const store = keptStore();
  assert.equal(isRead(store), true);
  openPage(store)('forgetResult()');
  assert.equal(isRead(store), false);
});

test('a result is read for half an hour, and not from the future', () => {
  for (const [age, wanted] of [[29 * MINUTE, true], [31 * MINUTE, false], [-5 * MINUTE, false]]) {
    assert.equal(isRead(changed(kept => { kept.keptAt -= age; })), wanted, `${age / MINUTE} minutes`);
  }
});

test('the menu of the round is kept, so that a challenge from the result is played on the same one', () => {
  assert.equal(openPage(keptStore())('readKeptResult().round.buffet'), 2);
  for (const change of [kept => { delete kept.buffet; }, kept => { kept.buffet = 'x'; }]) assert.equal(openPage(changed(change))('readKeptResult().round.buffet'), 1);
});

test('broken or foreign JSON is not read', () => {
  const whole = keptStore().get(KEY);
  for (const value of ['', '{', whole.slice(0, -9), 'null', '7', '"result"', '[]', '{}', '{"score":1}']) {
    assert.equal(isRead(new Map([[KEY, value]])), false, value);
  }
  for (const name of Object.keys(JSON.parse(whole)).filter(name => !['rival', 'buffet'].includes(name))) { // a round may have had no rival; one kept by an older copy does not say its menu: that is 1
    assert.equal(isRead(changed(kept => { delete kept[name]; })), false, `without ${name}`);
    assert.equal(isRead(changed(kept => { kept[name] = 'x'; })), false, `strange ${name}`);
  }
  for (const dish of [null, {}, { kind: 'pizza', x: 0, bottom: 0, tilt: 0 }, { kind: 'toString', x: 0, bottom: 0, tilt: 0 }, { kind: 'nasi', x: null, bottom: 0, tilt: 0 }]) {
    assert.equal(isRead(changed(kept => { kept.pile.push(dish); })), false, JSON.stringify(dish));
  }
});

test('whatever else lies in the JSON does not get into the round', () => {
  const store = changed(kept => { kept.camera = null; });
  assert.equal(openPage(store)('readKeptResult().round.camera.phase'), 'away');
});

test('a storage that throws stops nothing', () => {
  const page = openPage(undefined, { getItem: refuse, setItem: refuse, removeItem: refuse });
  page(`${PLAY}; keepResult(round, true); forgetResult()`);
  assert.equal(page('readKeptResult()'), null);
});
