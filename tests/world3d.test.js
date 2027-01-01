'use strict';
// 3D goes and comes back: the real three.js, dishes and scene, with a stand-in for the renderer, as Node has no WebGL.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const three = new vm.Script(read('vendor/three.min.js'), { filename: 'three.min.js' });

const pen = () => new Proxy({}, { set: (o, k, value) => (o[k] = value, true), get: (o, k) => k in o ? o[k] : k === 'measureText' ? () => ({ width: 9 })
  : k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w || a) * (h || b) * 4) }) : () => ({ addColorStop() {} }) });

function open({ graphics = 'Adreno (TM) 610', hasRealDishes = false, search = '' } = {}) {
  const phone = { graphics, now: 0, timers: [], removed: [], renderers: [], breaks: null, starts: 0, told: [] };
  const canvas = () => ({
    width: 1, height: 1, style: {}, listeners: {},
    addEventListener(type, listener) { this.listeners[type] = listener; }, removeEventListener() {},
    cloneNode: canvas, replaceWith(next) { phone.world = next; },
    getContext(type, options = {}) {
      if (type === '2d') return this.pen ??= Object.assign(pen(), { canvas: this });
      if (!phone.graphics || options.failIfMajorPerformanceCaveat && phone.hasCaveat) return null;
      return { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1, loseContext() {} }), getParameter: () => phone.graphics };
    },
  });
  phone.world = canvas();
  const page = vm.createContext({
    console: { info: (text, error) => phone.told.push(`${text} ${error && String(error.stack).slice(0, 900)}`), warn() {}, log() {}, error() {} }, performance: { now: () => phone.now }, AbortController, navigator: {}, self: {}, location: { search },
    document: { createElement: canvas, createElementNS: canvas, getElementById: () => phone.world, visibilityState: 'visible', body: { append: panel => { phone.panel = panel; } } },
    sessionStorage: { removeItem: key => phone.removed.push(key), getItem: () => phone.kept ?? null, setItem(key, value) { if (!search.includes('why')) throw new Error('nothing is stored'); phone.kept = value; } },
    Path2D: function () { return new Proxy({}, { get: () => () => {} }); },
    setTimeout: run => phone.timers.push(run), clearTimeout() {}, devicePixelRatio: 2, phone,
  });
  page.window = page;
  three.runInContext(page, { displayErrors: false });
  vm.runInContext(`{
    const real = window.THREE;
    class WebGLRenderer {
      constructor({ canvas }) {
        if (phone.breaks === 'renderer') throw new Error('no context');
        Object.assign(this, { domElement: canvas, shadowMap: {}, isLost: false }); phone.renderers.push(this);
      }
      getContext() { return { isContextLost: () => this.isLost }; }
      setPixelRatio() {} setSize() {} setRenderTarget() {} setClearColor() {} clear() {} dispose() {}
      compile() { if (phone.breaks === 'compile') throw new Error('no shader'); }
      render() { if (phone.breaks === 'render') throw new Error('no frame'); }
      forceContextLoss() { this.isLost = true; const lost = this.domElement.listeners.webglcontextlost; lost({ target: this.domElement, preventDefault() {} }); }
    }
    class PMREMGenerator { fromScene() { return { texture: new real.CanvasTexture(document.createElement("canvas")) }; } dispose() {} }
    window.THREE = { ...real, WebGLRenderer, PMREMGenerator };
  }`, page);
  for (const name of ['card-art', 'rules', 'words', 'results', 'drawings', 'art', 'rival', 'food3d', 'set3d', 'scene']) vm.runInContext(read(`src/${name}.js`), page, { filename: name });
  if (!hasRealDishes) vm.runInContext(`{ // painting them takes seconds: once is enough
    Food3D.makeDishes = () => Object.fromEntries(Object.keys(TUNING.dishes).map(kind => [kind, { geometry: new THREE.PlaneGeometry(1, 1), material: new THREE.MeshStandardMaterial() }]));
  }`, page);
  // what world3d.js takes from main.js
  vm.runInContext(`mode = 'play'; let endedAt = 0;
    const standsStill = () => false, forgetStill = () => {}; Object.assign(camera, { width: 360, height: 740, unit: 1, x: 0, y: 0 });
    const start3d = () => { phone.starts++; World3D.init(); };`, page);
  vm.runInContext(read('src/world3d.js'), page, { filename: 'world3d.js' });
  phone.page = page; phone.World3D = vm.runInContext('World3D', page);
  phone.wait = () => { for (const run of phone.timers.splice(0)) run(); }; // whatever was set to happen later happens
  phone.lose = () => { phone.renderers.at(-1).isLost = true; phone.world.listeners.webglcontextlost({ target: phone.world, preventDefault() { phone.prevented = true; } }); };
  phone.play = (ms, seconds) => { for (let i = 0; i < seconds * 1000 / ms && phone.World3D.ready; i++) { phone.now += ms; phone.World3D.render(); } assert.ok(!phone.told.length, phone.told.join()); };
  return phone;
}

