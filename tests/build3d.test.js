'use strict';
// When the 3D world is built, and what a tap on Main does before it is there: the whole main.js, with a stand-in for the page, for World3D and for time.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const pen = canvas => new Proxy({ canvas }, { set: (own, key, value) => (own[key] = value, true), get: (own, key) => key in own ? own[key] : key === 'measureText' ? () => ({ width: 9 }) : () => ({ addColorStop() {} }) });
function open({ pieces = 1e9, pieceMs = 8, can = true, hasDuel = false, tappedAt, hash = '' } = {}) { // hash: of a friend's link, opened with the real duel.js while the server is down
  const phone = { now: 1000, timers: [], parts: {}, heard: {}, builds: [], inits: 0, rounds: 0, left: pieces, hooks: null, counted: [], opened: [] };
  const listen = target => (type, run) => { (target[type] ??= []).push(run); };
  const make = (id = '') => {
    const heard = {}, words = { textContent: id === 'again' ? 'Main lagi' : 'Main' };
    const part = { id, hidden: ['result', 'people', 'board', 'chat', 'picture', 'exit', 'name'].includes(id), inert: false, style: {}, textContent: '', value: '', children: [], width: 360, height: 740, lastChild: words, heard,
      classList: { toggle() {}, add() {}, remove() {} }, addEventListener: listen(heard), setAttribute() {}, removeAttribute() {}, querySelectorAll: () => [], querySelector: () => make(), focus() {}, select() {}, setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 740 }), getContext() { return this.pen ??= pen(this); } };
    part.closest = () => phone.part({ play: 'start', again: 'result', 'people-go': 'people' }[id]);
    return part;
  };
  phone.part = id => { const part = phone.parts[id] ??= make(id); part.firstElementChild ??= make(); return part; };
  const setTimeout = (run, ms = 0) => { const timer = { run, at: phone.now + ms }; phone.timers.push(timer); return timer; };
  const page = vm.createContext({
    console: { info() {}, log() {}, warn() {}, error: console.error }, performance: { now: () => phone.now }, setTimeout, clearTimeout: timer => { phone.timers = phone.timers.filter(one => one !== timer); },
    count: name => phone.counted.push(name), countPlayer() {}, setInterval() {}, clearInterval() {}, requestAnimationFrame: run => setTimeout(() => run(phone.now), 16), navigator: {}, location: { search: '', hash: '', protocol: 'file:', pathname: '/' }, innerWidth: 360, innerHeight: 740, devicePixelRatio: 2,
    addEventListener: listen(phone.heard), Path2D: class { constructor() { return new Proxy({}, { get: () => () => {} }); } }, Image: class {}, URL, URLSearchParams,
    document: { getElementById: phone.part, createElement: () => make(), addEventListener: listen(phone.heard), visibilityState: 'visible', fonts: { load: () => new Promise(() => {}) }, documentElement: make(), body: make() },
  });
  page.window = page; page.mainTappedAt = tappedAt;
  page.World3D = phone.World3D = {
    ready: false, hasScene: false, isAway: false, forced: () => false, mayBuild: () => can, newRound() { phone.rounds++; }, comeBack() {}, resize() {}, setLook() {}, setRivalLook() {}, lampView: () => null, photo: () => null, render() {},
    init() { phone.inits++; return this.ready = can; },
    buildSome() { phone.builds.push(vm.runInContext('mode', page)); phone.now += pieceMs; return this.ready = --phone.left <= 0; },
  };
  if (hasDuel) page.Duel = { start: hooks => { phone.hooks = hooks; }, hasLink: () => false, choose: () => true, leave() {}, newCode: () => 'abcdef0000', seedOf: () => 7, record() {}, isAvailable: () => false };
  if (hash) {
    Object.assign(page.location, { hash, protocol: 'https:' });
    Object.assign(page, { crypto, AbortController, fetch: async () => { throw new Error('down'); }, history: { replaceState() { page.location.hash = ''; } }, open: to => { phone.opened.push(to); return {}; } });
  }
  for (const name of ['rules', 'words', 'results', 'rival', ...(hash ? ['duel'] : []), 'collection', 'share', 'drawings', 'art', 'scene', 'kept-result', 'hints', 'main']) vm.runInContext(read(`src/${name}.js`), page, { filename: name });
  phone.run = code => vm.runInContext(code, page);
  phone.tap = id => { for (const run of phone.part(id).heard.click) run({ detail: 1, preventDefault() {}, stopImmediatePropagation() {} }); };
  phone.pass = ms => { // time goes on, with every timer and frame in it
    const end = phone.now + ms;
    for (;;) {
      const next = phone.timers.reduce((first, one) => (one.at <= end && (!first || one.at < first.at) ? one : first), null);
      if (!next) break;
      phone.timers.splice(phone.timers.indexOf(next), 1); phone.now = Math.max(phone.now, next.at); next.run();
    }
    phone.now = Math.max(phone.now, end);
  };
  phone.mode = () => phone.run('mode');
  phone.finish = () => { phone.run('game.over = true; game.endReason = "party"; showResult();'); };
  return phone;
}

