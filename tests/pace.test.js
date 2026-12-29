'use strict';
// When a phone is too slow for the 3D round: the judgement of world3d.js, without a browser.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const page = vm.createContext({ location: { search: '' }, window: { THREE: new Proxy({}, { get: () => class {} }) } }); // three.js itself is not needed to judge
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'world3d.js'), 'utf8'), page, { filename: 'world3d.js' });
const World3D = vm.runInContext('World3D', page);

const steady = (ms, seconds) => Array(Math.ceil(seconds * 1000 / ms)).fill(ms);
// Plays these frame times as measure() does; a frame time of null is a frame of a round that stands still, after 60 s away.
function play(gaps, quality = 1) {
  const pace = World3D.makePace(), steps = [];
  let now = 0;
  pace(now, true, quality);
  for (const ms of gaps) {
    now += ms ?? 60000;
    const verdict = pace(now, ms !== null, quality);
    if (verdict === 'less') quality = Math.max(.55, quality - .15);
    if (verdict === 'least') quality = .55;
    if (!['wait', 'keep'].includes(verdict)) steps.push([verdict, now / 1000]);
    if (verdict === 'flat') break;
  }
  return { steps: steps.map(([verdict]) => verdict), at: steps.length ? steps.at(-1)[1] : null, quality };
}

test('a steady 60 or 120 frames a second changes nothing', () => {
  for (const ms of [1000 / 60, 1000 / 120]) assert.deepEqual(play(steady(ms, 60)), { steps: [], at: null, quality: 1 });
});
test('a steady 30 (an iPhone in low power mode) gets fewer pixels and keeps 3D', () => {
  assert.deepEqual(play(steady(1000 / 30, 60)).steps, ['less', 'less', 'less']);
});
test('21 or 15 frames a second gets the lowest quality and keeps 3D', () => {
  assert.deepEqual(play(steady(1000 / 21, 60)).steps, ['less', 'less', 'less']);
  for (const fps of [15, 11]) assert.deepEqual(play(steady(1000 / fps, 60)).steps, ['least'], `${fps} fps`);
});
test('a phone busy with something else for 5 s keeps 3D', () => {
  assert.deepEqual(play([...steady(400, 5), ...steady(1000 / 60, 60)]).steps, ['least']);
  assert.deepEqual(play([...steady(400, 5), ...steady(1000 / 60, 3), ...steady(400, 5), ...steady(1000 / 60, 60)]).steps, ['least']);
});
test('1 to 8 frames a second, with everything saved already, goes flat within 20 s, never before 6 s', () => {
  for (const fps of [1, 1.3, 3, 5, 8]) {
    const { steps, at } = play(steady(1000 / fps, 60));
    assert.deepEqual(steps, ['least', 'flat'], `${fps} fps`);
    assert.ok(at > 6 && at <= 20, `${fps} fps: ${at} s`);
  }
});
test('one hiccup among good frames changes nothing, wherever it falls and at any quality', () => {
  for (const quality of [1, .55]) for (const ms of [900, 5000]) for (let i = 0; i < 130; i++) {
    const gaps = steady(1000 / 60, 10); gaps.splice(i, 0, ms);
    assert.deepEqual(play(gaps, quality).steps, [], `${ms} ms at frame ${i}`);
  }
});
test('a pause is not counted, and starts the window anew', () => {
  assert.deepEqual(play([...steady(1000 / 60, 1), null, null, ...steady(1000 / 60, 10)]).steps, []);
  assert.deepEqual(play(Array(20).fill([700, 700, null]).flat()).steps, []); // never two seconds in a row to judge
});
test('drawing without a graphics chip is known by its name; a hidden name is not held against the phone', () => {
  for (const name of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))', 'llvmpipe (LLVM 15)', 'softpipe', 'Apple Software Renderer',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)']) assert.ok(World3D.isSoftware(name), name);
  for (const name of ['Adreno (TM) 610', 'Mali-G52', 'Apple GPU', 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', '', null, undefined]) assert.ok(!World3D.isSoftware(name), String(name));
});