test('a good phone gets 3D and draws; the old "this tab is flat" is thrown away', () => {
  const phone = open({ hasRealDishes: true });
  assert.deepEqual(phone.removed, ['piring-kondangan.flat']);
  assert.equal(phone.World3D.init(), true, phone.told.join());
  phone.play(16, 5);
  assert.equal(phone.World3D.ready, true); assert.equal(phone.World3D.quality, 1);
});
test('lost graphics: flat at once, then 3D again on a new canvas', () => {
  const phone = open(); phone.World3D.init();
  const first = phone.world;
  phone.lose();
  assert.equal(phone.World3D.ready, false); assert.equal(phone.prevented, true); assert.equal(first.style.display, 'none');
  phone.wait();
  assert.equal(phone.World3D.ready, true); assert.notEqual(phone.world, first); assert.equal(phone.world.style.display, '');
  assert.equal(phone.renderers.length, 2);
  phone.play(16, 1);
  assert.equal(phone.World3D.ready, true);
});
test('no graphics for a moment, as after the camera: asked again later, and when the page is seen', () => {
  const phone = open({ graphics: null });
  assert.equal(phone.World3D.init(), false); assert.equal(phone.World3D.isAway, true);
  for (let i = 0; i < 20; i++) phone.wait();
  assert.equal(phone.starts, 20); assert.equal(phone.World3D.ready, false); // the camera may be open for long
  phone.graphics = 'Apple GPU'; phone.wait();
  assert.equal(phone.World3D.ready, true); assert.equal(phone.World3D.isAway, false);
});
test('graphics lost without a word from the browser are seen with the next frame', () => {
  const phone = open(); phone.World3D.init();
  phone.renderers[0].isLost = true; phone.World3D.render();
  assert.equal(phone.World3D.ready, false); phone.wait(); assert.equal(phone.World3D.ready, true);
});
test('coming back to the page brings 3D back, however often it was lost', () => {
  const phone = open(); phone.World3D.init();
  for (let i = 0; i < 12; i++) { phone.lose(); phone.timers.length = 0; phone.World3D.comeBack(); assert.equal(phone.World3D.ready, true, `time ${i}`); }
});
test('a round left, and a result that came back, do not leave the lobby flat', () => {
  const main = read('src/main.js'), leave = main.slice(main.indexOf('function leaveToStart'), main.indexOf("element('exit').addEventListener"));
  assert.match(leave, /!in3d\(\)\) \{ World3D\.newRound\(\); setTimeout\(start3d/);
  assert.match(main, /prepareResultPicture\(\)\.then\([^\n]*!in3d\(\)\) \{ World3D\.newRound\(\); start3d\(\)/);
  for (const event of ['pageshow', 'focus']) assert.ok(main.includes(`window.addEventListener('${event}', comeBack)`));
});
test('?why tells on the screen what happened; without it nothing is shown or kept', () => {
  const phone = open({ search: '?why' }); phone.World3D.init(); phone.lose();
  assert.match(phone.panel.textContent, /page opened\n.*3D on in \d+ ms, Adreno.*\n.*graphics lost/); assert.ok(phone.kept);
  const plain = open(); plain.World3D.init(); plain.lose(); assert.equal(plain.panel, undefined);
});
test('a real chip the browser calls slow gets 3D; a processor that draws does not, and is not asked again', () => {
  const slow = open(); slow.hasCaveat = true;
  assert.equal(slow.World3D.init(), true);
  const hidden = open({ graphics: ' ' }); hidden.hasCaveat = true; // a name that says nothing
  assert.equal(hidden.World3D.init(), true);
  const software = open({ graphics: 'SwiftShader' });
  assert.equal(software.World3D.init(), false); assert.equal(software.World3D.isAway, false); assert.equal(software.timers.length, 0);
});
test('an error while building or drawing never stops the game: flat, then 3D again', () => {
  for (const breaks of ['renderer', 'compile', 'render']) {
    const phone = open(); phone.breaks = breaks;
    phone.World3D.init(); phone.World3D.render();
    assert.equal(phone.World3D.ready, false, breaks);
    phone.breaks = null; phone.wait();
    assert.equal(phone.World3D.ready, true, breaks);
  }
});
test('far too slow: flat for this round only; after two such rounds this page stays flat', () => {
  const phone = open(); phone.World3D.init();
  phone.play(300, 60);
  assert.equal(phone.World3D.ready, false);
  assert.equal(phone.World3D.init(), false); // still this round
  phone.World3D.newRound(); assert.equal(phone.World3D.init(), true);
  assert.equal(phone.World3D.quality, .55);
  phone.play(300, 60); phone.World3D.newRound();
  assert.equal(phone.World3D.init(), false);
});
test('the photo for the picture is made of any round, and leaves the round as it was', () => {
  const phone = open(); phone.World3D.init(); phone.play(16, 1);
  const run = code => vm.runInContext(code, phone.page), seen = () => { const list = []; phone.renderers[0].fg.traverse(o => list.push(o.visible)); return list.join(); };
  phone.renderers[0].render = function (scene) { if (scene.children.length > 3) this.fg = scene; };
  phone.World3D.render(); const before = seen();
  for (const n of [0, 1, 4, 60, 120]) for (const end of ['party', 'caught', 'toppled']) {
    phone.page.round = { endReason: end, lean: .5, pile: Array.from({ length: n }, (_, i) => ({ kind: 'nasi', x: i % 3 * 5, bottom: i * 20, tilt: 0 })), height: n * 20 };
    assert.ok(run('World3D.photo(round, 1080, 1350, PiringCard)'), `${n} ${end}: ${phone.told.join()}`); assert.equal(seen(), before, `${n} ${end}`);
  }
});
test('one slow moment costs quality only, and a new round gives some back, with the shadows', () => {
  const phone = open(); phone.World3D.init();
  phone.play(200, 3); phone.play(16, 10);
  assert.equal(phone.World3D.quality, .55); assert.equal(phone.World3D.renderer.shadowMap.autoUpdate, false);
  phone.World3D.newRound();
  assert.ok(phone.World3D.quality > .69 && phone.World3D.quality < .71); assert.equal(phone.World3D.renderer.shadowMap.autoUpdate, true);
});

// ----- built a little at a time -----
const buildAll = (phone, most = 500) => { let turns = 1; while (!phone.World3D.buildSome(0)) assert.ok(turns++ < most, 'it never ends'); return turns; }; // 0 ms: one piece a turn
// Every object of the scenes that are drawn, with its kind, size and place.
function objects(phone) {
  const scenes = new Set(), renderer = phone.renderers.at(-1); renderer.render = scene => scenes.add(scene);
  phone.World3D.render();
  const list = []; for (const scene of scenes) scene.traverse(o => list.push([o.type, o.visible, o.geometry?.attributes.position.count, ...o.position].join()));
  return list;
}
let inOneGo = null;
const wholeScene = () => { if (!inOneGo) { const whole = open(); assert.equal(whole.World3D.init(), true, whole.told.join()); inOneGo = objects(whole); } return inOneGo; }; // made once
test('built in small pieces it is the same scene as in one go, and ready only at the very end', () => {
  const stepped = open(), { World3D } = stepped;
  for (let i = 0; i < 20; i++) { assert.equal(World3D.buildSome(0), false); assert.equal(World3D.ready, false); }
  assert.equal(stepped.renderers.length, 0); // the scene first
  assert.ok(buildAll(stepped) > 50); assert.equal(World3D.ready, true); assert.equal(stepped.renderers.length, 1);
  const all = wholeScene(); assert.ok(all.length > 100); assert.deepEqual(objects(stepped), all);
  assert.equal(World3D.buildSome(0), true); assert.equal(stepped.renderers.length, 1); // nothing is left to do
});
test('the time given is kept, and the renderer and the warming up have a turn each', () => {
  const phone = open(); let now = 0;
  Object.defineProperty(phone, 'now', { get: () => now += 3 }); // each look at the clock takes 3 ms: two or three pieces in 8 ms
  let turns = 1; while (!phone.World3D.hasScene) { assert.equal(phone.World3D.buildSome(), false); turns++; }
  assert.ok(turns > 20); assert.equal(phone.renderers.length, 0);
  assert.equal(phone.World3D.buildSome(), false); assert.equal(phone.renderers.length, 1); assert.equal(phone.World3D.ready, false);
  assert.equal(phone.World3D.buildSome(), true); assert.equal(phone.World3D.ready, true);
});
test('init() uses up what is left of a scene begun in pieces', () => {
  const phone = open(); for (let i = 0; i < 30; i++) phone.World3D.buildSome(0);
  assert.equal(phone.World3D.init(), true); assert.deepEqual(objects(phone), wholeScene());
});
test('graphics lost in the middle of the building, or a piece that breaks: later again, and nothing is there twice', () => {
  const all = wholeScene();
  for (const breaks of ['told', 'silent', 'piece']) {
    const phone = open(), { World3D } = phone;
    if (breaks === 'piece') {
      vm.runInContext('{ const { arm } = Food3D; let times = 0; Food3D.arm = () => { if (!times++) throw new Error("no memory"); return arm(); }; }', phone.page);
      while (!World3D.buildSome(0));
    } else {
      while (!phone.renderers.length) assert.equal(World3D.buildSome(0), false); // the renderer is there, not yet warm
      if (breaks === 'told') phone.lose(); else phone.renderers[0].isLost = true;
      assert.equal(World3D.buildSome(0), true, breaks); // the one who builds lets go: a timer tries again
    }
    assert.equal(World3D.ready, false, breaks); assert.equal(World3D.isAway, true, breaks);
    phone.wait(); assert.equal(World3D.ready, true, breaks);
    assert.deepEqual(objects(phone), all, breaks);
  }
});
test('a phone that draws by its processor, or has no graphics, has nothing to build', () => {
  for (const graphics of ['SwiftShader', null]) {
    const { World3D } = open({ graphics });
    assert.equal(World3D.mayBuild(), false); assert.equal(World3D.buildSome(0), true); assert.equal(World3D.ready, false); assert.equal(World3D.hasScene, false);
  }
});
