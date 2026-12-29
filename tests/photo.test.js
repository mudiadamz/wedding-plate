'use strict';
// The player's own photo (src/photo.js): how it is made and kept, what happens when it cannot be, and that it never goes to anybody.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), html = read('index.html');
const KEY = 'piring-kondangan.photo', SMALL = 'data:image/jpeg;base64,' + 'QUJD'.repeat(400);
const settle = () => new Promise(done => setTimeout(done, 20));

// files: what the browser can read, by name -> [width, height]; storage: 'works' | 'full' | 'blocked'
function open({ storage = 'works', store = new Map(), files = { 'tall.jpg': [3000, 4000], 'huge.jpg': [16000, 12000], 'small.png': [40, 90] }, result = SMALL } = {}) {
  const parts = {}, drawn = [], painted = [], sent = [], addresses = new Map(), blocked = () => { throw new Error('SecurityError'); };
  const make = id => ({ id, hidden: new RegExp(`id="${id}"[^>]* hidden`).test(html), inert: false, value: '', textContent: '', dataset: {}, children: [], heard: {}, attributes: {}, firstElementChild: {}, clicks: 0,
    setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, run) { this.heard[type] = run; }, append(...all) { this.children.push(...all); }, replaceChildren(...all) { this.children = all; },
    querySelectorAll: () => [], focus() {}, blur() {}, select() {}, click() { this.clicks++; } });
  const part = id => (parts[id] ??= make(id));
  const pen = canvas => ({ fillRect() {}, drawImage: (...all) => drawn.push([...all.slice(1), canvas.width]) });
  const page = vm.createContext({ crypto, URLSearchParams, AbortController, console: { info() {} }, setTimeout: (run, ms) => setTimeout(run, ms).unref(), clearTimeout, Path2D: function () { return new Proxy({}, { get: () => () => {} }); },
    URL: { createObjectURL: file => { const address = `blob:${file.name}`; addresses.set(address, file); return address; }, revokeObjectURL: address => addresses.delete(address) },
    Image: function () { Object.defineProperty(this, 'src', { get: () => this.address, set: address => { this.address = address;
      const size = address.startsWith('data:') ? address === result && [256, 256] : files[address.slice(5)];
      setTimeout(() => { if (size) { [this.naturalWidth, this.naturalHeight] = size; this.onload(); } else this.onerror(); }, 1); } }); },
    localStorage: storage === 'blocked' ? { getItem: blocked, setItem: blocked, removeItem: blocked }
      : { getItem: key => store.get(key) ?? null, setItem: (key, value) => { if (storage === 'full' && key === KEY) throw new Error('QuotaExceededError'); store.set(key, value); }, removeItem: key => store.delete(key) },
    location: { protocol: 'https:', hash: '', pathname: '/', search: '' }, navigator: {}, history: { replaceState() {} }, window: { addEventListener() {}, open: () => ({}) },
    document: { visibilityState: 'visible', getElementById: part, createElement: tag => tag === 'canvas' ? { getContext() { return pen(this); }, toDataURL: () => result, dataset: {}, setAttribute() {} } : make(tag), createElementNS: (space, tag) => make(tag) },
    fetch: async (to, options) => { sent.push({ to, body: options.body || '' }); return { ok: true, status: 200, json: async () => ({ today: { top: [{ name: 'Sari', look: 'cewek', score: 9 }], mine: { rank: 1, name: 'Sari', look: 'cewek', score: 9 } }, all: { top: [], mine: null }, messages: [], room: 'abcdefghij', seat: 'a', other: null }) }; },
    sprites: new Map(), forgetStill() {}, loadFaces() {}, paintPictures() { painted.push(1); }, paintFace: (canvas, mood, who) => painted.push(who),
    game: null, look: "cewek", playerName: 'Sari', nameIsOwn: () => true, cleanName: String, GAME_LINK: 'https://x.example' });
  for (const name of ['rules', 'words', 'results', 'rival', 'drawings', 'photo', 'duel', 'leaderboard', 'chat']) vm.runInContext(read(`src/${name}.js`), page, { filename: `${name}.js` });
  vm.runInContext(read('src/scene.js').match(/const ownFace = .*/)[0], page);
  const run = code => vm.runInContext(code, page), photo = run('Photo'); photo.start();
  const pick = async file => { part('photo-note').hidden = true; part('photo-file').heard.change({ target: Object.assign(part('photo-file'), { files: [{ size: 1000, type: 'image/jpeg', ...file }] }) }); for (let i = 0; i < 400 && part('photo-note').hidden; i++) await new Promise(done => setTimeout(done, 5)); };
  return { page, part, store, drawn, painted, sent, addresses, photo, run, pick, face: () => run('ownFace()'), note: () => (part('photo-note').hidden ? null : part('photo-note').textContent), words: run('WORDS.photo') };
}

