'use strict';
// api/: what the leaderboard's server takes, keeps and tells. The store is a stand-in in memory.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const Board = require('../api/_board.js');
const { createHandler } = require('../api/_handler.js');
const { STYLES, playRound } = require('./players.js');
const { Rival } = require('../src/rival.js');

const HOST = 'piring.admuiux.com', NOON = Date.parse('2026-12-31T05:00:00Z');
const player = n => n.toString(16).padStart(32, '0');
const report = game => ({ score: game.score, ending: game.endReason, seconds: Math.round(game.time * 100) / 100, lost: game.lost, centred: game.centred,
  golden: game.golden, caught: game.caught, pile: game.pile.map(dish => dish.kind) });
const simple = dishes => ({ score: 0, ending: 'party', seconds: 75, lost: 0, centred: 0, golden: 0, caught: 0, pile: Array(dishes).fill('nasi') });
const roundOf = dishes => { const round = simple(dishes); return { ...round, score: Board.scoreRange(round).lowest }; };

function memoryStore() {
  let text = null, version = 0;
  return { writes: 0, text: () => text,
    async read() { const found = text && { board: JSON.parse(text), version }; await null; return found; },
    async write(board, read) { await null; if ((read || 0) !== version) return false; text = JSON.stringify(board); version++; this.writes++; return true; } };
}
function open({ store = memoryStore(), now = () => NOON } = {}) {
  const handler = createHandler({ store, now, wait: async () => {} });
  const call = async (method, body, headers = {}) => {
    const answer = { headers: {} };
    const response = { setHeader: (name, value) => { answer.headers[name] = value; }, status(code) { answer.status = code; return this; }, json(value) { answer.body = value; } };
    await handler({ method, body, headers: { host: HOST, origin: `https://${HOST}`, 'content-type': 'application/json',
      'content-length': String(JSON.stringify(body || '').length), 'x-forwarded-for': '203.0.113.7', ...headers } }, response);
    return answer;
  };
  return { store, get: () => call('GET'), post: (body, headers) => call('POST', body, headers),
    send: (n, round, name = `tamu ${n}`, look = 'hijab') => call('POST', { player: player(n), name, look, round }, { 'x-forwarded-for': `198.51.100.${n % 250}` }) };
}

test('the server knows the guests of the drawings', () => {
  const page = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/drawings.js'), 'utf8'), page);
  assert.deepEqual(Board.LOOKS, [...vm.runInContext('ART.LOOKS', page)]);
});

test('every round that can be played is believed', () => {
  for (const [name, style] of Object.entries(STYLES)) for (let seed = 1; seed <= 60; seed++) {
    const round = report(playRound(style, seed * 91));
    if (round.pile.length) assert.ok(Board.isPossible(round), `${name} ${seed}: ${JSON.stringify(round)}`);
  }
});

test('a score the game cannot give is refused', () => {
  const real = report(playRound(STYLES.bold, 1037));
  assert.ok(Board.isPossible(real));
  const highest = Board.scoreRange(real).highest;
  for (const change of [{ score: highest + 1 }, { score: 999999 }, { score: 1 }, { score: real.score + .5 }, { score: String(real.score) }, { score: NaN }, { pile: [] },
    { pile: ['__proto__'] }, { pile: Array(100).fill('escampur') }, { golden: 60, centred: 60 }, { seconds: 20 }, { seconds: 900 }, { ending: 'won' }, { caught: 3 }, { lost: -1 }, { pile: 'nasi' }]) {
    assert.equal(Board.isPossible({ ...real, ...change }), false, JSON.stringify(change).slice(0, 80));
  }
  for (const nothing of [null, undefined, 5, 'x', [], {}]) assert.equal(Board.isPossible(nothing), false);
});

test('names: short, clean, and nothing that finds a person', () => {
  assert.equal(Board.cleanName('  Sari   Dewi '), 'Sari Dewi');
  assert.equal(Board.cleanName('x'.repeat(50)).length, 18);
  assert.equal(Board.cleanName('a\u202Eb\u200Bc\nd'), 'abcd');
  for (const name of ['', '   ', null, '081234567890', '0812-3456-789', 'sari@mail.com', 'judi.com', 'https://x', 'Anjing', '4njing', 'a n j i n g', 'annnjing', 'k0nt0l', 'asu', 'a.s.u', 'si babi', 'FUCK you', 'm3m3k99'])
    assert.equal(Board.cleanName(name), 'Tamu', String(name));
  for (const name of ['Asuransi', 'Yoshito', 'Kue Pukis', 'Taita', 'Colin', 'Anjani', 'Budi 😎', "Nur'aini", 'dimas_23', 'Tamu']) assert.equal(Board.cleanName(name), name);
});
test('two innocent words are not joined into a rude one, scraps of a word are', () => {
  for (const name of ['Bang Satria', 'bang_satria', 'Dian Jingga', 'Raden Toto', 'Melon Tea', 'Titi T', 'Pepe K', 'Pak RT 05', 'Bu Tini'])
    assert.equal(Board.cleanName(name), name);
  for (const name of ['anj ing', 'kon tol', 'a su', 'pak a n j i n g', 'a_s_u', '4 n j 1 n g', 'dian anjing', 'bangsat satria']) assert.equal(Board.cleanName(name), 'Tamu', name);
});
test('a rude word split by a space is caught, names that only look like it stay', () => {
  for (const name of ['Kont ol', 'ngen tot', 'Bang Sat', 'bang sat']) assert.equal(Board.cleanName(name), 'Tamu', name);
  for (const name of ['Bang Satria', 'Dian Jingga', 'Titi T', 'Pepe K']) assert.equal(Board.cleanName(name), name);
});
test('no name the game itself gives is taken for a rude one', () => {
  for (const name of [...Rival.MEN, ...Rival.WOMEN]) for (let n = 10; n < 100; n++) assert.equal(Board.cleanName(`${name.toLowerCase()}${n}`), `${name.toLowerCase()}${n}`);
});

