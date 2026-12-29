'use strict';
// The titles kept on the phone, and the next one to go for.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Collection, memoryStorage } = require('../src/collection.js');
const { TITLES } = require('../src/results.js');

test('there are 39 titles, each with a hint, each once in the order to go for', () => {
  assert.equal(Collection.ALL.length, 39);
  assert.deepEqual([...Collection.ORDER].sort(), [...Collection.ALL].sort());
  for (const title of Collection.ALL) assert.ok(Collection.HINTS[title], title);
  assert.deepEqual(Collection.ALL, TITLES.map(entry => entry.title));
});

test('a title is new only the first time, and the count goes up once', () => {
  const store = memoryStorage();
  assert.deepEqual(Collection.read(store), []);
  const first = Collection.add(store, 'Sultan Rendang');
  assert.deepEqual([first.isNew, first.count, first.total], [true, 1, 39]);
  const again = Collection.add(store, 'Sultan Rendang');
  assert.deepEqual([again.isNew, again.count], [false, 1]);
  assert.equal(Collection.add(store, 'Tamu Pihak Siapa?').count, 2);
});

test('the next title is the first not had yet, and none once all are had', () => {
  const have = [];
  assert.equal(Collection.next(have).title, 'Anak Kos Naik Level');
  assert.equal(Collection.next(['Tamu Pihak Siapa?']).title, 'Anak Kos Naik Level');
  assert.equal(Collection.next(['Tamu Pihak Siapa?']).hint, 'skor 400');
  assert.equal(Collection.next(['Tamu Pihak Siapa?', 'Anak Kos Naik Level', 'Piringnya Kaget']).title, 'Pejuang Prasmanan');
  // never a score the player is past
  assert.equal(Collection.next(['Muka Tanpa Dosa'], 1200).title, 'Pejuang Prasmanan');
  assert.equal(Collection.next(['Muka Tanpa Dosa'], 1800).title, 'Duta Pete');
  const low = ['Tamu Pihak Siapa?', 'Anak Kos Naik Level'];
  assert.equal(Collection.next(Collection.ALL.filter(title => !low.includes(title)), 3000).title, 'Anak Kos Naik Level');
  assert.equal(Collection.next(Collection.ALL), null);
  // and which dish it is about, so that the next buffet has it
  assert.equal(Collection.next(['Muka Tanpa Dosa'], 1800).dish, 'pete');
  assert.equal(Collection.next(have).dish, undefined);
});

test('a broken, foreign or unstorable note stops nothing', () => {
  for (const kept of ['{', '"text"', '{"a":1}', '["Bukan Gelar", "Bos Sate"]', 'null']) {
    const store = memoryStorage(); store.setItem(Collection.KEY, kept);
    const read = Collection.read(store);
    assert.ok(Array.isArray(read) && read.every(title => Collection.ALL.includes(title)), kept);
  }
  const throwing = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  assert.deepEqual(Collection.read(throwing), []);
  assert.equal(Collection.add(throwing, 'Bos Sate').isNew, true);
});

test('the hints stand in the design', () => {
  const design = fs.readFileSync(path.join(__dirname, '..', 'GDD.md'), 'utf8');
  for (const [title, hint] of Object.entries(Collection.HINTS)) assert.ok(design.includes(`| ${title} | ${hint} |`), title);
});
