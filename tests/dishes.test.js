'use strict';
// Every dish of the rules has all it needs: a flat drawing, a 3D model, a name, a title and its place on the pile.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

// A canvas that draws nothing.
const context = () => new Proxy({}, { get: (own, name) => own[name] ?? (() => ({ addColorStop() {} })), set: (own, name, value) => { own[name] = value; return true; } });
const canvas = () => ({ width: 1, height: 1, getContext: context });
const page = vm.createContext({ AbortController, performance, setTimeout, console, Path2D: class { ellipse() {} roundRect() {} moveTo() {} quadraticCurveTo() {} },
  Image: class {}, document: { createElement: canvas } });
page.window = page.self = page;
for (const name of ['vendor/three.min', 'src/rules', 'src/words', 'src/results', 'src/drawings', 'src/food3d']) vm.runInContext(read(`${name}.js`), page, { filename: name });
const inPage = code => vm.runInContext(code, page), DISHES = inPage('TUNING.dishes'), KINDS = Object.keys(DISHES);

test('each dish has a name, a title, a flat drawing and a width to rest on', () => {
  const rest = read('src/scene.js').match(/REST_HALF_WIDTH = \{[^}]+\}/)[0], yaw = read('src/world3d.js').match(/const YAW = \{[^}]+\}/)[0];
  const titles = new Set(inPage('TITLES').map(entry => entry.dish)), names = inPage('WORDS.dishNames');
  for (const kind of KINDS) {
    assert.ok(names[kind] && titles.has(kind), kind);
    inPage(`ART.dishes.${kind}`)(context());
    for (const table of [rest, yaw]) assert.match(table, new RegExp(`\\b${kind}: [\\d.]+`));
  }
  assert.equal(new Set(Object.values(names)).size, KINDS.length);
});

test('each dish has a 3D model that stands on the ground, is about as high as the rules say, and light enough for a phone', () => {
  const made = inPage('Food3D.makeDishes()');
  assert.deepEqual(Object.keys(made).sort(), [...KINDS].sort());
  for (const kind of KINDS) {
    const { geometry } = made[kind]; geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox, { height, halfWidth } = DISHES[kind];
    assert.ok(min.y > -6 && min.y < 2, `${kind} stands at ${min.y}`);
    assert.ok(max.y >= height && max.y < height + 13, `${kind} is ${max.y} high, the rules say ${height}`);
    assert.ok(Math.max(-min.x, max.x) < halfWidth + 12, `${kind} is ${min.x} to ${max.x} wide`);
    assert.ok(geometry.attributes.position.count / 3 < 24000, `${kind}: ${geometry.attributes.position.count / 3} triangles`);
  }
  const shared = KINDS.slice(11).map(kind => made[kind].material.map);
  assert.ok(shared.every(map => map === shared[0]), 'the newer dishes share one set of textures');
});

test('a part is scaled, turned and moved as three.js does it, and a dish has the bounding sphere of three.js', () => {
  const { most, radius, center } = inPage(`(() => {
    const T = THREE, size = [10, .8, 5], turn = [.3, -.6, 1.2], at = [14, 19.5, -2], shape = () => new T.SphereGeometry(1, 10, 6).toNonIndexed();
    const ours = Food3D.merge([Food3D.part(shape(), { region: [0, 0, 1, 1], size, turn, at })]);
    const theirs = shape().scale(...size).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn))).translate(...at);
    theirs.computeBoundingSphere();
    const off = name => ours.attributes[name].array.reduce((most, v, i) => Math.max(most, Math.abs(v - theirs.attributes[name].array[i])), 0);
    const a = ours.boundingSphere, b = theirs.boundingSphere;
    return { most: Math.max(off('position'), off('normal')), radius: Math.abs(a.radius - b.radius), center: a.center.distanceTo(b.center) };
  })()`);
  assert.ok(most < 1e-4, `a point or normal is ${most} off`);
  assert.ok(radius < 1e-3 && center < 1e-3, `the sphere is ${center} and ${radius} off`);
});
