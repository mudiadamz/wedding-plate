'use strict';
// src/duel.js in the page, two phones against the real server code (api/_duel.js) on a stand-in for the cache. Time runs 30 times faster.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { createDuel } = require('../api/_duel.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html'), HOST = 'piring.admuiux.com', FAST = 30;
const begun = Date.now(), now = () => begun + (Date.now() - begun) * FAST;
class FastDate extends Date { static now() { return now(); } }

function server() {
  const kept = new Map(); let file = null, version = 0;
  const cache = { get: async key => kept.has(key) ? JSON.parse(kept.get(key)) : null, set: async (key, value) => { kept.set(key, JSON.stringify(value)); } };
  const handles = { read: async () => file && { board: JSON.parse(file), version }, write: async (board, at) => { if ((at || 0) !== version) return false; file = JSON.stringify(board); version++; return true; } };
  return { isUp: true, asked: [], handler: createDuel({ cache, handles, secret: () => 'secret', now }) };
}
function phone(host, name, { hash = '', protocol = 'https:', own = true, isOld = false } = {}) {
  const parts = {}, store = new Map(), opened = [], rounds = [], settled = [], heard = {};
  const part = id => (parts[id] ??= { id, hidden: new RegExp(`id="${id}"[^>]* hidden`).test(html), value: '', textContent: '', heard: {}, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, focus() {}, select() {}, addEventListener(type, run) { this.heard[type] = run; } });
  const fetch = async (to, { body }) => {
    if (!host.isUp) throw new Error('offline');
    const answer = {}, asked = JSON.parse(body); if (isOld) { delete asked.buffet; if (asked.state) delete asked.state.buffet; } host.asked.push(asked);
    await host.handler({ method: 'POST', body: asked, headers: { host: HOST, origin: `https://${HOST}`, 'content-type': 'application/json', 'content-length': String(body.length), 'x-forwarded-for': `${name}${asked.action}${host.asked.length}` } },
      { setHeader() {}, status(code) { answer.status = code; return this; }, json(value) { answer.body = value; } });
    return { ok: answer.status === 200, status: answer.status, json: async () => answer.body };
  };
  const page = vm.createContext({ Date: FastDate, URLSearchParams, crypto, AbortController, fetch, clearTimeout, setTimeout: (run, ms) => setTimeout(run, ms / FAST).unref(), console,
    location: { protocol, hash, pathname: '/', search: '' }, history: { replaceState() { page.location.hash = ''; } }, navigator: {}, localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    window: { open: to => { opened.push(to); return {}; }, addEventListener: (type, run) => { heard[type] = run; } }, document: { getElementById: part, visibilityState: 'visible' },
    ART: { LOOKS: ['cowok', 'hijab', 'nenek'], face() {} }, paintFace() {}, loadFaces() {}, ctx: null, look: 'hijab', playerName: name, nameIsOwn: () => own, GAME_LINK: `https://${HOST}`,
    cleanName: value => String(value || '').slice(0, 12), formatScore: String, fillWords: (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => values[key]) });
  for (const file of ['rules', 'words', 'rival', 'duel']) vm.runInContext(read(`src/${file}.js`), page, { filename: `${file}.js` });
  const me = { part, store, opened, rounds, settled, heard, page, game: null, rival: null, isPlaying: false, canAsk: true, toStart: 0, held: 0, arrived: 0, Duel: vm.runInContext('Duel', page), Rules: vm.runInContext('Rules', page) };
  if (isOld) me.Rules.BUFFET = 1; // a copy from before 29 Dec: one menu, and it says nothing of it
  me.Duel.start({ play(given) { const code = given.code || me.Duel.newCode(); me.rounds.push(given); me.rival = given.rival; me.game = me.Rules.createGame(me.Duel.seedOf(code), given.buffet); me.game.code = code; me.isPlaying = true; },
    game: () => me.game, isPlaying: () => me.isPlaying, settled: (game, outcome) => settled.push(outcome), closed() {}, toStart() { me.isPlaying = false; me.toStart++; }, canAsk: () => me.canAsk, canStay: () => me.canAsk, hold() { me.held++; }, arrived() { me.arrived++; } });
  me.challenge = () => { const { link, open } = me.Duel.challenge(me.game); open(); open(); return link; };
  me.tap = (id, type = 'click') => part(id).heard[type]({ preventDefault() {} });
  me.playOut = () => { // the whole round at once
    while (!me.game.over) { if (me.game.dishes.some(dish => Math.abs(dish.x) < 6)) { me.Rules.press(me.game); me.Rules.release(me.game, .05); } me.Rules.step(me.game, 1 / 60); me.Duel.record(me.game); if (me.rival) me.Duel.stepRival(me.rival, me.game.time); }
    me.isPlaying = false; return me.game.score;
  };
  return me;
}
const until = async (is, what) => { for (let i = 0; i < 1200; i++) { if (is()) return; await new Promise(done => setTimeout(done, 5)); } assert.fail(`never happened: ${what}`); };
const rest = seconds => new Promise(done => setTimeout(done, seconds * 1000 / FAST * 1.2));
const settle = () => new Promise(done => setTimeout(done, 60)); // longer than the buttons stay deaf
const linkIn = address => new URL(address).searchParams.get('text').match(/https:\S+/)[0];