test('the best comes first, a player stands once, and on a tie the earlier one is ahead', async () => {
  const page = open();
  await page.send(1, roundOf(10)); await page.send(2, roundOf(20)); await page.send(3, roundOf(10));
  const answer = await page.send(1, roundOf(5));
  assert.deepEqual(answer.body.today.top.map(entry => entry.name), ['tamu 2', 'tamu 1', 'tamu 3']);
  assert.deepEqual(answer.body.all.mine, { rank: 2, name: 'tamu 1', look: 'hijab', score: roundOf(10).score, next: { name: 'tamu 2', score: roundOf(20).score } });
  const { mine } = (await page.send(3, roundOf(30))).body.today;
  assert.deepEqual([mine.rank, mine.next], [1, null]);
});
test('a worse round writes nothing; a new name or guest does, and the score stays', async () => {
  const page = open();
  await page.send(1, roundOf(10)); await page.send(1, roundOf(9));
  assert.equal(page.store.writes, 1);
  const { body } = await page.send(1, roundOf(3), 'Sari', 'cewek');
  assert.deepEqual(body.all.top, [{ name: 'Sari', look: 'cewek', score: roundOf(10).score }]);
});
test('today starts anew at midnight in Jakarta, all time stays', async () => {
  let time = Date.parse('2026-12-31T16:59:00Z');
  const page = open({ now: () => time });
  await page.send(1, roundOf(10));
  time += 2 * 60000;
  const { body } = await page.get();
  assert.deepEqual([body.today.top.length, body.all.top.length], [0, 1]);
  const next = (await page.send(1, roundOf(4))).body;
  assert.deepEqual([next.today.mine.score, next.all.mine.score], [roundOf(4).score, roundOf(10).score]);
});
test('20 are shown, and who stands lower is told the own place', async () => {
  const page = open();
  for (let n = 1; n <= 25; n++) await page.send(n, roundOf(40 - n));
  const { body } = await page.post({ player: player(25) });
  assert.equal(body.today.top.length, 20);
  assert.equal(body.today.mine.rank, 25);
  assert.equal((await page.get()).body.today.mine, null);
});
test('rounds that arrive at the same moment are all kept', async () => {
  const page = open();
  const answers = await Promise.all([1, 2, 3, 4].map(n => page.send(n, roundOf(n + 5))));
  assert.deepEqual(answers.map(answer => answer.status), [200, 200, 200, 200]);
  assert.equal((await page.get()).body.all.top.length, 4);
});

test('nothing personal is kept or told: no address, no player number', async () => {
  const page = open(), answer = await page.send(7, roundOf(8));
  assert.doesNotMatch(page.store.text(), /198\.51\.100|203\.0\.113/);
  assert.ok(!page.store.text().includes(player(7)));
  const id = JSON.parse(page.store.text()).all[0].id;
  assert.ok(!JSON.stringify(answer.body).includes(id));
});
test('asks that are not the game\'s are refused', async () => {
  const page = open(), good = { player: player(1), name: 'a', look: 'cowok', round: roundOf(5) };
  assert.equal((await page.post(good, { origin: 'https://example.com' })).status, 403);
  assert.equal((await page.post(good, { origin: undefined })).status, 403);
  assert.equal((await page.post(good, { 'content-length': '99999' })).status, 400);
  assert.equal((await page.post(good, { 'content-type': 'text/plain' })).status, 400);
  assert.equal((await page.post({ ...good, player: '../x' })).status, 400);
  assert.equal((await page.post({ ...good, look: 'alien' })).status, 422);
  assert.equal((await page.post({ ...good, round: { ...good.round, score: 90000 } })).status, 422);
  assert.equal((await page.post(null)).status, 400);
  assert.equal(page.store.writes, 0);
});
test('one address: 30 asks a minute, 150 writes a day', async () => {
  let time = NOON;
  const page = open({ now: () => time }), statuses = [];
  for (let i = 0; i < 31; i++) statuses.push((await page.post({ player: player(1) })).status);
  assert.deepEqual([statuses[29], statuses[30]], [200, 429]);
  const board = Board.emptyBoard(), write = n => Board.submit(board, { player: player(n), address: 'one', name: 'a', look: 'cowok', score: n + 1 }, NOON, () => 'salt');
  for (let n = 0; n < Board.LIMITS.writesPerAddress; n++) assert.equal(write(n), 'saved');
  assert.equal(write(999), 'busy');
});
test('before the free plan runs out the board stops writing, and is still shown', async () => {
  const board = { ...Board.emptyBoard(), writes: { '2026-12-10': Board.LIMITS.writesPerMonth } };
  const store = memoryStore(); await store.write(board, 0);
  const answer = await open({ store }).send(1, roundOf(5));
  assert.deepEqual([answer.status, answer.body.saved, store.writes], [200, false, 1]);
  const later = await open({ store, now: () => Date.parse('2027-01-11T05:00:00Z') }).send(1, roundOf(5));
  assert.equal(later.body.saved, true); // 31 days on
});
test('a store that fails is told as down, and never as an empty board', async () => {
  const fail = async () => { throw new Error('store'); }, error = console.error;
  console.error = () => {};
  try {
    const page = open({ store: { read: fail, write: fail } });
    assert.deepEqual([(await page.get()).status, (await page.send(1, roundOf(5))).status], [503, 503]);
  } finally { console.error = error; }
});
