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
const { looks, LOOKS: KNOWN, CHOICES: LOOKS } = vm.runInContext('({ looks: WORDS.looks, LOOKS: ART.LOOKS, CHOICES: ART.CHOICES })', page);
const html = read('index.html');

test('many guests to choose from, each a cowok, a cewek or a hijab, the first the one a new player has', () => {
  assert.equal(LOOKS.length, 8); assert.equal(LOOKS[0], 'cowok');
  const base = vm.runInContext('ART.baseLook', page);
  for (const look of LOOKS) assert.ok(['cowok', 'cewek', 'hijab'].includes(base(look)), look);
  assert.equal(new Set(LOOKS).size, 8);
});

test('each has a small picture of its own, and nothing else lies in the folder', () => {
  const files = fs.readdirSync(path.join(__dirname, '..', 'guests'));
  assert.deepEqual([...files].sort(), [...LOOKS].map(look => `${look}.webp`).sort());
  const sizes = files.map(name => fs.readFileSync(path.join(__dirname, '..', 'guests', name)));
  for (const file of sizes) assert.equal(file.toString('latin1', 0, 4) + file.toString('latin1', 8, 12), 'RIFFWEBP');
  assert.ok(sizes.reduce((sum, file) => sum + file.length, 0) < 150000);
});

test('a guest from before is shown as one of the eight and stays a cowok, cewek or hijab; a strange one is the first', () => {
  const { choiceOf, baseLook } = vm.runInContext('ART', page);
  // the numbers in links already sent, and the names on the board: this order is for good
  assert.deepEqual([...KNOWN], ['cowok', 'cewek', 'hijab', 'cowok-ikal', 'cewek-bob', 'hijab-navy', 'cowok-gondrong', 'cewek-sanggul', 'hijab-sage', 'cowok-peci', 'cewek-kuncir', 'hijab-turban', 'cowok-ash']);
  for (const look of KNOWN) { assert.ok(LOOKS.includes(choiceOf(look)), look); assert.equal(baseLook(choiceOf(look)), baseLook(look), look); }
  for (const look of LOOKS) assert.equal(choiceOf(look), look);
  for (const look of [null, undefined, '', 'alien', 'constructor']) assert.equal(choiceOf(look), 'cowok');
});

test('a picture is asked for once, drawn when it is there, and asked for again after a failure', async () => {
  const asked = [], drawn = [];
  const c = new Proxy({}, { get: (own, key) => key === 'drawImage' ? image => drawn.push(image.src) : () => {}, set: () => true });
  const fresh = vm.createContext({ Image: function () { asked.push(this); }, Path2D: function () { this.arc = this.ellipse = () => {}; } });
  vm.runInContext(read('src/drawings.js'), fresh); const ART = vm.runInContext('ART', fresh);
  const first = ART.loadFace('hijab-navy'); ART.loadFace('hijab'); ART.face(c, 'calm', 'hijab');
  assert.deepEqual([asked.map(image => image.src), drawn.length], [['./guests/hijab.webp'], 0]);
  asked[0].onerror(); assert.equal(await first, false);
  const second = ART.loadFace('hijab'); asked[1].onload(); assert.equal(await second, true);
  for (const mood of ['hungry', 'calm', 'shock']) ART.face(c, mood, 'hijab-navy');
  assert.equal(drawn.length, 3); assert.ok(ART.isFaceReady('hijab') && !ART.isFaceReady('cowok') && ART.isFaceReady('bot'));
});

test('each guest has its word, and the slider on the start screen has room for all of them', () => {
  for (const look of LOOKS) assert.ok(looks[look], look);
  assert.match(html, new RegExp(`id="look" role="slider" tabindex="0" aria-label="${looks.choose}" aria-valuemin="1" aria-valuemax="${LOOKS.length}" aria-valuenow="1" aria-valuetext="${looks.cowok}"`));
  const { slider } = vm.runInContext('WORDS', page);
  assert.ok(html.includes(`id="look-back" class="arrow" type="button" aria-label="${slider.back}"`) && html.includes(`id="look-next" class="arrow" type="button" aria-label="${slider.next}"`));
});

// The slider's own piece of main.js, run with a stand-in for the page.
function openSlider(look = 'cowok') {
  const main = read('src/main.js'), piece = main.match(/const nextLook = .*/)[0] + main.slice(main.indexOf('function turnLook'), main.indexOf("for (const id of ['sound-start', 'sound-end']) element(id).addEventListener"));
  const parts = {}, heard = {};
  const element = id => (parts[id] ??= { hidden: true, heard: {}, firstElementChild: {}, setPointerCapture() {}, addEventListener(type, listener) { this.heard[type] = listener; } });
  const slider = vm.createContext({ element, ART: { CHOICES: LOOKS }, mode: 'start', look, chosen: [], window: { addEventListener: (type, listener) => { heard[type] = listener; } } });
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
  swipe(200, 150); assert.equal(slider.look, LOOKS[2]);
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
