'use strict';
// api/_duel.js: rooms, waiting for somebody, handles and invitations, on a stand-in for the cache and the store.
const test = require('node:test'), assert = require('node:assert/strict');
const { TUNING } = require('../src/rules.js');
const { createDuel, LIMITS, isHandle } = require('../api/_duel.js');
const HOST = 'piring.admuiux.com', hex = n => n.toString(16).padStart(32, '0');

function open() {
  const page = { time: Date.parse('2026-12-31T05:00:00Z'), kept: new Map(), file: null, version: 0 };
  const cache = { get: async key => { const found = page.kept.get(key); return found && found.until > page.time ? JSON.parse(found.text) : null; },
    set: async (key, value, { ttl }) => { page.kept.set(key, { text: JSON.stringify(value), until: page.time + ttl * 1000 }); } };
  const handles = { read: async () => page.file && { board: JSON.parse(page.file), version: page.version },
    write: async (board, version) => { if ((version || 0) !== page.version) return false; page.file = JSON.stringify(board); page.version++; return true; } };
  const handler = createDuel({ cache, handles, secret: () => 'secret', now: () => page.time });
  page.ask = async (action, body, headers = {}) => {
    const answer = {}, whole = { action, ...body };
    await handler({ method: 'POST', body: whole, headers: { host: HOST, origin: `https://${HOST}`, 'content-type': 'application/json', 'content-length': String(JSON.stringify(whole).length), 'x-forwarded-for': body.player, ...headers } },
      { setHeader() {}, status(code) { answer.status = code; return this; }, json(value) { answer.body = value; } });
    return answer;
  };
  page.sync = async (n, seat, state, room = 'abcdefghij') => (await page.ask('sync', { player: hex(n), room, seat, name: `tamu ${n}`, look: 'hijab', state })).body;
  page.claim = async (n, handle) => (await page.ask('claim', { player: hex(n), handle })).body;
  return page;
}

test('two in a room see each other: name, guest, dishes, score and the end, never an id', async () => {
  const page = open();
  assert.deepEqual(await page.sync(1, 'a', { phase: 'wait' }), { other: null, full: false });
  assert.equal((await page.sync(2, 'b', { phase: 'play', score: 12, log: [[14, 1, -3, 12]], time: 20 })).other.phase, 'wait');
  page.time += 1500;
  const seen = (await page.sync(1, 'a', { phase: 'play' })).other;
  assert.deepEqual(seen, { name: 'tamu 2', look: 'hijab', phase: 'play', score: 12, log: [[14, 1, -3, 12]], ending: null, time: 20, buffet: 1, age: 1500 });
  await page.sync(2, 'b', { phase: 'over', ending: 'party', score: 900, log: [], time: 750 });
  await page.sync(2, 'b', { phase: 'left' }); // leaving after the end does not take the score away
  assert.deepEqual([(await page.sync(1, 'a', { phase: 'play' })).other.phase, (await page.sync(1, 'a', { phase: 'play' })).other.score], ['over', 900]);
});
test('a third who opens the same link takes nobody\'s seat, and still sees who invited', async () => {
  const page = open();
  await page.sync(1, 'a', { phase: 'over', ending: 'toppled', score: 500 }); await page.sync(2, 'b', { phase: 'play' });
  const third = await page.sync(3, 'b', { phase: 'over', ending: 'party', score: 9999 });
  assert.deepEqual([third.full, third.other.score], [true, 500]);
  assert.equal((await page.sync(1, 'a', { phase: 'wait' })).other.name, 'tamu 2');
});
test('a state that is not a round is refused', async () => {
  const page = open();
  for (const state of [null, {}, { phase: 'won' }, { phase: 'play', score: -1 }, { phase: 'play', score: 1e9 }, { phase: 'over' }, { phase: 'play', log: [[1, 99, 0, 1]] }, { phase: 'play', log: Array(101).fill([1, 1, 1, 1]) }, { phase: 'play', log: 'x' }])
    assert.equal((await page.ask('sync', { player: hex(1), room: 'abcdefghij', seat: 'a', name: 'x', look: 'hijab', state })).status, 400, JSON.stringify(state));
  assert.equal((await page.ask('sync', { player: hex(1), room: '../x', seat: 'a', name: 'x', look: 'hijab', state: { phase: 'wait' } })).status, 400);
});

