'use strict';
// src/leaderboard.js in the page: what it sends and when, what it draws, and that the game goes on without the server.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const { isPossible } = require('../api/_board.js');
const { STYLES, playRound } = require('./players.js');

const answer = (rank = 3, top = [{ name: 'Rina', look: 'cowok', score: 1234 }]) => ({ today: { top, mine: rank && { rank, name: 'a', look: 'cowok', score: 5, next: { name: 'Budi', score: 9 } } }, all: { top, mine: null } });
function open({ protocol = 'https:', webdriver = false, store = new Map(), storage = true, fetch, body = answer() } = {}) {
  const sent = [], parts = {}, refuse = () => { throw new Error('no storage'); };
  const makeElement = () => ({ hidden: true, textContent: '', className: '', dataset: {}, children: [], heard: {}, attributes: {},
    append(...items) { this.children.push(...items); }, replaceChildren(...items) { this.children = items; }, focus() {},
    setAttribute(name, value) { this.attributes[name] = value; }, addEventListener(type, listener) { this.heard[type] = listener; }, querySelectorAll: () => [] });
  const part = id => (parts[id] ??= makeElement());
  const page = vm.createContext({ location: { protocol }, navigator: { webdriver }, crypto, AbortController, setTimeout, clearTimeout,
    document: { getElementById: part, createElement: makeElement }, window: { addEventListener() {} },
    localStorage: storage ? { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) } : { getItem: refuse, setItem: refuse },
    ART: { LOOKS: ['cowok', 'hijab'] }, paintFace() {},
    fetch: (to, options) => { sent.push(options.body && JSON.parse(options.body)); return fetch ? fetch() : Promise.resolve({ ok: true, status: 200, json: async () => body }); } });
  for (const name of ['src/words.js', 'src/results.js', 'src/leaderboard.js']) vm.runInContext(read(name), page, { filename: name });
  return { sent, parts, part, store, page, board: vm.runInContext('Leaderboard', page) };
}
const round = (score, more = {}) => ({ score, endReason: 'toppled', time: 30.123, lost: 1, centred: 2, golden: 0, caught: 0, pile: [{ kind: 'nasi', x: 3 }, { kind: 'sate', x: 1 }], ...more });
const me = { name: 'Sari', look: 'hijab' };

