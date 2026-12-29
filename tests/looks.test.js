'use strict';
// The guests a player can choose: the same in the drawings, the words and the page.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const page = vm.createContext({});
for (const name of ['src/words.js', 'src/drawings.js']) vm.runInContext(read(name), page, { filename: name });
const { looks, LOOKS } = vm.runInContext('({ looks: WORDS.looks, LOOKS: ART.LOOKS })', page);
const html = read('index.html');

test('many guests to choose from, each a cowok, a cewek or a hijab, the first the one a new player has', () => {
  assert.ok(LOOKS.length >= 12);
  assert.deepEqual([...LOOKS.slice(0, 3)], ['cowok', 'cewek', 'hijab']);
  const base = vm.runInContext('ART.baseLook', page), like = vm.runInContext('ART.lookLike', page);
  for (const look of LOOKS) assert.ok(['cowok', 'cewek', 'hijab'].includes(base(look)), look);
  for (const kind of ['cowok', 'cewek', 'hijab']) for (const r of [0, .5, .99]) assert.equal(base(like(kind, () => r)), kind);
});

test('each guest has its word, and the slider on the start screen has room for all of them', () => {
  for (const look of LOOKS) assert.ok(looks[look], look);
  assert.match(html, new RegExp(`id="look" role="slider" tabindex="0" aria-label="${looks.choose}" aria-valuemin="1" aria-valuemax="${LOOKS.length}" aria-valuenow="1" aria-valuetext="${looks.cowok}"`));
  const { slider } = vm.runInContext('WORDS', page);
  assert.ok(html.includes(`id="look-back" class="arrow" type="button" aria-label="${slider.back}"`) && html.includes(`id="look-next" class="arrow" type="button" aria-label="${slider.next}"`));
});

// The slider's own piece of main.js, run with a stand-in for the page.
function openSlider(look = 'cowok') {
  const main = read('src/main.js'), piece = main.slice(main.indexOf('function turnLook'), main.indexOf("for (const id of ['sound-start', 'sound-end']) element(id).addEventListener"));
  const parts = {}, heard = {};
  const element = id => (parts[id] ??= { hidden: true, heard: {}, firstElementChild: {}, setPointerCapture() {}, addEventListener(type, listener) { this.heard[type] = listener; } });
  const slider = vm.createContext({ element, ART: { LOOKS }, mode: 'start', look, chosen: [], window: { addEventListener: (type, listener) => { heard[type] = listener; } } });
  vm.runInContext('function setLook(next) { look = next; chosen.push(next); }\n' + piece, slider);
  const key = (name, more = {}) => { let stopped = false; heard.keydown({ key: name, preventDefault() { stopped = true; }, ...more }); return stopped; };
  return { slider, element, key, swipe: (from, to) => { element('look').heard.pointerdown({ pointerId: 1, clientX: from }); element('look').heard.pointerup({ pointerId: 1, clientX: to }); } };
}
test('the arrows go through every guest, one at a time, and round again', () => {
  const { slider, element } = openSlider();
  for (let i = 0; i < LOOKS.length; i++) element('look-next').heard.click();
  assert.deepEqual([...slider.chosen], [...LOOKS.slice(1), LOOKS[0]]);
  element('look-back').heard.click();
  assert.equal(slider.look, LOOKS[LOOKS.length - 1]);
});
test('a swipe to the left brings the next, to the right the one before, and a tap nothing', () => {
  const { slider, swipe } = openSlider('cewek');
  swipe(200, 150); assert.equal(slider.look, 'hijab');
  swipe(150, 200); assert.equal(slider.look, 'cewek');
  swipe(150, 160); assert.equal(slider.chosen.length, 2);
});
test('the arrow keys turn it on the start screen only, never while a name is written or the board is open', () => {
  const { slider, element, key } = openSlider();
  assert.ok(key('ArrowRight')); assert.equal(slider.look, 'cewek');
  assert.ok(key('ArrowLeft')); assert.equal(slider.look, 'cowok');
  assert.equal(key('ArrowRight', { target: element('name') }), false);
  element('board').hidden = false; assert.equal(key('ArrowRight'), false); element('board').hidden = true;
  slider.mode = 'play'; assert.equal(key('ArrowRight'), false);
  assert.equal(slider.look, 'cowok');
});
test('the arrows are large enough for a thumb', () => {
  const [, width, height] = read('styles.css').match(/\.arrow \{[^}]*width: (\d+)px; height: (\d+)px/);
  assert.ok(width >= 48 && height >= 48);
});