test('a phone with an old copy of the game is told only of dishes it knows, and both of the menu both know', async () => {
  const page = open(), kinds = Object.keys(TUNING.dishes), log = [[14, kinds.indexOf('dawet'), 0, 30], [30, kinds.indexOf('nasi'), 1, 45]];
  const ask = async (n, seat, state, buffet) => (await page.ask('sync', { player: hex(n), room: 'abcdefghij', seat, name: 'x', look: 'hijab', state, buffet })).body.other;
  await ask(1, 'a', { phase: 'play', score: 45, log, buffet: 2 }, 2);
  const [old, current] = [await ask(2, 'b', { phase: 'play' }), await ask(2, 'b', { phase: 'play' }, 2)];
  assert.deepEqual([old.log.map(dish => kinds[dish[1]]), current.log, current.buffet], [['escampur', 'nasi'], log, 2]);
  assert.equal((await ask(1, 'a', { phase: 'play', log }, 2)).buffet, 1); // the old copy does not say
  for (const [one, other, both] of [[undefined, 2, 1], [2, 2, 2], [2, 99, 1]]) {
    const lobby = open(), found = {};
    for (let turn = 0; turn < 6; turn++) for (const [n, buffet] of [[1, one], [2, other]]) {
      lobby.time += 900;
      if (!found[n]) { const { body } = await lobby.ask('find', { player: hex(n), ticket: hex(100 + n), buffet }); if (body.room) found[n] = body; }
    }
    assert.deepEqual([found[1].buffet, found[2].buffet], [both, both]);
  }
});

test('two who wait find each other within a few asks, in one room and on different seats', async () => {
  const page = open(), found = {};
  for (let turn = 0; turn < 6; turn++) for (const n of [1, 2]) {
    page.time += 900;
    if (!found[n]) { const { body } = await page.ask('find', { player: hex(n), ticket: hex(100 + n) }); if (body.room) found[n] = body; }
  }
  assert.equal(found[1].room, found[2].room);
  assert.deepEqual([found[1].seat, found[2].seat].sort(), ['a', 'b']);
});
test('six who ask at the same moment end up as three pairs', async () => {
  const page = open(), found = {};
  for (let turn = 0; turn < 40; turn++) {
    page.time += 700;
    await Promise.all([1, 2, 3, 4, 5, 6].filter(n => !found[n] && (turn + n) % 3).map(async n => {
      const { body } = await page.ask('find', { player: hex(n), ticket: hex(n * 7919) }); if (body.room) found[n] = body.room; }));
  }
  const rooms = Object.values(found);
  assert.equal(rooms.length, 6);
  for (const room of rooms) assert.equal(rooms.filter(other => other === room).length, 2);
});
test('one alone waits, and who left the lobby is not given to anybody', async () => {
  const page = open();
  assert.deepEqual((await page.ask('find', { player: hex(1), ticket: hex(1) })).body, { waiting: true });
  page.time += LIMITS.freshMs + 1;
  for (let i = 0; i < 4; i++) { page.time += 1000; assert.deepEqual((await page.ask('find', { player: hex(2), ticket: hex(2) })).body, { waiting: true }); }
});

test('a handle belongs to one player, for good', async () => {
  const page = open(), mine = await page.claim(1, 'yoga77');
  assert.match(mine.pass, /^[0-9a-f]{32}$/);
  assert.deepEqual(await page.claim(2, 'yoga77'), { refused: 'taken' });
  assert.deepEqual(await page.claim(1, 'other_name'), mine); // the first one stays
  for (const handle of ['admin', 'bot', 'kontol99']) assert.deepEqual(await page.claim(3, handle), { refused: 'name' }, handle);
  for (const handle of ['ab', 'Yoga', 'a b c', '12345', 'x'.repeat(16), '__proto__', null]) assert.equal(!isHandle(handle) || handle === '__proto__', true);
  assert.ok(!page.file.includes(hex(1)));
});
test('an invitation reaches the handle, and can be taken', async () => {
  const page = open(), rina = await page.claim(1, 'rina'), budi = await page.claim(2, 'budi');
  const from = { player: hex(1), ...rina, look: 'hijab' }, to = { player: hex(2), ...budi };
  assert.deepEqual((await page.ask('invite', { ...from, to: 'budi', room: 'abcdefghij' })).body, { sent: true });
  assert.deepEqual((await page.ask('inbox', to)).body, { invite: { from: 'rina', look: 'hijab', room: 'abcdefghij', buffet: 1 } });
  assert.deepEqual((await page.ask('inbox', { ...to, answered: 'abcdefghij' })).body, { invite: null });
  assert.deepEqual((await page.ask('inbox', to)).body, { invite: null });
});
test('a no is told to who invited, and is not asked again for a while; an invitation expires', async () => {
  const page = open(), from = { player: hex(1), ...await page.claim(1, 'rina'), look: 'hijab' }, to = { player: hex(2), ...await page.claim(2, 'budi') };
  await page.ask('invite', { ...from, to: 'budi', room: 'abcdefghij' });
  await page.ask('inbox', { ...to, answered: 'abcdefghij', declined: true });
  assert.equal((await page.sync(1, 'a', { phase: 'wait' })).other.phase, 'no');
  assert.deepEqual((await page.ask('invite', { ...from, to: 'budi', room: 'abcdefghik' })).body, { refused: 'busy' });
  page.time += (LIMITS.declinedSeconds + 1) * 1000;
  assert.deepEqual((await page.ask('invite', { ...from, to: 'budi', room: 'abcdefghik' })).body, { sent: true });
  page.time += (LIMITS.inviteSeconds + 1) * 1000;
  assert.deepEqual((await page.ask('inbox', to)).body, { invite: null });
});
test('nobody invites in another\'s name, reads another\'s invitations, or floods', async () => {
  const page = open(), rina = await page.claim(1, 'rina'); await page.claim(2, 'budi');
  assert.equal((await page.ask('invite', { player: hex(3), handle: 'rina', pass: rina.pass, to: 'budi', room: 'abcdefghij' })).status, 403);
  assert.equal((await page.ask('inbox', { player: hex(3), handle: 'budi', pass: hex(9) })).status, 403);
  const from = { player: hex(1), ...rina }, answers = [];
  assert.deepEqual((await page.ask('invite', { ...from, to: 'rina', room: 'abcdefghij' })).body, { refused: 'self' });
  assert.deepEqual((await page.ask('invite', { ...from, to: 'nobody', room: 'abcdefghij' })).body, { refused: 'unknown' });
  for (let i = 0; i < 6; i++) answers.push((await page.ask('invite', { ...from, to: 'budi', room: 'abcdefghij' })).body);
  assert.deepEqual([answers[0], answers[5]], [{ sent: true }, { refused: 'busy' }]);
});

