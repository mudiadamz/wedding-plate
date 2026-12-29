'use strict';
// The player's name on the start screen: the dice gives one by chance, and never loses the one the player wrote. Runs main.js's own piece.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const Board = require('../api/_board.js');
const main = read('src/main.js'), html = read('index.html');
const lookPiece = main.slice(main.indexOf('const LOOK_KEY'), main.indexOf('function showSoundChoice'));
const startPiece = main.slice(main.indexOf('setName(keptName() ||'), main.indexOf('const isInvited'));

function visit(store = new Map(), hasStorage = true) {
  const parts = {}, refuse = () => { throw new Error('no storage'); };
  const page = vm.createContext({ document: { activeElement: null }, look: 'cowok', playerName: '', in3d: () => false, paintPictures() {}, forgetStill() {}, loadFaces() {}, ART: { CHOICES: ['cowok', 'cewek'], choiceOf: look => look || 'cowok' },
    localStorage: hasStorage ? { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) } : { getItem: refuse, setItem: refuse },
    element: id => (parts[id] ??= { value: '', attributes: {}, heard: {}, blur() {}, focus() { this.isFocused = true; }, select() {}, setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, run) { this.heard[type] = run; } }) });
  for (const name of ['rules', 'words', 'rival']) vm.runInContext(read(`src/${name}.js`), page);
  vm.runInContext(lookPiece + startPiece, page);
  const box = page.element('name'), dice = page.element('name-dice');
  return { store, box, roll: () => dice.heard.click(), isOn: () => dice.attributes['aria-pressed'] === 'true', name: () => page.playerName,
    write: value => { box.value = value; box.heard.input({ target: box }); }, choose: look => vm.runInContext(`setLook('${look}')`, page), isOwn: () => vm.runInContext('nameIsOwn()', page) };
}
test('a new player has a name by chance, with the dice on, that the leaderboard shows as it is', () => {
  const a = visit();
  assert.ok(a.isOn()); assert.match(a.name(), /^[a-z]+\d\d$/); assert.equal(Board.cleanName(a.name()), a.name()); assert.equal(a.box.value, a.name());
});
test('off: write your own; on: one by chance; off again: the written one is back, also at the next visit', () => {
  const a = visit();
  a.roll(); assert.ok(!a.isOn() && a.box.isFocused);
  a.write('Bang Satria'); assert.deepEqual([a.name(), a.isOwn()], ['Bang Satria', true]);
  a.roll(); assert.ok(a.isOn() && !a.isOwn()); assert.match(a.name(), /^[a-z]+\d\d$/);
  const b = visit(a.store); assert.ok(b.isOn()); assert.equal(b.name(), a.name());
  b.roll(); assert.deepEqual([b.name(), b.isOwn(), b.box.value], ['Bang Satria', true, 'Bang Satria']);
});
test('writing turns the dice off; another guest renames only who has a name by chance', () => {
  const a = visit(); a.write('Sari'); assert.ok(!a.isOn()); a.choose('cewek'); assert.equal(a.name(), 'Sari');
  const b = visit(), before = b.name(); b.choose('cewek'); assert.notEqual(b.name(), before);
});
test('a name written before there was a dice stays their own, and is not lost to it', () => {
  const a = visit(new Map([['piring-kondangan.name', 'Budi'], ['piring-kondangan.name-own', '1']]));
  assert.deepEqual([a.name(), a.isOn()], ['Budi', false]);
  a.roll(); a.roll(); assert.equal(a.name(), 'Budi');
});
test('without storage the dice still works for the visit', () => {
  const a = visit(undefined, false); a.write('Sari'); a.roll(); assert.ok(a.isOn()); a.roll(); assert.equal(a.name(), 'Sari');
});
test('both dice say what they are', () => {
  const { WORDS } = require('../src/words.js');
  assert.equal([...html.matchAll(new RegExp(`class="icon dice" type="button" aria-label="${WORDS.randomName}"`, 'g'))].length, 2);
});
