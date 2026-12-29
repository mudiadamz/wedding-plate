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
  const heard = {}, page = vm.createContext({ window: { addEventListener: (type, run) => { heard[type] = run; } }, look: 'cowok', playerName: '', in3d: () => false, paintPictures() {}, forgetStill() {}, loadFaces() {}, ART: { CHOICES: ['cowok', 'cewek'], choiceOf: look => look || 'cowok' },
    localStorage: hasStorage ? { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) } : { getItem: refuse, setItem: refuse },
    element: id => (parts[id] ??= { hidden: new RegExp(`id="${id}"[^>]* hidden>`).test(html), textContent: '', value: '', attributes: {}, heard: {}, blur() {}, focus() { this.isFocused = true; }, select() {}, setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, run) { this.heard[type] = run; } }) });
  for (const name of ['rules', 'words', 'rival']) vm.runInContext(read(`src/${name}.js`), page);
  vm.runInContext(lookPiece + startPiece, page);
  const box = page.element('name'), dice = page.element('name-dice');
  return { store, box, roll: () => dice.heard.click(), isOn: () => dice.attributes['aria-pressed'] === 'true', name: () => page.playerName,
    text: () => page.element('name-text').textContent, pencil: () => page.element('name-edit').heard.click(), shown: () => ['name-edit', 'name-text', 'name-dice', 'name'].filter(id => !page.element(id).hidden),
    away: () => heard.pointerdown({ target: null }), onBox: () => heard.pointerdown({ target: box }), enter: () => box.heard.keydown({ key: 'Enter', preventDefault() {} }),
    write(value) { this.pencil(); box.value = value; this.enter(); }, choose: look => vm.runInContext(`setLook('${look}')`, page), isOwn: () => vm.runInContext('nameIsOwn()', page) };
}
test('a new player has a name by chance, with the dice on, that the leaderboard shows as it is', () => {
  const a = visit();
  assert.ok(a.isOn()); assert.match(a.name(), /^[a-z]+\d\d$/); assert.equal(Board.cleanName(a.name()), a.name()); assert.equal(a.text(), a.name());
});
test('off: write your own; on: one by chance; off again: the written one is back, also at the next visit', () => {
  const a = visit();
  const given = a.name(); a.roll(); assert.ok(!a.isOn() && !a.box.isFocused); assert.equal(a.name(), given); // no box by the dice
  a.write('Bang Satria'); assert.deepEqual([a.name(), a.isOwn()], ['Bang Satria', true]);
  a.roll(); assert.ok(a.isOn() && !a.isOwn()); assert.match(a.name(), /^[a-z]+\d\d$/);
  const b = visit(a.store); assert.ok(b.isOn()); assert.equal(b.name(), a.name());
  b.roll(); assert.deepEqual([b.name(), b.isOwn(), b.text()], ['Bang Satria', true, 'Bang Satria']);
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
test('the box is there only after the pencil, in place of the name and both buttons, and closes on Enter or a tap elsewhere', () => {
  const name = ['name-edit', 'name-text', 'name-dice'], a = visit();
  assert.deepEqual(a.shown(), name);
  a.pencil(); assert.deepEqual([a.shown(), a.box.value, a.box.isFocused], [['name'], a.name(), true]);
  a.onBox(); assert.deepEqual(a.shown(), ['name']);
  a.box.value = 'Sari'; a.away(); assert.deepEqual([a.shown(), a.text(), a.isOn()], [name, 'Sari', false]);
  a.pencil(); a.box.value = ' Budi  B '; a.enter(); assert.deepEqual([a.shown(), a.text()], [name, 'Budi B']);
  a.roll(); const byChance = a.name(); a.pencil(); a.away(); assert.deepEqual([a.name(), a.isOn()], [byChance, true]); // looked, wrote nothing
});
test('the box emptied: a name by chance, never what was half deleted, and the dice still brings the whole one back', () => {
  const a = visit(); a.write('Sari');
  a.pencil(); for (const left of ['Sar', 'Sa', 'S', '']) a.box.value = left;
  a.away(); assert.ok(a.isOn()); assert.match(a.name(), /^[a-z]+\d\d$/);
  a.roll(); assert.equal(a.name(), 'Sari');
});
test('pencil and dice are large, apart, and fit a screen of 320', () => {
  const css = read('styles.css'), [, width, height] = css.match(/\.name-line \.icon \{ width: (\d+)px; height: (\d+)px/).map(Number);
  assert.ok(width >= 48 && height >= 48);
  assert.ok(Number(css.match(/\.name-line \{[^}]*width: min\(100%, (\d+)px\)/)[1]) <= 320 - 2 * 16);
  const lines = [...html.matchAll(/<div class="name-line">.*?<\/div>/g)].map(found => found[0]);
  assert.equal(lines.length, 2);
  for (const line of lines) assert.match(line, /-edit".*class="name".*<input[^>]* hidden>.*-dice"/); // the name stands between them
});
test('both dice and both pencils say what they are', () => {
  const { WORDS } = require('../src/words.js');
  assert.equal([...html.matchAll(new RegExp(`class="icon dice" type="button" aria-label="${WORDS.randomName}"`, 'g'))].length, 2);
  assert.equal(html.split(`aria-label="${WORDS.editName}"`).length, 3);
});