test('online: each phone once and never the one who asks, gone after the window, and told to the other instances', async () => {
  const page = open(), say = async (n, where = page) => (await where.ask('online', { player: hex(n) })).body.online;
  assert.deepEqual([await say(1), await say(1), await say(2)], [0, 0, 1]);
  const other = open(); other.kept = page.kept; // another instance on the same cache
  page.time += LIMITS.onlineShareMs; other.time = page.time; await say(1);
  assert.equal(await say(3, other), 2);
  assert.ok(![...page.kept.values()].some(({ text }) => text.includes(hex(1))), 'no id of a player is kept');
  page.time += LIMITS.onlineMs - LIMITS.onlineShareMs; // 2 was silent all this time
  assert.equal(await say(1), 1); // the 3 that the other instance wrote down
  page.time += LIMITS.onlineMs; assert.equal(await say(4), 0);
});
test('who looks for an opponent is told to the others by name, never by a secret, and not to themself', async () => {
  const page = open(), online = async n => (await page.ask('online', { player: hex(n) })).body.seekers;
  await page.ask('find', { player: hex(1), ticket: hex(101), name: 'Sari', look: 'hijab' });
  const seen = await online(2);
  assert.deepEqual([seen.length, seen[0].name, Object.keys(seen[0])], [1, 'Sari', ['id', 'name', 'look']]); assert.match(seen[0].id, /^[0-9a-f]{12}$/);
  assert.ok(!JSON.stringify(seen).includes(hex(101))); assert.deepEqual(await online(1), []);
  page.time += 15000; assert.deepEqual(await online(2), []); // gone again
});
test('a yes to who looks: one only, both in one room; too late, left or made up is said so', async () => {
  const page = open(), find = async () => (await page.ask('find', { player: hex(1), ticket: hex(101), name: 'Sari', buffet: 2 })).body;
  const yes = async (n, seeker) => (await page.ask('accept', { player: hex(n), ticket: hex(100 + n), seeker, buffet: 2 })).body;
  await find(); const [{ id }] = (await page.ask('online', { player: hex(2) })).body.seekers;
  assert.deepEqual([await yes(2, id), await yes(3, id), await yes(4, 'f'.repeat(12))], [{ waiting: true }, { gone: true }, { gone: true }]);
  page.time += 1500; const seeker = await find(), other = await yes(2, id);
  assert.equal(seeker.room, other.room); assert.deepEqual([seeker.seat, other.seat].sort(), ['a', 'b']); assert.equal(other.buffet, 2);
  assert.deepEqual((await page.ask('online', { player: hex(5) })).body.seekers, []); // taken: nobody else is asked
  page.time += 20000; assert.deepEqual(await yes(6, id), { gone: true });
  assert.equal((await page.ask('accept', { player: hex(2), seeker: id })).status, 400);
  assert.equal((await page.ask('accept', { player: hex(2), ticket: hex(9), seeker: 'x' })).status, 400);
});
test('a yes that the seeker never hears does not wait for ever', async () => {
  const page = open(); await page.ask('find', { player: hex(1), ticket: hex(101) });
  const [{ id }] = (await page.ask('online', { player: hex(2) })).body.seekers, yes = async () => (await page.ask('accept', { player: hex(2), ticket: hex(102), seeker: id })).body;
  assert.deepEqual(await yes(), { waiting: true }); page.time += LIMITS.callMs; assert.deepEqual(await yes(), { gone: true });
});
test('asking who looks reads the lobby once in ten seconds, however many ask', async () => {
  const page = open(); let reads = 0; const get = page.kept.get.bind(page.kept);
  page.kept.get = key => { if (key === 'lobby') reads++; return get(key); };
  for (let second = 0; second < 60; second++) { page.time += 1000; for (let n = 1; n < 6; n++) await page.ask('online', { player: hex(n) }); }
  assert.ok(reads <= 7, `${reads} reads in a minute`);
});
test('online costs one write a minute however many ask, leaves half of the day to the matches, and breaks nothing', async () => {
  const page = open(); let writes = 0; const set = page.kept.set.bind(page.kept);
  page.kept.set = (...entry) => { writes++; return set(...entry); };
  for (let second = 0; second < 600; second += 2) { page.time += 2000; await page.ask('online', { player: hex(second % 100 + 1) }); }
  assert.ok(writes >= 9 && writes <= 11, `${writes} writes in ten minutes`);
  assert.ok(24 * 60 < LIMITS.writesPerDay * .3);
  const late = open();
  late.kept.set('used:2026-12-31', { text: JSON.stringify({ reads: 0, writes: LIMITS.writesPerDay * LIMITS.onlineBudget }), until: Infinity });
  assert.deepEqual((await late.ask('online', { player: hex(1) })).body, { online: null, seekers: [] });
  assert.equal(late.kept.has('online'), false);
  assert.equal((await late.ask('find', { player: hex(1), ticket: hex(1) })).status, 200);
  const down = open(); down.kept.get = () => { throw new Error('down'); };
  assert.deepEqual((await down.ask('online', { player: hex(1) })).body, { online: null, seekers: [] });
});
test('the day\'s share of the free plan is never passed; rounds under way go on a little longer', async () => {
  const page = open();
  page.kept.set('used:2026-12-31', { text: JSON.stringify({ reads: 0, writes: LIMITS.writesPerDay * .9 }), until: Infinity });
  assert.equal((await page.ask('find', { player: hex(1), ticket: hex(1) })).status, 429);
  assert.deepEqual(await page.sync(1, 'a', { phase: 'play' }), { other: null, full: false });
  const spent = open();
  spent.kept.set('used:2026-12-31', { text: JSON.stringify({ reads: 0, writes: LIMITS.writesPerDay }), until: Infinity });
  assert.deepEqual(await spent.sync(1, 'a', { phase: 'play' }), { error: 'full' });
});
test('ten phones on one wifi are all answered; one phone that asks without end is not', async () => {
  const page = open(), wifi = { 'x-forwarded-for': '9.9.9.9' }, wait = n => page.ask('find', { player: hex(n), ticket: hex(n) }, wifi);
  for (let turn = 0; turn < 30; turn++) for (let n = 1; n <= 10; n++) assert.equal((await wait(n)).status, 200);
  const answers = [];
  for (let i = 0; i <= LIMITS.perMinute; i++) answers.push((await wait(11)).status);
  assert.deepEqual([answers.at(-2), answers.at(-1)], [200, 429]);
  assert.equal((await wait(12)).status, 200);
});
test('who only waits in a room is written down now and then, and at once when the round begins', async () => {
  const page = open(), at = () => JSON.parse(page.kept.get('room:abcdefghij:a').text), begun = page.time;
  await page.sync(1, 'a', { phase: 'wait' });
  page.time += 8000; await page.sync(1, 'a', { phase: 'wait' }); assert.equal(at().at, begun);
  page.time += 8000; await page.sync(1, 'a', { phase: 'wait' }); assert.equal(at().at, page.time);
  page.time += 1000; await page.sync(1, 'a', { phase: 'play' }); assert.deepEqual([at().phase, at().at], ['play', page.time]);
});
test('asks from elsewhere or without sense are refused', async () => {
  const page = open();
  assert.equal((await page.ask('find', { player: hex(1), ticket: hex(1) }, { origin: 'https://example.com' })).status, 403);
  for (const [action, body] of [['constructor', { player: hex(1) }], ['find', { player: 'x' }], ['find', { player: hex(1) }], ['sync', { player: hex(1), look: 'alien' }]]) assert.equal((await page.ask(action, body)).status, 400);
});
