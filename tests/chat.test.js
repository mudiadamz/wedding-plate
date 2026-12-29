'use strict';
// The chat of the lobby: api/_chat.js on a stand-in for the cache, and src/chat.js in the page against it. Time in the page runs 30 times faster.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { createChat, LIMITS, cleanText, refusalOf, nameOf } = require('../api/_chat.js');
const Duel = require('../api/_duel.js'), { Rival } = require('../src/rival.js'), { WORDS } = require('../src/words.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), html = read('index.html');
const HOST = 'piring.admuiux.com', hex = n => n.toString(16).padStart(32, '0');

function open({ kept = new Map(), isOpen = true, clock = null } = {}) {
  const page = { time: Date.parse('2026-12-31T05:00:00Z'), kept, reads: 0, writes: 0, isUp: true }, now = clock || (() => page.time);
  const cache = { get: async key => { page.reads++; if (!page.isUp) throw new Error('down'); const found = kept.get(key); return found && found.until > now() ? JSON.parse(found.text) : null; },
    set: async (key, value, { ttl }) => { page.writes++; kept.set(key, { text: JSON.stringify(value), until: now() + ttl * 1000 }); } };
  const handler = createChat({ cache, secret: () => 'secret', isOpen, now });
  page.raw = async (body, headers = {}) => { const answer = {};
    await handler({ method: 'POST', body, headers: { host: HOST, origin: `https://${HOST}`, 'content-type': 'application/json', 'content-length': String(JSON.stringify(body).length), 'x-forwarded-for': body.player, ...headers } },
      { setHeader() {}, status(code) { answer.status = code; return this; }, json(value) { answer.body = value; } });
    return answer; };
  page.ask = async (n, action, more = {}, headers) => (await page.raw({ action, player: hex(n), name: `tamu ${n}`, buffet: 2, ...more }, headers)).body;
  page.texts = async n => (await page.ask(n, 'read')).messages.map(({ text }) => text);
  return page;
}

test('what one writes the others read, newest first, with no number or address of anybody', async () => {
  const page = open();
  await page.ask(1, 'say', { text: ' halo   semua ' }); page.time += 4000; await page.ask(2, 'say', { text: 'gas!' });
  const { messages } = await page.ask(3, 'read');
  assert.deepEqual(messages.map(({ name, text, isMine }) => [name, text, !!isMine]), [['tamu 2', 'gas!', false], ['tamu 1', 'halo semua', false]]);
  assert.equal((await page.ask(1, 'read')).messages[1].isMine, true);
  const stored = [...page.kept.values()].map(({ text }) => text).join() + JSON.stringify(messages);
  for (const n of [1, 2]) assert.ok(!stored.includes(hex(n)));
});
test('links, numbers, accounts, bad words and gambling are refused, also in disguise; talk is not', () => {
  for (const text of ['cek www.menang', 'https://a.b', 'hoki.com', 'hoki . com', 'hoki dot com', 'hoki titik com', 'wa.me/62', 'follow @sari_cantik', 'sari@mail', '0812 3456 7890', '+62-812-3456-789',
    'nol delapan satu dua tiga empat lima enam tujuh delapan', '０８１２３４５６７８９']) assert.equal(refusalOf(cleanText(text)), 'link', text);
  for (const text of ['dasar anjing', 'k0nt0l', 'a n j i n g', 'g.a.c.o.r', 'slot online', 'main sl0t yuk', 'GACORRR bos', 'judi yuk', 'maxwin', 'depo 10rb', 'hoki77', 'open bo', 'ｇａｃｏｒ', 'an\u200bjing', 'scatter']) assert.equal(refusalOf(cleanText(text)), 'rude', text);
  for (const text of ['halo semua', 'siapa mau tanding?', 'skorku 2.700, kamu 3.100', 'aku dapet Bandar Lumpia', 'tempe pekat enak', 'gas. yuk main', 'wkwkwk 😂😂', 'jam 20.30 ya', 'rina88 jago', 'pempek sama es dawet', 'dua tiga kali lagi', 'aku di Medan, kamu?'])
    assert.equal(refusalOf(cleanText(text)), null, text);
  for (const title of require('../src/results.js').TITLES) assert.equal(refusalOf(title.title), null, title.title);
  for (const name of [...Rival.MEN, ...Rival.WOMEN]) for (const n of [10, 77, 88, 99]) assert.equal(nameOf(`${name.toLowerCase()}${n}`), `${name.toLowerCase()}${n}`);
  for (const name of ['admin', 'Bot', 'admuiux', 'gacor88', 'x.com']) assert.equal(nameOf(name), 'Tamu', name);
});
test('80 letters, no hidden characters', () => {
  assert.equal([...cleanText('😂'.repeat(200))].length, 80); assert.equal(cleanText('a\u202Eb\nc\u0000d'), 'ab cd'); assert.equal(cleanText({}.x), '');
});
test('a player cannot flood, nor many players from one address, nor by saying it again', async () => {
  const page = open(), say = async (n, text, headers) => (await page.ask(n, 'say', { text }, headers)).refused || 'ok';
  assert.deepEqual([await say(1, 'a'), await say(1, 'b')], ['ok', 'slow']);
  page.time += 4000; assert.equal(await say(1, 'a'), 'slow'); // the same again
  const answers = []; for (let i = 0; i < 6; i++) { page.time += 4000; answers.push(await say(1, `pesan ${i}`)); }
  assert.deepEqual(answers, ['ok', 'ok', 'ok', 'ok', 'slow', 'slow']);
  const other = open({ kept: page.kept }); other.time = page.time; await other.ask(2, 'read'); assert.equal((await other.ask(1, 'say', { text: 'x' })).refused, 'slow'); // on another instance too
  page.time += 3600000; const same = { 'x-forwarded-for': '1.2.3.4' }; let sent = 0;
  for (let n = 10; n < 30; n++) if (await say(n, 'hai', same) === 'ok') sent++;
  assert.equal(sent, LIMITS.addressPerMinute);
});
test('the last forty, for an hour; two at once on two instances are both kept', async () => {
  const page = open();
  for (let n = 1; n <= 50; n++) { page.time += 1000; await page.ask(n, 'say', { text: `pesan ${n}` }); }
  let texts = await page.texts(1); assert.deepEqual([texts.length, texts[0]], [40, 'pesan 50']);
  page.time += LIMITS.messageMs; assert.deepEqual(await page.texts(1), []);
  const one = open(), two = open({ kept: one.kept }); await one.texts(1); await two.texts(2);
  await Promise.all([one.ask(1, 'say', { text: 'satu' }), two.ask(2, 'say', { text: 'kedua' })]);
  for (let i = 0; i < 4; i++) { one.time += 11000; two.time = one.time; await one.texts(1); await two.texts(2); }
  assert.deepEqual([(await one.texts(1)).sort(), (await two.texts(2)).sort()], [['kedua', 'satu'], ['kedua', 'satu']]);
});
test('a challenge: the first who accepts plays, both get one room, and it is gone from the chat', async () => {
  const page = open(), { dare: id } = await page.ask(1, 'dare');
  assert.ok((await page.ask(2, 'read')).messages[0].isDare); assert.equal((await page.ask(1, 'read', { dare: id })).match, undefined);
  assert.deepEqual([await page.ask(1, 'take', { id }), await page.ask(2, 'take', { id }), await page.ask(3, 'take', { id })], [{ gone: true }, { waiting: true }, { gone: true }]);
  page.time += 1200;
  const taker = (await page.ask(2, 'take', { id })).match, writer = (await page.ask(1, 'read', { dare: id })).match;
  assert.equal(taker.room, writer.room); assert.match(taker.room, /^[0-9a-z]{10}$/); assert.deepEqual([writer.seat, taker.seat, taker.buffet], ['a', 'b', 2]);
  assert.deepEqual((await page.ask(3, 'read')).messages, []);
  page.time += 4000; const next = (await page.ask(1, 'dare')).dare; await page.ask(2, 'undare', { id: next });
  assert.equal((await page.ask(2, 'read')).messages.length, 1); // only its writer can take it back
  page.time += LIMITS.dareMs; assert.deepEqual([(await page.ask(2, 'read')).messages.length, await page.ask(2, 'take', { id: next })], [0, { gone: true }]);
});
test('a whole day of a full chat stays within its share, which leaves the matches theirs', async () => {
  assert.ok((LIMITS.writesPerDay + Duel.LIMITS.writesPerDay) * 30 < 200000 && (LIMITS.readsPerDay + Duel.LIMITS.readsPerDay) * 30 < 1000000);
  const page = open(); page.time = Date.parse('2026-12-30T17:00:00Z'); let closed = 0, rest = 0; // midnight in Jakarta
  for (let n = 0; n < 24 * 900 - 5; n++) { page.time += 4000; const { closed: isClosed } = await page.ask(1, 'read'); if (isClosed) closed++; if (n % 8 === 0 && (await page.ask(100 + n, 'say', { text: `hai ${n}` })).refused === 'rest') rest++; }
  assert.ok(page.writes <= LIMITS.writesPerDay + 100 && page.reads <= LIMITS.readsPerDay + 20, `${page.writes} writes, ${page.reads} reads`);
  assert.ok(closed > 0 && rest > 0); page.time += 60000; assert.ok((await page.ask(1, 'read')).messages); // the next day
});
test('switched off, broken, or asked from elsewhere', async () => {
  const off = open({ isOpen: false }); assert.deepEqual([await off.ask(1, 'read'), await off.ask(1, 'say', { text: 'hai' }), off.reads + off.writes], [{ closed: 'off' }, { closed: 'off' }, 0]);
  const down = open(); down.isUp = false; assert.equal((await down.raw({ action: 'read', player: hex(1) })).status, 503);
  const page = open(); assert.equal((await page.raw({ action: 'read', player: hex(1) }, { origin: 'https://example.com' })).status, 403);
  for (const body of [{ action: 'read', player: 'x' }, { action: 'constructor', player: hex(1) }, { action: 'take', player: hex(1), id: 'x' }]) assert.equal((await page.raw(body)).status, 400);
  assert.equal(typeof JSON.parse(read('chat.json')).isOpen, 'boolean');
});

// ----- the page -----
const FAST = 30, begun = Date.now(), fastNow = () => begun + (Date.now() - begun) * FAST;
class FastDate extends Date { static now() { return fastNow(); } }
function phone(host, name, n) {
  const parts = {}, store = new Map(), heard = {};
  const make = id => ({ id, hidden: false, inert: false, value: '', textContent: '', className: '', children: [], heard: {}, attributes: {}, setAttribute(key, value) { this.attributes[key] = value; }, append(...all) { this.children.push(...all); },
    replaceChildren(...all) { this.children = all; }, focus() {}, blur() {}, addEventListener(type, run) { this.heard[type] = run; } });
  const part = id => (parts[id] ??= Object.assign(make(id), { hidden: new RegExp(`id="${id}"[^>]* hidden`).test(html) }));
  const me = { part, store, heard, joined: [], comes: true, asked: [] };
  const page = vm.createContext({ Date: FastDate, AbortController, clearTimeout, setTimeout: (run, ms) => setTimeout(run, ms / FAST).unref(), window: { addEventListener: (type, run) => { heard[type] = run; } },
    document: { getElementById: part, visibilityState: 'visible', createElement: make, createElementNS: (space, tag) => make(tag) }, localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    WORDS, playerName: name, Rules: { BUFFET: 2 }, fillWords: (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => values[key]),
    Duel: { isAvailable: () => true, player: () => hex(n), join: async found => { me.joined.push(found); return me.comes; } },
    fetch: async (to, { body }) => { me.asked.push(JSON.parse(body)); const { status, body: answer } = await host.raw(JSON.parse(body)); return { ok: status === 200, status, json: async () => answer }; } });
  vm.runInContext(read('src/chat.js'), page, { filename: 'chat.js' });
  me.page = page; me.Chat = vm.runInContext('Chat', page); me.Chat.start();
  me.tap = (id, type = 'click') => part(id).heard[type]({ preventDefault() {} });
  me.rows = () => part('chat-list').children; me.lines = () => me.rows().map(item => item.children[0].children.map(child => child.textContent).join(': '));
  me.press = (i, kind) => me.rows()[i].children.find(child => child.className === `icon ${kind}`).heard.click();
  me.say = text => { part('chat-text').value = text; me.tap('chat-form', 'submit'); };
  return me;
}
const until = async (is, what) => { for (let i = 0; i < 600; i++) { if (is()) return; await new Promise(done => setTimeout(done, 5)); } assert.fail(`never happened: ${what}`); };
const settle = () => new Promise(done => setTimeout(done, 40)); // longer than the buttons stay deaf

test('the page: written, read, put in as text, and a dot in the lobby', async () => {
  const host = open({ clock: fastNow }), a = phone(host, 'Sari', 1), b = phone(host, 'Budi', 2);
  await until(() => !a.part('chat-open').hidden && !b.part('chat-open').hidden, 'the button'); assert.equal(b.part('chat-dot').hidden, true);
  a.tap('chat-open'); a.say('<b onclick=x>halo</b>'); await until(() => a.lines().length === 1, 'sent'); assert.equal(a.part('chat-text').value, '');
  assert.deepEqual([a.lines()[0], a.rows()[0].children.length], ['Sari: <b onclick=x>halo</b>', 1]); // nothing to hide or accept on one's own
  await until(() => !b.part('chat-dot').hidden, 'the dot'); b.tap('chat-open'); await until(() => b.lines().length === 1, 'read');
  assert.equal(b.part('chat-dot').hidden, true);
  a.say('cek hoki.com'); await until(() => a.part('chat-note').textContent === WORDS.chat.link, 'refused'); assert.equal(a.part('chat-text').value, 'cek hoki.com');
  await settle(); b.press(0, 'hide'); assert.deepEqual([b.lines(), b.part('chat-shown').hidden, JSON.parse(b.store.get('piring-kondangan.chat-hidden')).length], [[], false, 1]);
  b.tap('chat-shown'); assert.deepEqual([b.lines().length, b.part('chat-shown').hidden], [1, true]);
  assert.doesNotMatch(read('src/chat.js'), /innerHTML|insertAdjacentHTML|outerHTML/);
});
test('the page: one tap on a challenge brings both into the same room; nobody there, and it says so', async () => {
  const host = open({ clock: fastNow }), a = phone(host, 'Sari', 1), b = phone(host, 'Budi', 2);
  a.tap('chat-open'); b.tap('chat-open'); a.tap('chat-dare'); await until(() => b.lines()[0] === 'Sari: ngajak tanding!', 'the challenge');
  assert.equal(a.part('chat-dare').disabled, true); await settle(); b.press(0, 'accept');
  await until(() => a.joined.length && b.joined.length, 'both'); assert.equal(a.joined[0].room, b.joined[0].room); assert.notEqual(a.joined[0].seat, b.joined[0].seat);
  const c = phone(host, 'Rina', 3); c.tap('chat-open'); c.tap('chat-dare'); await until(() => b.lines()[0] === 'Rina: ngajak tanding!', 'another');
  b.comes = false; await settle(); b.press(0, 'accept'); await until(() => b.part('chat-note').textContent === WORDS.chat.gone, 'nobody');
});
test('the page: closing takes the challenge back, and it asks only while the lobby is in sight', async () => {
  const host = open({ clock: fastNow }), a = phone(host, 'Sari', 1), b = phone(host, 'Budi', 2);
  a.tap('chat-open'); b.tap('chat-open'); a.tap('chat-dare'); await until(() => b.lines().length === 1, 'the challenge');
  a.tap('chat-close'); assert.deepEqual([a.part('chat').hidden, a.part('start').inert], [true, false]); await until(() => b.lines().length === 0, 'taken back');
  a.part('start').hidden = true; b.page.document.visibilityState = 'hidden'; await settle(); const [one, two] = [a.asked.length, b.asked.length];
  await new Promise(done => setTimeout(done, 1300)); assert.deepEqual([a.asked.length, b.asked.length], [one, two]); // 39 seconds
});
test('switched off: no button, and an open chat closes', async () => {
  const a = phone(open({ isOpen: false }), 'Sari', 1); a.tap('chat-open'); await until(() => a.part('chat').hidden, 'closed'); assert.equal(a.part('chat-open').hidden, true);
});
test('every element and word of the chat is on the page, each picture once, and every button has a label', () => {
  for (const [, id] of read('src/chat.js').matchAll(/part\('([a-z-]+)'\)/g)) assert.match(html, new RegExp(`id="${id}"`), id);
  const part = html.slice(html.indexOf('<section id="chat"'), html.indexOf('<section id="board"'));
  for (const word of ['open', 'dare', 'shown', 'write', 'send']) assert.ok(html.includes(`aria-label="${WORDS.chat[word]}"`), word);
  assert.ok(part.includes(`>${WORDS.chat.foot}<`)); assert.match(part, new RegExp(`maxlength="${LIMITS.textLength}"`));
  const pictures = [...part.matchAll(/<svg.*?<\/svg>/g)].map(found => found[0]); assert.equal(new Set(pictures).size, pictures.length);
  for (const [button] of part.matchAll(/<button[^>]*>/g)) assert.match(button, /aria-label/);
});