test('a finished round goes out with the name, the guest and what proves the score, and the place comes back', async () => {
  const { board, sent, part, store } = open();
  await board.finished(round(27), me);
  assert.deepEqual(JSON.parse(JSON.stringify(sent[0])), { player: store.get('piring-kondangan.player'), ...me,
    round: { score: 27, ending: 'toppled', seconds: 30.12, lost: 1, centred: 2, golden: 0, caught: 0, pile: ['nasi', 'sate'] } });
  assert.match(sent[0].player, /^[0-9a-f]{32}$/);
  assert.equal(part('rank-place').textContent, '#3');
});
test('what the page sends of a real round is believed by the server', () => {
  const { board } = open();
  for (let seed = 1; seed < 20; seed++) assert.ok(isPossible(JSON.parse(JSON.stringify(board.report(playRound(STYLES.greedy, seed))))));
});
test('only news is sent: a better score, another name or guest', async () => {
  const { board, sent } = open();
  await board.finished(round(50), me); await board.finished(round(40), me); await board.finished(round(50), me);
  assert.equal(sent.length, 1);
  await board.finished(round(60), me); await board.finished(round(10), { ...me, look: 'cowok' });
  assert.equal(sent.length, 3);
  await board.finished(round(0, { pile: [] }), { ...me, name: 'x' }); // an empty plate is no score
  assert.equal(sent.length, 3);
});
test('a round that did not arrive goes along with the next one', async () => {
  let up = false;
  const { board, sent } = open({ fetch: () => up ? Promise.resolve({ ok: true, status: 200, json: async () => answer() }) : Promise.reject(new Error('offline')) });
  await board.finished(round(80), me);
  up = true;
  await board.finished(round(20), me);
  assert.deepEqual(sent.map(body => body.round.score), [80, 80]);
  await board.finished(round(20), me);
  assert.equal(sent.length, 2);
});
const settled = () => new Promise(done => setTimeout(done, 20));
test('a round that did not arrive goes out when the game is opened again, a day later too, and only once', async () => {
  const store = new Map(), away = open({ store, fetch: () => Promise.reject(new Error('offline')) });
  await away.board.finished(round(80), me);
  store.set('piring-kondangan.board', JSON.stringify({ ...JSON.parse(store.get('piring-kondangan.board')), day: '2026-01-01' }));
  const back = open({ store });
  back.board.start(); await settled();
  assert.deepEqual(back.sent.map(body => [body.name, body.look, body.round.score]), [['Sari', 'hijab', 80]]);
  const later = open({ store });
  later.board.start(); await settled();
  assert.equal(later.sent.length, 0);
  await later.board.finished(round(20), me);
  assert.equal(later.sent.filter(body => body && body.round).length, 0); // it may read the race, it sends no round
});
test('opening the board sends the round that waits, and shows the answer', async () => {
  let up = false;
  const { board, sent, part } = open({ fetch: () => up ? Promise.resolve({ ok: true, status: 200, json: async () => answer(1, [{ name: 'Sari', look: 'hijab', score: 80 }]) }) : Promise.reject(new Error('offline')) });
  board.start(); await board.finished(round(80), me);
  up = true;
  await part('board-open').heard.click();
  assert.deepEqual(sent.map(body => body.round && body.round.score), [80, 80]);
  assert.equal(part('board-list').children[0].children[2].textContent, 'Sari');
});
test('a waiting round the server refuses is let go, and the board still opens', async () => {
  let status = 0;
  const { board, sent, part } = open({ fetch: () => status === 0 ? Promise.reject(new Error('offline'))
    : Promise.resolve({ ok: sent.at(-1)?.round === undefined, status: sent.at(-1)?.round ? 422 : 200, json: async () => answer(0, [{ name: 'Budi', look: 'cowok', score: 9 }]) }) });
  board.start(); await board.finished(round(80), me);
  status = 1;
  await part('board-open').heard.click();
  assert.deepEqual(sent.map(body => !!(body && body.round)), [true, true, false]);
  assert.equal(part('board-list').children[0].children[2].textContent, 'Budi');
});
test('a better round that ends while the waiting one is on its way is not forgotten', { timeout: 5000 }, async () => {
  const store = new Map(), away = open({ store, fetch: () => Promise.reject(new Error('offline')) });
  await away.board.finished(round(40), me);
  let arrive, calls = 0;
  const back = open({ store, fetch: () => ++calls === 1 ? new Promise(done => { arrive = done; }) : Promise.reject(new Error('offline')) });
  back.board.start();
  await back.board.finished(round(90), me);
  arrive({ ok: true, status: 200, json: async () => answer() }); await settled();
  assert.equal(JSON.parse(store.get('piring-kondangan.board')).waiting.score, 90);
});
test('without the server, or without storage, a round still ends quietly', async () => {
  for (const fetch of [() => Promise.reject(new Error('down')), () => { throw new Error('missing'); }, () => Promise.resolve({ ok: false, status: 503 }),
    () => Promise.resolve({ ok: true, status: 200, json: async () => { throw new Error('html'); } }), () => Promise.resolve({ ok: true, status: 200, json: async () => ({}) })]) {
    const { board, part } = open({ fetch });
    await board.finished(round(30), me);
    assert.equal(part('rank-place').textContent, '');
  }
  const { board, sent } = open({ storage: false });
  await board.finished(round(30), me); await board.finished(round(20), me);
  assert.equal(sent.length, 1);
});
test('opened from disk or driven by a script: no buttons, nothing sent', async () => {
  for (const where of [{ protocol: 'file:' }, { protocol: 'http:' }, { webdriver: true }]) {
    const { board, sent, part } = open(where);
    board.start(); await board.finished(round(30), me);
    assert.deepEqual([part('board-open').hidden, part('rank').hidden, sent.length], [true, true, 0]);
  }
});
test('the buttons appear, open the board, and closing tells main.js', async () => {
  const { board, part } = open({ body: answer(0, [{ name: 'Budi', look: 'cowok', score: 1234 }]) });
  let closed = 0;
  board.start(() => closed++);
  assert.deepEqual([part('board-open').hidden, part('rank').hidden], [false, false]);
  await part('board-open').heard.click();
  assert.ok(board.isOpen());
  assert.deepEqual(part('board-list').children[0].children.map(child => child.textContent), ['1', '', 'Budi', '1.234']);
  part('board-close').heard.click();
  assert.deepEqual([board.isOpen(), closed], [false, 1]);
});
const strip = (page, id) => [page.part(`${id}-lead`).textContent, page.part(`${id}-chase`).textContent];
const raceBody = (mine, ...scores) => ({ today: { top: scores.map(([name, score]) => ({ name, score, look: 'cowok' })), mine }, all: { top: [], mine: null } });
const playedToday = () => { const day = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); return new Map([['piring-kondangan.player', 'a'.repeat(32)], ['piring-kondangan.board', JSON.stringify({ day, score: 50, name: 'Sari', look: 'hijab' })]]); };
test('start screen: the leader and the score to beat, the own place and what is short of the next', async () => {
  const cases = [
    [raceBody(null, ['Rina', 1234], ['Budi', 80]), ['Rina · 1.234', 'Juara hari ini. Bisa ngalahin?']],
    [raceBody({ rank: 3, score: 50, next: { name: 'Budi', score: 80 } }, ['Rina', 1234], ['Budi', 80], ['Sari', 50]), ['Rina · 1.234', 'Kamu #3 · 31 poin lagi ke #2']],
    [raceBody({ rank: 1, score: 90, next: null }, ['Sari', 90], ['Budi', 80]), ['Kamu juara hari ini!', 'Budi ngejar, beda 10']],
    [raceBody({ rank: 1, score: 90, next: null }, ['Sari', 90]), ['Kamu juara hari ini!', 'Belum ada yang ngejar']],
    [raceBody(null), ['Jadi yang pertama hari ini!', '']]];
  for (const [body, lines] of cases) { const page = open({ body }); page.board.start(); await page.board.refresh(); assert.deepEqual(strip(page, 'board-open'), lines); }
});
test('result: the place of today on the cup, and nothing without one', async () => {
  const page = open({ store: playedToday(), body: raceBody({ rank: 3, score: 50, next: { name: 'Budi', score: 80 } }, ['Rina', 1234], ['Budi', 80], ['Sari', 50]) });
  await page.board.finished(round(50), me); assert.equal(page.part('rank-place').textContent, '#3');
  await page.board.finished(round(20), me); assert.equal(page.part('rank-place').textContent, '#3');
  assert.equal(page.sent.length, 1); assert.equal(page.sent[0].round, undefined); // read once, written never
});
test('the race reads little: the answer for everyone until there is a score today, and once a minute', async () => {
  const stranger = open(); await stranger.board.refresh(); await stranger.board.refresh();
  assert.deepEqual(stranger.sent, [undefined]); assert.equal(stranger.store.size, 0);
  const known = open({ store: playedToday() }); await known.board.refresh();
  assert.deepEqual(Object.keys(known.sent[0]), ['player']);
});
test('a board that cannot be read leaves the plain button, which still opens it', async () => {
  const page = open({ fetch: () => Promise.reject(new Error('down')) });
  page.board.start(); await page.board.refresh();
  assert.deepEqual([...strip(page, 'board-open'), page.part('board-open').hidden], ['', '', false]);
  await page.part('board-open').heard.click(); assert.ok(page.board.isOpen());
});
test('names are put in as text, never as HTML', async () => {
  const { board, part } = open({ body: answer(0, [{ name: '<img src=x onerror=alert(1)>', look: '"><b>', score: 'x' }]) });
  board.start(); await part('board-open').heard.click();
  const [, face, who, points] = part('board-list').children[0].children;
  assert.deepEqual([who.textContent, face.dataset.look, points.textContent], ['<img src=x onerror=alert(1)>', 'cowok', '0']);
  assert.doesNotMatch(read('src/leaderboard.js'), /innerHTML|insertAdjacentHTML|outerHTML/);
});
test('below the top the own place has a line of its own; a board that is down says so', async () => {
  const low = open({ body: answer(25, [{ name: 'Budi', look: 'cowok', score: 9 }]) });
  low.board.start(); await low.part('board-open').heard.click();
  assert.equal(low.part('board-mine').children[0].children[0].textContent, '25');
  const down = open({ fetch: () => Promise.reject(new Error('down')) });
  down.board.start(); await down.part('board-open').heard.click();
  assert.equal(down.part('board-note').textContent, 'Papannya lagi nggak kebuka.');
});
test('the page hides both buttons until the board is there, and has its words', () => {
  const html = read('index.html'), { board } = require('../src/words.js').WORDS;
  for (const id of ['board-open', 'rank', 'board']) assert.match(html, new RegExp(`id="${id}"[^>]* hidden>`), id);
  for (const words of [board.today, board.all, board.note]) assert.ok(html.includes(`>${words}<`), words);
  for (const words of [board.title, board.close]) assert.ok(html.includes(`aria-label="${words}"`), words);
});