test('two who look for an opponent play the same round, and each hears the other\'s true score', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  assert.equal(a.Duel.choose(), true); a.tap('find'); b.tap('find');
  assert.equal(a.part('people-dots').hidden, false); assert.equal(a.part('people-bot').hidden, false);
  await until(() => a.rival && b.rival, 'both play');
  assert.equal(a.game.code, b.game.code); assert.equal(a.part('people').hidden, true);
  assert.equal(a.rival.remote, true);
  const [first, second] = [a.playOut(), b.playOut()];
  await until(() => a.settled.length && b.settled.length, 'both results');
  assert.deepEqual([a.settled[0].name, a.settled[0].score, b.settled[0].name, b.settled[0].score], ['Budi', second, 'Sari', first]);
});
test('a plate is built again as it was: the same dishes, height and score', () => {
  const a = phone(server(), 'Sari');
  a.tap('people-bot'); a.playOut();
  const kinds = Object.keys(vm.runInContext('TUNING.dishes', a.page)), log = a.game.pile.map((dish, i) => [Math.round(dish.landedAt * 10), kinds.indexOf(dish.kind), Math.round(dish.x), i]);
  const rival = a.Duel.createRival({ name: 'Budi', phase: 'over', score: a.game.score, ending: a.game.endReason, log, time: Math.round(a.game.time * 10) }, a.game.code);
  a.Duel.stepRival(rival, 5); const early = rival.game.pile.length;
  a.Duel.stepRival(rival, 76);
  assert.ok(log.length > 2 && early < log.length);
  assert.deepEqual([rival.game.pile.map(dish => dish.kind).join(), rival.game.height, rival.game.score, rival.game.over], [a.game.pile.map(dish => dish.kind).join(), a.game.height, a.game.score, true]);
});
test('a phone with an old copy of the game and a new one still get the same dishes, whoever asks and however', async () => {
  for (const [first, second] of [[false, false], [true, false], [false, true]]) {
    const same = (a, b, how) => { assert.deepEqual([...a.game.menu], [...b.game.menu], how); assert.equal(a.game.buffet, first || second ? 1 : 2, how); };
    let host = server(), a = phone(host, 'Sari', { isOld: first }), b = phone(host, 'Budi', { isOld: second });
    a.tap('find'); b.tap('find'); await until(() => a.rival && b.rival, 'found'); same(a, b, 'found');
    a.playOut(); b.playOut(); await until(() => a.settled.length && b.settled.length, 'both results');

    host = server(); a = phone(host, 'Sari', { isOld: first }); a.tap('ask-whatsapp');
    await until(() => host.asked.filter(({ action }) => action === 'sync').length > 1, 'the room');
    const hash = new URL(linkIn(a.opened[0])).hash;
    b = phone(host, 'Budi', { isOld: second, hash: first ? hash.replace('&b=1', '') : hash }); await b.Duel.openLink(); b.tap('people-go');
    await until(() => a.rival && b.rival, 'by link'); same(a, b, 'by link');

    host = server(); a = phone(host, 'Sari', { isOld: first }); b = phone(host, 'Budi', { isOld: second });
    for (const who of [a, b]) { who.tap('pick-friend'); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, 'a handle'); }
    b.tap('people-close'); a.part('handle').value = 'budi'; a.tap('ask-handle', 'submit');
    await until(() => !b.part('invite').hidden, 'the invitation'); await settle(); b.tap('invite-yes');
    await until(() => a.rival && b.rival, 'by handle'); same(a, b, 'by handle');
  }
});
test('a challenge is played on the menu it was won on, also with an old copy or without the server', async () => {
  for (const isOld of [true, false]) for (const isUp of [true, false]) {
    const host = server(), a = phone(host, 'Sari', { isOld });
    a.tap('people-bot'); if (isOld) a.game = a.Rules.createGame(a.Duel.seedOf(a.game.code = a.Duel.newCode()), 1), a.game.code = 'abcdefghij'; a.playOut(); const given = a.challenge();
    await new Promise(done => setTimeout(done, 20)); host.isUp = isUp;
    const hash = new URL(given).hash, b = phone(host, 'Budi', { hash: isOld ? hash.replace('&b=1', '') : hash });
    await b.Duel.openLink(); b.tap('people-go');
    assert.equal(b.game.buffet, isOld ? 1 : 2); assert.deepEqual([...b.game.menu], [...b.Rules.menuOf(b.Duel.seedOf(b.game.code), b.game.buffet)]);
  }
});
test('a dish newer than this copy of the game does not stop the round', () => {
  const a = phone(server(), 'Sari'), rival = a.Duel.createRival({ name: 'Budi', phase: 'over', score: 20, ending: 'party', log: [[10, 99, 0, 10], [20, 1, 0, 20]], time: 750 }, 'abcdefghij');
  a.Duel.stepRival(rival, 76);
  assert.deepEqual([rival.game.pile.length, rival.game.score, rival.game.over], [2, 20, true]);
});
test('nobody there: the bot is one tap away, and the one who gives up is not matched as a player for ever', async () => {
  const a = phone(server(), 'Sari');
  a.tap('find'); a.tap('people-bot');
  assert.deepEqual([a.rounds.length, a.rounds[0].rival, a.part('people').hidden, a.Duel.match], [1, null, true, null]);
  a.tap('find'); a.tap('people-close');
  assert.deepEqual([a.part('people').hidden, a.Duel.match], [true, null]);
});
test('who waits for nobody is told so after a while, and has not asked too often', async () => {
  const host = server(), a = phone(host, 'Sari');
  a.tap('find');
  await until(() => /Belum ada/.test(a.part('people-note').textContent), 'nobody');
  const asks = host.asked.filter(({ action }) => action === 'find').length;
  assert.ok(asks >= 5 && asks <= 27, `${asks} asks`);
});
test('who leaves the round is told of; who falls silent does not keep the other waiting', async () => {
  for (const way of ['left', 'signal']) {
    const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
    a.tap('find'); b.tap('find');
    await until(() => a.rival && b.rival, 'both play');
    await until(() => a.rival.name === 'Budi', 'the name');
    if (way === 'left') b.Duel.leave(); else host.isUp = false;
    a.playOut();
    await until(() => a.settled.length, way);
    assert.equal(a.settled[0][way], true);
  }
});
test('by handle: taken once, found exactly, asked and accepted', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  for (const [who, handle] of [[a, 'sari'], [b, 'budi']]) { who.tap('pick-friend'); assert.equal(who.part('own-handle').value, handle); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, handle); }
  b.tap('people-close');
  a.part('handle').value = '@Budi'; a.tap('ask-handle', 'submit');
  await until(() => !b.part('invite').hidden, 'the invitation');
  assert.match(b.part('invite-name').textContent, /^@sari$/); await settle();
  b.tap('invite-yes');
  await until(() => a.rival && b.rival, 'both play');
  assert.equal(a.game.code, b.game.code); assert.equal(b.part('invite').hidden, true);
});
test('by handle: declined, unknown and somebody else\'s', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), c = phone(host, 'Sari');
  for (const who of [a, b]) { who.tap('pick-friend'); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, 'a handle'); }
  c.tap('pick-friend'); c.tap('own-row', 'submit');
  await until(() => /udah dipakai/.test(c.part('people-note').textContent), 'taken');
  a.part('handle').value = 'nobody'; a.tap('ask-handle', 'submit');
  await until(() => /@nobody/.test(a.part('people-note').textContent), 'unknown');
  b.tap('people-close'); a.part('handle').value = 'budi'; a.tap('ask-handle', 'submit');
  await until(() => !b.part('invite').hidden, 'the invitation'); await settle(); b.tap('invite-no');
  await until(() => /lagi nggak bisa/.test(a.part('people-note').textContent), 'declined');
  assert.equal(a.rounds.length + b.rounds.length, 0);
});
test('by WhatsApp: the friend who opens the link while the first waits joins the same round', async () => {
  const host = server(), a = phone(host, 'Sari');
  a.tap('ask-whatsapp');
  assert.match(a.opened[0], /^https:\/\/wa\.me\/\?text=/);
  await until(() => host.asked.filter(({ action }) => action === 'sync').length > 1, 'the room');
  const b = phone(host, 'Budi', { hash: new URL(linkIn(a.opened[0])).hash });
  assert.ok(b.Duel.hasLink()); await b.Duel.openLink();
  assert.match(b.part('people-note').textContent, /^Sari/);
  b.tap('people-go');
  await until(() => a.rival, 'the first plays too');
  assert.equal(a.game.code, b.game.code); assert.ok(b.rival.remote);
});
test('by WhatsApp: a round already played is played against, also when the server is down', async () => {
  for (const isUp of [true, false]) {
    const host = server(), a = phone(host, 'Sari');
    a.tap('people-bot'); const score = a.playOut();
    const given = a.challenge();
    await new Promise(done => setTimeout(done, 20));
    host.isUp = isUp;
    const b = phone(host, 'Budi', { hash: new URL(given).hash });
    await b.Duel.openLink();
    assert.match(b.part('people-note').textContent, new RegExp(`Sari dapet ${score}\\.`));
    b.tap('people-go');
    assert.equal(a.Duel.seedOf(a.game.code), b.Duel.seedOf(b.game.code));
    if (isUp) assert.equal(b.rival.other.log.length, a.game.pile.length);
    b.playOut();
    assert.deepEqual([b.Duel.resultOf(b.rival).score, b.Duel.resultOf(b.rival).name], [score, 'Sari']);
  }
});
test('the link names nobody who has not written a name, and a broken or own link opens nothing', () => {
  const host = server(), a = phone(host, 'Rina', { own: false });
  assert.doesNotMatch(a.Duel.linkTo('abcdefghij', 5), /Rina|n=/);
  for (const hash of ['', '#m=short', '#m=ABCDEFGHIJ', '#x=1', '#m=%3Cscript%3E']) assert.equal(phone(host, 'x', { hash }).Duel.hasLink(), false, hash);
  a.tap('ask-whatsapp'); a.page.location.hash = new URL(linkIn(a.opened[0])).hash;
  assert.equal(a.Duel.hasLink(), false);
});
test('without a server: said so, and the bot plays at once; from disk no choice at all', async () => {
  const host = server(), a = phone(host, 'Sari'); host.isUp = false;
  a.tap('find');
  await until(() => /nggak nyambung/.test(a.part('people-note').textContent), 'down');
  a.tap('people-bot'); assert.equal(a.rounds.length, 1);
  assert.equal(phone(host, 'x', { protocol: 'file:' }).Duel.choose(), false);
});
test('a new round asks against whom: nothing starts before the pick, and the bot is one tap', () => {
  const a = phone(server(), 'Sari'), shown = () => ['people-choose', 'people-ways', 'people-bot', 'people-back', 'people-close'].filter(id => !a.part(id).hidden);
  assert.equal(a.Duel.choose(), true);
  assert.deepEqual([a.part('people').hidden, a.rounds.length, shown()], [false, 0, ['people-choose', 'people-close']]);
  a.tap('pick-friend'); assert.deepEqual(shown(), ['people-ways', 'people-back']);
  a.tap('people-back'); assert.deepEqual(shown(), ['people-choose', 'people-close']);
  a.tap('people-close'); assert.deepEqual([a.part('people').hidden, a.rounds.length], [true, 0]);
  a.Duel.choose(); a.tap('pick-bot'); assert.deepEqual([a.part('people').hidden, a.rounds.length, a.rounds[0].rival], [true, 1, null]);
});
test('opening the choice over a result and closing it again still brings the score of the other, who plays on', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  a.tap('find'); b.tap('find'); await until(() => a.rival && b.rival, 'both play');
  a.playOut(); a.Duel.choose(); a.tap('people-close');
  const score = b.playOut();
  await until(() => a.settled.some(outcome => outcome.score === score), 'the score of the other');
});
test('the bot after a round by link that still waits for the friend is a new round, not the old one', async () => {
  const host = server(), a = phone(host, 'Sari'); a.tap('ask-whatsapp');
  const b = phone(host, 'Budi', { hash: new URL(linkIn(a.opened[0])).hash }); await b.Duel.openLink(); b.tap('people-go');
  await until(() => a.rival, 'both play'); a.playOut();
  a.Duel.choose(); a.tap('pick-bot');
  assert.deepEqual([a.rounds.length, a.rounds[1].code, a.rounds[1].rival], [2, null, null]);
});
test('how many are online stands on Cari lawan, then on the waiting screen, never on both; the player is not counted', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), shown = who => ['find-online', 'wait-online'].filter(id => !who.part(id).hidden);
  await until(() => host.asked.filter(({ action }) => action === 'online').length >= 2, 'both said so');
  a.Duel.choose(); await until(() => a.part('find-online').textContent === '1 online', 'the number'); assert.deepEqual(shown(a), ['find-online']);
  a.tap('pick-friend'); assert.deepEqual(shown(a), []);
  a.tap('people-back'); a.tap('find'); assert.deepEqual([shown(a), a.part('wait-online').textContent], [['wait-online'], '1 online']);
  b.Duel.choose(); assert.notEqual(shown(b)[0], 'wait-online');
  assert.match(html, /<button id="find"(?:(?!<\/button>).)*id="find-online" class="online" hidden/);
});
test('the number cannot be had: none is shown, and the bot and the match work as ever', async () => {
  const host = server(), handler = host.handler;
  host.handler = (request, response) => request.body.action === 'online' ? response.status(503).json({ error: 'down' }) : handler(request, response);
  const a = phone(host, 'Sari'), b = phone(host, 'Budi');
  a.Duel.choose(); await until(() => host.asked.length > 2, 'asked'); assert.equal(a.part('find-online').hidden, true);
  a.tap('find'); b.tap('find'); await until(() => a.rival && b.rival, 'both play');
  assert.equal(a.part('wait-online').hidden, true);
  const c = phone(host, 'Rina'); c.tap('pick-bot'); assert.equal(c.rounds.length, 1);
});
test('alone: 0 online, with a mark for the grey dot', async () => {
  const a = phone(server(), 'Sari'); a.Duel.choose();
  await until(() => a.part('find-online').textContent === '0 online', 'nobody else');
  assert.deepEqual([a.part('find-online').hidden, a.part('find-online').attributes['data-n']], [false, '0']);
  assert.match(read('styles.css'), /\.online\[data-n="0"\]::before/);
});
const isAsked = who => !who.part('invite').hidden && !who.part('invite-yes').hidden && /cari lawan/.test(who.part('invite-line').textContent);
test('somebody looks for an opponent: who plays the bot is asked, says yes, and both play each other', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  b.tap('pick-bot'); assert.equal(b.isPlaying, true);
  a.tap('find'); await until(() => isAsked(b), 'the question');
  assert.match(b.part('invite-name').textContent, /^Sari/); assert.equal(isAsked(a), false); // never the seeker
  b.tap('invite-yes'); assert.equal(b.held, 0); // too soon: the thumb was on its way
  await settle(); b.tap('invite-yes'); assert.equal(b.held, 1); // the round against the bot waits
  await until(() => a.rival && b.rival, 'both play');
  assert.equal(a.game.code, b.game.code); assert.deepEqual([b.toStart, b.settled.length, b.part('invite').hidden], [1, 0, true]);
  const [first, second] = [a.playOut(), b.playOut()];
  await until(() => a.settled.length && b.settled.length, 'both results');
  assert.deepEqual([a.settled[0].name, a.settled[0].score, b.settled[0].name, b.settled[0].score], ['Budi', second, 'Sari', first]);
});
const form = who => who.part('invite').attributes['data-form'];
test('between rounds a large card with the face, a sound and the time left; in a round only a line, and the card once it is over', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), painted = []; b.page.paintFace = (canvas, mood, who) => painted.push([canvas.id, who]);
  b.tap('pick-bot'); a.tap('find'); await until(() => isAsked(b), 'the line');
  assert.deepEqual([form(b), b.arrived, painted.length], ['line', 0, 0]);
  await until(() => !isAsked(b), 'no answer'); b.canAsk = false; b.isPlaying = false; await rest(3); assert.equal(isAsked(b), false); // the thumb still taps, say
  b.canAsk = true; await until(() => isAsked(b), 'the card');
  assert.deepEqual([form(b), b.arrived, painted], ['card', 1, [['invite-face', 'hijab']]]);
  assert.match(read('styles.css'), new RegExp(`run-out ${read('src/duel.js').match(/asks: (\d+)000/)[1]}s`)); // the ring tells the truth
});
test('a friend\'s invitation waits until the player is free, and is gone when it is no longer good', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  for (const who of [a, b]) { who.tap('pick-friend'); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, 'a handle'); }
  b.tap('people-close'); b.canAsk = false; a.part('handle').value = 'budi'; a.tap('ask-handle', 'submit'); await rest(12);
  assert.equal(b.part('invite').hidden, true); b.tap('invite-yes'); assert.equal(b.rounds.length, 0);
  b.canAsk = true; await until(() => !b.part('invite').hidden, 'the card'); assert.deepEqual([form(b), b.part('invite-name').textContent, b.part('invite-line').textContent], ['card', '@sari', 'nantang kamu!']);
  await until(() => b.part('invite').hidden, 'no answer');
  const c = phone(host, 'Rina'); c.tap('pick-friend'); c.tap('own-row', 'submit'); await until(() => c.part('own-save').hidden, 'a handle');
  b.canAsk = false; await rest(50); c.part('handle').value = 'budi'; c.tap('ask-handle', 'submit'); await rest(80); b.canAsk = true; await rest(8);
  assert.equal(b.part('invite').hidden, true); // older than a minute
});
test('no is no for this seeker; the question goes when the seeker does, and never comes when it may not', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), c = phone(host, 'Rina'), d = phone(host, 'Tiara');
  d.canAsk = false; // a camera is near, say
  a.tap('find'); await until(() => isAsked(b) && isAsked(c), 'the question');
  await settle(); b.tap('invite-no'); assert.equal(b.part('invite').hidden, true);
  a.tap('people-close'); await until(() => c.part('invite').hidden, 'gone with the seeker');
  a.tap('find'); await rest(60); // a minute and more later
  assert.deepEqual([isAsked(b), isAsked(c), isAsked(d), b.rounds.length], [false, false, false, 0]); // the same person not again so soon
});
test('a question stands for a few seconds and is followed by a minute without one, also from somebody else', async () => {
  const host = server(), handler = host.handler, b = phone(host, 'Budi');
  let names = ['Sari', 'Rina'];
  host.handler = (request, response) => request.body.action === 'online' ? response.status(200).json({ online: 2, seekers: names.map((name, i) => ({ id: name, name })) }) : handler(request, response);
  await until(() => isAsked(b), 'the first'); const from = now(); assert.match(b.part('invite-name').textContent, /^Sari/);
  await until(() => !isAsked(b), 'gone by itself'); const gone = now(); assert.ok(gone - from > 4000 && gone - from < 15000, `${gone - from} ms`);
  await until(() => isAsked(b), 'the second'); assert.match(b.part('invite-name').textContent, /^Rina/); assert.ok(now() - gone >= 58000, `${now() - gone} ms`);
});
test('in a round the question leaves as soon as a camera comes', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'); b.tap('pick-bot'); a.tap('find');
  await until(() => isAsked(b), 'the question'); b.canAsk = false; const from = now();
  await until(() => !isAsked(b), 'gone'); assert.ok(now() - from < 4000);
});
test('the bell on the question stops all of them for half an hour, the phone remembers it, and the bell in the lobby brings them back', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), bell = () => b.part('asks-start').attributes['aria-pressed'];
  for (const who of [a, b]) { who.tap('pick-friend'); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, 'a handle'); }
  b.tap('people-close'); assert.deepEqual([b.part('asks-start').hidden, bell()], [false, 'true']);
  a.part('handle').value = 'budi'; a.tap('ask-handle', 'submit'); await until(() => !b.part('invite').hidden, 'the invitation');
  await settle(); b.tap('invite-quiet'); assert.deepEqual([b.part('invite').hidden, bell()], [true, 'false']);
  const until30 = Number(b.store.get('piring-kondangan.quiet')) - now(); assert.ok(until30 > 28 * 60000 && until30 <= 30 * 60000);
  const c = phone(host, 'Rina'); c.tap('find'); await rest(15); assert.equal(b.part('invite').hidden, true);
  b.tap('asks-start'); assert.equal(bell(), 'true');
  b.store.set('piring-kondangan.quiet', String(now() - 1)); assert.equal(bell(), 'true'); // over by itself
});
test('two say yes: one plays, the other is told and keeps the round', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), c = phone(host, 'Rina');
  a.tap('find'); await until(() => isAsked(b) && isAsked(c), 'the question');
  for (const who of [b, c]) who.tap('pick-bot');
  await until(() => [b, c].every(who => isAsked(who) && form(who) === 'line'), 'the small line in the round'); await settle();
  b.tap('invite-yes'); c.tap('invite-yes');
  await until(() => a.rival && (b.rival || c.rival), 'a match');
  const other = b.rival ? c : b;
  await until(() => /udah dapet lawan/.test(other.part('invite-line').textContent), 'told');
  await until(() => other.part('invite').hidden, 'closed');
  assert.deepEqual([other.toStart, other.isPlaying, other.rounds.length, other.rival], [0, true, 1, null]);
});
test('in a round the question goes by itself, and a real match is never disturbed', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), c = phone(host, 'Rina');
  a.tap('find'); b.tap('find'); await until(() => a.rival && b.rival, 'both play');
  const d = phone(host, 'Tiara'); d.tap('pick-bot'); c.tap('find'); await until(() => isAsked(d), 'the question');
  await until(() => d.part('invite').hidden, 'no answer'); assert.ok(c.Duel.match);
  assert.deepEqual([isAsked(a), isAsked(b)], [false, false]);
});
test('a challenge from the chat: both come into the room and play; who comes alone goes back', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi'), room = { room: 'abcdefghij', buffet: 2 };
  assert.deepEqual(await Promise.all([a.Duel.join({ ...room, seat: 'a' }, () => true), b.Duel.join({ ...room, seat: 'b' }, () => true)]), [true, true]);
  assert.deepEqual([a.game.code, b.game.code, a.rival.name, b.rival.name], ['abcdefghij', 'abcdefghij', 'Budi', 'Sari']);
  const c = phone(host, 'Rina'); assert.equal(await c.Duel.join({ ...room, room: 'klmnopqrst', seat: 'b' }, () => true), false); assert.deepEqual([c.rounds.length, c.Duel.match], [0, null]);
});
test('every button for a match has a picture', () => {
  const part = html.slice(html.indexOf('<section id="people"'), html.indexOf('<section id="board"'));
  for (const [button] of part.matchAll(/<button.*?<\/button>/g)) assert.match(button, /<svg|✕/, button);
  const picture = id => part.match(new RegExp(`id="${id}".*?(<svg.*?</svg>)`))[1];
  assert.equal(picture('pick-bot'), picture('people-bot')); assert.notEqual(picture('pick-bot'), picture('find')); assert.notEqual(picture('find'), picture('pick-friend'));
});
const claims = host => host.asked.filter(asked => asked.action === 'claim').map(asked => asked.handle);
test('the dice fills in a handle by chance, claims nothing by itself, and gives back what was written with the pencil', async () => {
  const host = server(), a = phone(host, 'Sari'), box = a.part('own-handle'), isOn = () => a.part('own-dice').attributes['aria-pressed'];
  const shown = () => ['own-edit', 'own-text', 'own-dice', 'own-handle'].filter(id => !a.part(id).hidden);
  a.tap('pick-friend'); assert.deepEqual([a.part('own-text').textContent, isOn(), shown()], ['Kamu @sari', 'false', ['own-edit', 'own-text', 'own-dice']]);
  a.tap('own-edit'); assert.deepEqual(shown(), ['own-handle']);
  box.value = '@Sari_Cantik '; a.tap('own-handle', 'blur');
  assert.deepEqual([a.part('own-text').textContent, shown()], ['Kamu @sari_cantik', ['own-edit', 'own-text', 'own-dice']]);
  for (let i = 0; i < 20; i++) {
    a.tap('own-dice'); assert.equal(isOn(), 'true'); assert.match(a.part('own-text').textContent, /^Kamu @[a-z]{3,}\d\d$/);
    a.tap('own-dice'); assert.deepEqual([box.value, isOn()], ['sari_cantik', 'false']);
  }
  a.tap('own-dice'); const byChance = box.value;
  a.tap('own-edit'); a.heard.pointerdown({ target: box }); assert.deepEqual(shown(), ['own-handle']); // the box itself does not close it
  box.value = ''; a.heard.pointerdown({ target: null }); assert.deepEqual([box.value, isOn()], [byChance, 'true']); // emptied: as it was
  a.tap('own-edit'); box.value += 'x'; a.heard.pointerdown({ target: null }); assert.deepEqual([box.value, isOn()], [byChance + 'x', 'false']); // written over: their own
  assert.deepEqual(claims(host), []);
  const given = phone(host, 'rizky94', { own: false }); given.tap('pick-friend');
  assert.deepEqual([given.part('own-handle').value, given.part('own-dice').attributes['aria-pressed']], ['rizky94', 'true']);
});
test('a handle by chance that is taken gives way to another; one the player wrote does not; a claimed one stays', async () => {
  const host = server(), first = phone(host, 'rizky94'), a = phone(host, 'rizky94', { own: false }), b = phone(host, 'rizky94');
  for (const each of [first, a, b]) each.tap('pick-friend');
  first.tap('own-row', 'submit'); await until(() => first.part('own-save').hidden, 'the first has it');
  a.tap('own-row', 'submit'); await until(() => a.part('own-save').hidden, 'another is found');
  const mine = a.part('own-handle').value;
  assert.notEqual(mine, 'rizky94'); assert.equal(JSON.parse(a.store.get('piring-kondangan.handle')).handle, mine);
  a.heard.pointerdown({ target: null }); a.tap('people-back'); a.tap('pick-friend');
  assert.deepEqual([a.part('own-text').textContent, ...['own-edit', 'own-dice', 'own-save', 'own-handle'].map(id => a.part(id).hidden)], [`Kamu @${mine}`, true, true, true, true]); // for good: nothing left to choose
  b.tap('own-row', 'submit'); await until(() => /udah dipakai/.test(b.part('people-note').textContent), 'told that it is taken');
  assert.deepEqual([b.part('own-handle').value, !!b.part('own-save').hidden], ['rizky94', false]);
});
test('a slow answer about a handle never comes up over a round or another choice', async () => {
  const host = server(), first = phone(host, 'Sari'), a = phone(host, 'Sari'), quick = host.handler;
  first.tap('pick-friend'); first.tap('own-row', 'submit'); await until(() => first.part('own-save').hidden, 'the first has it');
  let answer = null; host.handler = async (...given) => { await new Promise(done => { answer = done; }); return quick(...given); };
  const rest = () => new Promise(done => setTimeout(done, 60));
  a.Duel.choose(); a.tap('pick-friend'); a.tap('own-row', 'submit'); await until(() => answer, 'asked');
  a.tap('people-back'); a.tap('pick-bot'); answer(); await rest();
  assert.deepEqual([a.rounds.length, a.part('people').hidden], [1, true]);
  a.isPlaying = false; answer = null; a.Duel.choose(); a.tap('pick-friend'); a.tap('own-row', 'submit'); await until(() => answer, 'asked again');
  a.tap('people-back'); answer(); await rest();
  assert.deepEqual([a.part('people-choose').hidden, a.part('people-note').textContent], [false, 'Lawan siapa?']);
});
test('gone back while the invitation was on its way: nobody waits, and the friend who accepts hears it', async () => {
  const host = server(), a = phone(host, 'Sari'), b = phone(host, 'Budi');
  for (const who of [a, b]) { who.tap('pick-friend'); who.tap('own-row', 'submit'); await until(() => who.part('own-save').hidden, 'a handle'); }
  b.tap('people-back'); b.tap('people-close');
  const quick = host.handler; let answer = null;
  host.handler = async (...given) => { if (given[0].body.action === 'invite') await new Promise(done => { answer = done; }); return quick(...given); };
  a.part('handle').value = 'budi'; a.tap('ask-handle', 'submit'); await until(() => answer, 'the invitation');
  a.tap('people-back'); answer();
  await until(() => !b.part('invite').hidden, 'the friend sees it');
  assert.deepEqual([a.part('people-choose').hidden, a.part('people-dots').hidden, a.Duel.match], [false, true, null]);
  await settle(); b.tap('invite-yes'); b.playOut(); await until(() => b.settled.some(outcome => outcome.left), 'told that the other has left');
});
test('every element and word the match uses is on the page', () => {
  const code = read('src/duel.js'), words = vm.runInContext('WORDS.people', phone(server(), 'x').page);
  for (const [, id] of code.matchAll(/part\('([a-z-]+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const [, key] of code.matchAll(/words\(\)\.(\w+)/g)) assert.ok(words[key], key);
  for (const key of ['finding', 'link', 'handle', 'nobody', 'declined', 'full', 'down', 'handlesFull', 'taken', 'badName', 'unknown', 'self', 'busy']) assert.ok(words[key], key);
  for (const [key, id] of [['find', 'find'], ['askFriend', 'pick-friend'], ['whatsapp', 'ask-whatsapp'], ['pickBot', 'pick-bot'], ['bot', 'people-bot']]) assert.match(html, new RegExp(`id="${id}"[^\\n]*${words[key]}(<span id="find-online"[^>]*></span>)?</button>`), key);
  assert.ok(html.includes(`</svg>${words.use}</button>`));
  for (const key of ['back', 'cancel', 'ask', 'yes', 'no', 'stop', 'bell']) assert.ok(html.includes(`aria-label="${words[key]}"`), key);
});
test('the ways, the waiting and the friend: each thing is there once', () => {
  const part = html.slice(html.indexOf('<section id="people"'), html.indexOf('<div id="invite"'));
  assert.equal([...part.matchAll(/<canvas/g)].length, 1);
  const shown = [...part.matchAll(/<button[^>]*>(?:<svg.*?<\/svg>)?([^<]*)/g)].map(found => found[1]).filter(Boolean);
  assert.equal(new Set(shown).size, shown.length);
  const a = phone(server(), 'Sari'); a.tap('pick-friend');
  assert.deepEqual(['people-choose', 'people-close', 'people-go', 'people-bot', 'people-face', 'people-dots'].map(id => a.part(id).hidden), [true, true, true, true, true, true]);
  a.tap('find');
  assert.deepEqual(['people-ways', 'people-go', 'people-face'].map(id => a.part(id).hidden), [true, true, true]);
});