test('Main tapped before 3D is ready: the button answers at once, the round runs flat within 2 s, and init() is never called', () => {
  const phone = open(); phone.pass(300);
  assert.ok(phone.builds.length > 5); assert.equal(phone.mode(), 'start');
  phone.tap('play');
  assert.equal(phone.part('play').lastChild.textContent, 'Sebentar...'); assert.equal(phone.part('start').inert, true);
  phone.pass(1900); assert.equal(phone.mode(), 'start');
  phone.pass(120); assert.equal(phone.mode(), 'play');
  assert.equal(phone.part('play').lastChild.textContent, 'Main'); assert.equal(phone.part('start').inert, false);
  phone.pass(3000); assert.ok(phone.run('game.time') > 2); // the round goes on
  assert.equal(phone.World3D.ready, false); assert.equal(phone.inits, 0);
});
test('building stops in the round, and goes on at the result and in the lobby; 3D never comes in the middle of a round', async () => {
  const phone = open({ pieces: 600 }); phone.pass(300); phone.tap('play'); phone.pass(2050);
  assert.equal(phone.mode(), 'play');
  const before = phone.builds.length, left = phone.left;
  phone.pass(5000); phone.run('start3d()'); phone.run('comeBack()'); phone.pass(5000); // world3d.js's own timer, and the page seen again
  assert.equal(phone.builds.length, before); assert.equal(phone.left, left); assert.ok(left > 0); assert.ok(!phone.builds.includes('play'));
  phone.finish();
  for (let i = 0; i < 40; i++) { phone.pass(50); await new Promise(setImmediate); } // its picture is made first
  assert.equal(phone.builds.at(-1), 'end'); assert.ok(phone.left < left); assert.ok(phone.left > 0);
  phone.run('leaveToStart()'); phone.pass(20000);
  assert.equal(phone.World3D.ready, true); assert.equal(phone.builds.at(-1), 'start'); assert.equal(phone.inits, 0);
  phone.tap('play'); assert.equal(phone.mode(), 'play'); // now at once, in 3D
});
test('a round left for the lobby: what is missing is built there', () => {
  const phone = open({ pieces: 400 }); phone.tap('play'); phone.pass(2100); assert.equal(phone.mode(), 'play');
  const before = phone.builds.length; phone.pass(1000); assert.equal(phone.builds.length, before);
  phone.run('leaveToStart()'); phone.pass(10000); assert.equal(phone.World3D.ready, true); assert.ok(!phone.builds.includes('play'));
});
test('3D ready while the tap waits: the round begins right then, in 3D; and a double tap is one round', () => {
  const phone = open({ pieces: 60 }); phone.run('{ const first = startRound; startRound = given => { globalThis.started = (globalThis.started || 0) + 1; first(given); }; }');
  phone.pass(100); phone.tap('play'); phone.tap('play'); phone.pass(1000);
  assert.equal(phone.mode(), 'play'); assert.equal(phone.World3D.ready, true);
  phone.pass(5000); assert.equal(phone.run('started'), 1);
});
test('the long last pieces are not begun when the wait is nearly over', () => {
  const phone = open(); phone.pass(300); phone.tap('play'); phone.pass(900); phone.World3D.hasScene = true; phone.pass(30);
  assert.equal(phone.mode(), 'play');
});
test('a tap kept while the scripts still loaded counts from then: 2 s in all', () => {
  const phone = open({ tappedAt: 1000 }); phone.pass(1500); phone.tap('play'); assert.equal(phone.mode(), 'start');
  phone.pass(550); assert.equal(phone.mode(), 'play');
});
test('a phone that gets no 3D waits for nothing', () => {
  const phone = open({ can: false }); phone.pass(300); phone.tap('play');
  assert.equal(phone.mode(), 'play'); assert.equal(phone.builds.length, 0); assert.equal(phone.inits, 0);
});
test('against a person the round starts at once; against the bot it may wait; a match that begins meanwhile takes its place', () => {
  const match = code => ({ code, rival: null, buffet: 2 });
  const duel = open({ hasDuel: true }); duel.pass(300); duel.hooks.play(match('abcdef1111')); assert.equal(duel.mode(), 'play'); assert.equal(duel.run('game.code'), 'abcdef1111');
  const bot = open({ hasDuel: true }); bot.pass(300); bot.hooks.play(match(null)); assert.equal(bot.mode(), 'start');
  assert.equal(bot.hooks.canAsk(), false); // no question comes up now
  bot.hooks.play(match('abcdef2222')); assert.equal(bot.mode(), 'play');
  bot.pass(4000); assert.equal(bot.run('game.code'), 'abcdef2222'); assert.ok(bot.run('game.time') > 3);
});
test('a friend\'s link: the wait is on its own button, and ends with its card', () => {
  const phone = open({ hasDuel: true }); phone.pass(300); phone.part('people').hidden = false;
  let begun = 0; phone.hooks.whenBuilt(() => begun++);
  assert.equal(phone.part('people-go').lastChild.textContent, 'Sebentar...'); assert.equal(phone.part('play').lastChild.textContent, 'Main');
  phone.pass(2100); assert.equal(begun, 1);
  phone.hooks.whenBuilt(() => begun++); phone.hooks.closed(); phone.pass(3000); assert.equal(begun, 1); assert.equal(phone.part('people').inert, false);
});
test('the page out of sight: nothing is built; who tapped Main and left finds the round standing still', () => {
  const phone = open(); phone.pass(300); phone.run('document.visibilityState = "hidden"'); const before = phone.builds.length;
  phone.pass(5000); assert.equal(phone.builds.length, before);
  phone.run('document.visibilityState = "visible"'); phone.pass(600); assert.ok(phone.builds.length > before);
  phone.tap('play'); phone.run('leavePage()'); phone.pass(2100); assert.equal(phone.mode(), 'play'); assert.equal(phone.run('paused'), true);
});
test('startRound() builds nothing by itself', () => {
  const main = read('src/main.js'), round = main.slice(main.indexOf('function startRound('), main.indexOf('// May a small question'));
  assert.doesNotMatch(round, /start3d|init\(/); assert.equal([...main.matchAll(/World3D\.init\(/g)].length, 1); // only ?3d
});

// ----- a brand-new phone that opens a friend's challenge: nothing kept, 3D not built, the server down -----
const CHALLENGE = '#m=abcdefghij&b=2&s=500&g=0&n=Sari';
const only = (phone, name) => phone.counted.filter(one => one === name).length;
function endWith(phone, score) { phone.run(`game.score = ${score}`); phone.finish(); }
const friendsRound = phone => phone.run('[game.code, game.buffet, rival.remote, rival.name, rival.other.score].join()');
function challenged(options) {
  const phone = open({ hash: CHALLENGE, ...options }); phone.pass(300);
  assert.equal(phone.part('people').hidden, false); assert.match(phone.part('people-note').textContent, /^Sari dapet 500\./);
  return phone;
}

test('a friend\'s challenge on a new phone without 3D yet: "Sebentar...", then the friend\'s round, flat, counted once', () => {
  const phone = challenged(); phone.tap('people-go'); phone.tap('people-go');
  assert.equal(phone.part('people-go').lastChild.textContent, 'Sebentar...'); assert.equal(phone.mode(), 'start'); assert.equal(only(phone, 'friend'), 0);
  phone.pass(2100);
  assert.equal(phone.mode(), 'play'); assert.equal(phone.World3D.ready, false);
  assert.equal(friendsRound(phone), 'abcdefghij,2,true,Sari,500');
  phone.pass(3000); assert.deepEqual([only(phone, 'friend'), only(phone, 'friendDone')], [1, 0]);
  endWith(phone, 120); phone.pass(3000); assert.deepEqual([only(phone, 'friend'), only(phone, 'friendDone')], [1, 1]);
});
test('a friend\'s challenge whose 3D gets ready while it waits: the same round in 3D, counted once; also where there is no 3D', () => {
  for (const options of [{ pieces: 60 }, { can: false }]) {
    const phone = challenged(options); phone.tap('people-go'); phone.pass(1500);
    assert.equal(phone.mode(), 'play'); assert.equal(phone.World3D.ready, options.can !== false);
    assert.equal(friendsRound(phone), 'abcdefghij,2,true,Sari,500');
    endWith(phone, 900); phone.pass(3000); assert.deepEqual([only(phone, 'friend'), only(phone, 'friendDone')], [1, 1]);
  }
});
test('the challenge closed while it waits for 3D: no round, and nothing counted', () => {
  const phone = challenged(); phone.tap('people-go'); phone.pass(500); phone.tap('people-close'); phone.pass(3000);
  assert.equal(phone.mode(), 'start'); assert.deepEqual([only(phone, 'friend'), only(phone, 'friendDone')], [0, 0]);
});
test('Main lagi after losing to a friend: the same dishes again, also while 3D is still being built; after winning "Lawan siapa?"', async () => {
  const phone = challenged(); phone.tap('people-go'); phone.pass(2100); endWith(phone, 120);
  for (let i = 0; i < 40; i++) { phone.pass(50); await new Promise(setImmediate); } // its picture first, then the building goes on
  assert.equal(phone.builds.at(-1), 'end');
  phone.tap('again'); assert.equal(phone.part('people').hidden, false); assert.equal(phone.part('people-go').hidden, false); assert.equal(phone.part('people-choose').hidden, true);
  phone.tap('people-go'); assert.equal(phone.part('people-go').lastChild.textContent, 'Sebentar...'); phone.pass(2100);
  assert.equal(phone.mode(), 'play'); assert.equal(friendsRound(phone), 'abcdefghij,2,true,Sari,500');
  endWith(phone, 900); assert.deepEqual([only(phone, 'friend'), only(phone, 'friendDone'), only(phone, 'finished')], [1, 1, 2]); // the second try is no new friend
  phone.tap('again'); assert.equal(phone.part('people-choose').hidden, false); assert.equal(phone.part('people-go').hidden, true);
});
test('every link given away opens gaming.men/piring: the message, the copied link and the one from the lobby', () => {
  const phone = challenged({ can: false }); phone.tap('people-go'); endWith(phone, 900);
  const message = phone.run('resultMessage(game)'), link = message.split('\n').at(-1);
  assert.match(message, /900 lawan 500\. Menang! Bales ya/); assert.match(link, /^https:\/\/gaming\.men\/piring#m=abcdef[0-9a-z]{4}&b=2&s=900&/); assert.equal(phone.run('resultLink()'), link);
  phone.tap('again'); phone.tap('ask-whatsapp');
  assert.match(decodeURIComponent(phone.opened[0]), /https:\/\/gaming\.men\/piring#m=/); assert.equal(only(phone, 'ask'), 1);
  assert.doesNotMatch(message + phone.opened[0], /admuiux/);
});
test('the bot that stands in for a friend who is not there: a win over it is not told as a win over the friend', () => {
  const phone = open({ hash: '#m=abcdefghij&b=2&g=0&n=Sari', can: false }); phone.pass(300); phone.tap('people-go');
  assert.equal(phone.run('game.code'), 'abcdefghij'); assert.ok(!phone.run('rival.remote'));
  endWith(phone, 9000); assert.doesNotMatch(phone.run('resultMessage(game)'), /Menang/); assert.equal(only(phone, 'friendDone'), 1);
});
test('"Tantang teman" after a friend\'s round sends the same round with the new score: by the share menu, with and without the picture, and by the copied link', async () => {
  const settle = async phone => { for (let i = 0; i < 50; i++) { phone.pass(50); await new Promise(setImmediate); } };
  const isSameRound = (link, score) => assert.match(link, new RegExp(`^https://gaming\\.men/piring#m=abcdef[0-9a-z]{4}&b=2&s=${score}&`));
  for (const [score, told] of [[900, /900 lawan 500\. Menang! Bales ya/], [120, /Lauknya sama, bisa ngalahin\?/]]) for (const way of ['picture', 'text', 'copy']) {
    const phone = challenged({ can: false }), shared = [], copied = [], nav = phone.run('navigator');
    nav.clipboard = { writeText: async text => { copied.push(text); } };
    if (way !== 'copy') nav.share = async what => { shared.push(what); };
    if (way === 'picture') { // the real sender, with a picture that needs no canvas
      nav.canShare = () => true; phone.run(read('src/share-card.js'));
      phone.run('ShareCard.makePicture = async () => ({}); globalThis.PiringCard = { options: () => ({}) };');
    }
    phone.tap('people-go'); endWith(phone, score); await settle(phone);
    phone.tap('send'); await settle(phone);
    const message = way === 'copy' ? new URL(phone.opened[0]).searchParams.get('text') : shared[0].text, link = message.split('\n').at(-1);
    assert.match(message, told, way); isSameRound(link, score);
    assert.deepEqual(copied, way === 'copy' ? [link] : []); assert.equal(shared.length, way === 'copy' ? 0 : 1);
    assert.equal(!!shared[0]?.files, way === 'picture'); assert.equal(only(phone, 'send'), 1); assert.equal(only(phone, 'copy'), 0);
  }
});