test('a photo is cut to the square in its middle, made small, kept on the phone, and is the own face from then on', async () => {
  const a = open(); assert.deepEqual([a.part('photo').hidden, a.face()], [false, 'cewek']);
  a.part('photo').heard.click(); assert.equal(a.part('photo-file').clicks, 1);
  await a.pick({ name: 'tall.jpg' });
  assert.deepEqual(a.drawn[0], [0, 500, 3000, 3000, 0, 0, 1024, 1024, 1024]); assert.equal(a.drawn.at(-1).at(-1), 256);
  assert.deepEqual([a.store.get(KEY), a.face(), a.note(), a.addresses.size, a.part('photo-file').value], [SMALL, 'own-photo', a.words.only, 0, '']);
  assert.equal(a.part('look').attributes['aria-valuetext'], a.words.own);
  await a.pick({ name: 'huge.jpg' }); assert.deepEqual([a.face(), a.note()], ['own-photo', a.words.only]); // changed
  const next = open({ store: a.store }); await next.photo.ready; assert.equal(next.face(), 'own-photo'); // the next visit
});
test('back to the drawn guest: the photo is gone from the phone too', async () => {
  const a = open(); assert.equal(a.photo.drop(), false); await a.pick({ name: 'small.png', type: 'image/png' });
  assert.equal(a.photo.drop(), true); assert.deepEqual([a.face(), a.store.has(KEY), a.part('look').attributes['aria-valuetext']], ['cewek', false, 'Kebaya merah']);
  a.photo.use({ name: 'tall.jpg', size: 1, type: 'image/jpeg' }); a.photo.use({ name: 'none.jpg', size: 1, type: 'image/jpeg' }); await settle(); assert.equal(a.face(), 'cewek'); // the last pick counts
});
test('not a photo, one the browser cannot read, an empty or enormous file: said so, and the face stays', async () => {
  for (const file of [{ name: 'a.pdf', type: 'application/pdf' }, { name: 'a.svg', type: 'image/svg+xml' }, { name: 'a.heic', type: 'image/heic' }, { name: 'a.heic', type: '' }, { name: 'tall.jpg', size: 0 }, { name: 'tall.jpg', size: 9e7 }]) {
    const a = open(); await a.pick(file); assert.deepEqual([a.face(), a.note(), a.store.has(KEY), a.addresses.size], ['cewek', a.words.failed, false, 0], JSON.stringify(file));
  }
  const noPicture = open({ result: 'data:,' }); await noPicture.pick({ name: 'huge.jpg' }); assert.deepEqual([noPicture.face(), noPicture.note()], ['cewek', noPicture.words.failed]); // too large for its canvas
  const a = open(); await a.pick({ name: 'tall.jpg' }); await a.pick({ name: 'a.heic' }); assert.equal(a.face(), 'own-photo');
});
test('storage full or blocked: for this visit, and said so; a broken note is thrown away', async () => {
  for (const storage of ['full', 'blocked']) { const a = open({ storage }); await a.pick({ name: 'tall.jpg' }); assert.deepEqual([a.face(), a.note()], ['own-photo', a.words.visit], storage); a.photo.drop(); assert.equal(a.face(), 'cewek'); }
  for (const value of ['x', 'https://x.example/a.jpg', SMALL + 'QUJD']) { const a = open({ store: new Map([[KEY, value]]) }); await a.photo.ready; assert.deepEqual([a.face(), a.store.has(KEY)], ['cewek', false], value); }
});
test('the photo is drawn for the player, and only in their own line on the leaderboard', async () => {
  const a = open(); await a.pick({ name: 'tall.jpg' });
  const drawn = [], c = new Proxy({}, { get: (own, key) => key === 'drawImage' ? image => drawn.push(image.src) : () => {}, set: () => true }), ART = a.run('ART');
  for (const mood of ['hungry', 'calm', 'shock']) ART.face(c, mood, 'own-photo'); assert.deepEqual(drawn, [SMALL, SMALL, SMALL]);
  assert.ok(ART.isFaceReady('own-photo')); assert.ok(!ART.LOOKS.includes('own-photo') && !ART.CHOICES.includes('own-photo'));
  const main = read('src/main.js');
  assert.match(main, /PiringCard\.options\(round, GAME_LINK, ownFace\(\)/); assert.match(main, /firstElementChild, 'calm', ownFace\(\)\)/); assert.match(main, /if \(typeof Photo !== 'undefined' && Photo\.drop\(\)\) return;/);
  const row = read('src/leaderboard.js'); assert.match(row, /isMine && typeof ownFace === 'function' \? ownFace\(\) : ART\.LOOKS/);
});
test('with a photo on, nothing of it goes to a server, a link or another player: they are told the drawn guest', async () => {
  const a = open(); await a.pick({ name: 'tall.jpg' }); assert.equal(a.face(), 'own-photo');
  a.run(`game = Rules.createGame(1); game.code = 'abcdefghij'; game.score = 30; game.over = true; game.endReason = 'party';
    Duel.start({ play() {}, game: () => game, isPlaying: () => false, canAsk: () => false, canStay: () => false, hold() {}, settled() {}, closed() {}, toStart() {} });
    Leaderboard.start(); Chat.start();`);
  const tap = (id, type = 'click') => a.part(id).heard[type]({ preventDefault() {} });
  await a.run(`Leaderboard.finished({ ...game, pile: [{ kind: 'nasi' }, { kind: 'sate' }] }, { name: playerName, look })`);
  tap('find'); await settle(); tap('people-close');
  tap('chat-open'); a.part('chat-text').value = 'halo'; tap('chat-form', 'submit'); tap('chat-dare'); await settle();
  const { link, open: give } = a.run('Duel.challenge(game)'); give(); await settle();
  const actions = a.sent.map(({ body }) => (body ? JSON.parse(body).action : 'read')); for (const action of ['find', 'sync', 'say', 'dare', 'online']) assert.ok(actions.includes(action), action);
  for (const { to, body } of [...a.sent, { to: link, body: '' }]) assert.doesNotMatch(to + body, /own-photo|data:image|base64|QUJD/);
  const looks = a.sent.map(({ body }) => body && JSON.parse(body).look).filter(Boolean); assert.ok(looks.length > 2); assert.deepEqual([...new Set(looks)], ['cewek']);
  assert.equal(new URLSearchParams(link.split('#')[1]).get('g'), '1');
  assert.doesNotMatch(read('src/photo.js'), /fetch|XMLHttp|sendBeacon|WebSocket/);
  for (const file of fs.readdirSync(path.join(__dirname, '..', 'src'))) if (file !== 'photo.js') assert.ok(!read(`src/${file}`).includes(KEY), file);
  for (const file of ['duel', 'chat', 'kept-result', 'count', 'share']) assert.doesNotMatch(read(`src/${file}.js`), /ownFace|OWN\b|Photo/, file);
});
test('the lobby has one camera and still one face', () => {
  const start = html.slice(html.indexOf('<main id="start"'), html.indexOf('</main>'));
  assert.equal([...start.matchAll(/type="file"/g)].length, 1); assert.match(start, /accept="image\/\*" hidden/); assert.doesNotMatch(start, / capture/); // or there would be no gallery
  assert.match(start, /id="photo" class="icon" type="button" aria-label="Pakai fotomu" hidden><svg/);
});
