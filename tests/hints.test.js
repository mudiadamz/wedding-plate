'use strict';
// src/hints.js: the hints of the start screen slide by themselves, by a swipe and by a dot.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '..', 'src/hints.js'), 'utf8');

function open({ calm = false } = {}) {
  const make = (children = []) => ({ hidden: false, children, style: {}, heard: {}, attributes: {}, setPointerCapture() {},
    setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, run) { this.heard[type] = run; } });
  const parts = { start: make(), hints: make(), 'hint-track': make(), 'hint-dots': make([make(), make()]) };
  const matchMedia = () => ({ matches: calm }), document = { visibilityState: 'visible', getElementById: id => parts[id] };
  const timers = new Map(); let last = 0;
  const page = vm.createContext({ document, matchMedia, window: { matchMedia }, setInterval: run => { timers.set(++last, run); return last; }, clearInterval: id => timers.delete(id) });
  vm.runInContext(code, page); vm.runInContext('Hints.start()', page);
  const touch = (type, x) => parts.hints.heard[type]({ pointerId: 1, clientX: x });
  return { parts, document, timers, touch, dots: parts['hint-dots'].children, tick: () => { for (const run of [...timers.values()]) run(); },
    at: () => { const shown = parts['hint-dots'].children.findIndex(dot => dot.attributes['aria-pressed'] === 'true'); assert.equal(parts['hint-track'].style.transform, `translateX(${-100 * shown}%)`.replace('-0', '0')); return shown; } };
}
test('they slide by themselves, round and round, with one timer', () => {
  const { tick, at, timers } = open(), seen = [at()];
  for (let i = 0; i < 4; i++) { tick(); seen.push(at()); }
  assert.deepEqual(seen, [0, 1, 0, 1, 0]); assert.equal(timers.size, 1);
});
test('a dot and a swipe move them; a tap on a hint does nothing', () => {
  const { dots, touch, at, timers } = open();
  dots[1].heard.click(); assert.equal(at(), 1);
  touch('pointerdown', 100); touch('pointerup', 150); assert.equal(at(), 0);
  touch('pointerdown', 150); touch('pointerup', 100); assert.equal(at(), 1);
  touch('pointerdown', 100); touch('pointerup', 104); assert.equal(at(), 1);
  assert.equal(timers.size, 1);
});
test('they stand still under a finger, out of sight and during a round', () => {
  const { tick, at, touch, parts, document } = open();
  touch('pointerdown', 100); tick(); assert.equal(at(), 0); touch('pointercancel', 100);
  parts.start.hidden = true; tick(); assert.equal(at(), 0); parts.start.hidden = false;
  document.visibilityState = 'hidden'; tick(); assert.equal(at(), 0); document.visibilityState = 'visible';
  tick(); assert.equal(at(), 1);
});
test('who asks for less motion moves them by hand only', () => {
  const { tick, at, dots } = open({ calm: true });
  tick(); assert.equal(at(), 0);
  dots[1].heard.click(); assert.equal(at(), 1);
});
