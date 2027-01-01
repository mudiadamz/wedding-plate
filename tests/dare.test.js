'use strict';
// A friend's round: offered again until it is beaten, counted once, and told back with both scores.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html');
global.TUNING = require('../src/rules.js').TUNING;
Object.assign(global, require('../src/words.js'));
const { messageFor } = require('../src/results.js');

// One phone that opened the link of Sari, 500 points. The server is down: the link alone is enough.
function opened(hash = '#m=abcdefghij&b=2&s=500&g=0&n=Sari') {
  const parts = {}, store = new Map(), counted = [], rounds = [];
  const part = id => (parts[id] ??= { id, hidden: new RegExp(`id="${id}"[^>]* hidden`).test(html), value: '', textContent: '', heard: {}, setAttribute() {}, focus() {}, select() {}, addEventListener(type, run) { this.heard[type] = run; } });
  const page = vm.createContext({ URLSearchParams, crypto, AbortController, fetch: async () => { throw new Error('down'); }, clearTimeout, setTimeout: (run, ms) => setTimeout(run, ms).unref(), console, count: name => counted.push(name),
    location: { protocol: 'https:', hash, pathname: '/', search: '' }, history: { replaceState() { page.location.hash = ''; } }, navigator: {}, localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    window: { open: () => ({}), addEventListener() {} }, document: { getElementById: part, visibilityState: 'visible' }, ART: { LOOKS: ['cowok', 'hijab'] }, paintFace() {}, loadFaces() {}, look: 'hijab', playerName: 'Budi', nameIsOwn: () => true,
    GAME_LINK: 'https://gaming.men/piring', cleanName: value => String(value || ''), formatScore: String, fillWords: global.fillWords });
  for (const file of ['rules', 'words', 'rival', 'duel']) vm.runInContext(read(`src/${file}.js`), page, { filename: `${file}.js` });
  const Duel = vm.runInContext('Duel', page), Rules = vm.runInContext('Rules', page);
  const me = { part, counted, rounds, page, Duel, game: Rules.createGame(1) };
  Duel.start({ play(given) { rounds.push(given); me.game = Rules.createGame(given.code ? Duel.seedOf(given.code) : 7, given.buffet); me.game.code = given.code; me.isPlaying = true; },
    game: () => me.game, isPlaying: () => me.isPlaying, settled() {}, closed() {}, toStart() {}, canAsk: () => false, canStay: () => false, hold() {} });
  me.tap = id => part(id).heard.click({ preventDefault() {} });
  me.end = score => { Object.assign(me.game, { score, over: true, endReason: 'party' }); me.isPlaying = false; };
  me.screen = () => (part('people').hidden ? 'none' : !part('people-go').hidden ? 'friend' : !part('people-choose').hidden ? 'choose' : 'other');
  return me;
}

test('not beaten: Main lagi brings the friend back, with the same round and the same score to beat, as often as it takes', async () => {
  const me = opened(); await me.Duel.openLink(); me.tap('people-go');
  for (const score of [120, 500]) { // a tie is not a win
    me.end(score); me.Duel.choose();
    assert.equal(me.screen(), 'friend', String(score)); assert.match(me.part('people-note').textContent, /^Sari dapet 500\./);
    me.tap('people-go'); assert.equal(me.screen(), 'none');
  }
  assert.deepEqual(me.rounds.map(({ code, rival, buffet }) => [code, rival.name, rival.other.score, buffet]), Array(3).fill(['abcdefghij', 'Sari', 500, 2]));
  assert.equal(new Set(me.rounds.map(({ rival }) => rival)).size, 3); // the plate begins empty each time
  me.end(501); me.Duel.choose(); assert.equal(me.screen(), 'choose');
});
test('the cross ends it, the lobby too, and a round against the bot has nothing to offer again', async () => {
  const me = opened(); await me.Duel.openLink(); me.tap('people-go'); me.end(100);
  me.Duel.choose(); me.tap('people-close'); assert.equal(me.screen(), 'none');
  me.Duel.choose(); assert.equal(me.screen(), 'choose');
  me.tap('pick-bot'); me.end(3); me.Duel.choose(); assert.equal(me.screen(), 'choose');
  const other = opened(); await other.Duel.openLink(); other.tap('people-go'); other.end(100);
  other.Duel.leave(); other.Duel.choose(); assert.equal(other.screen(), 'choose');
});
test('a friend without a score yet (the link from the lobby) is not offered again', async () => {
  const me = opened('#m=abcdefghij&b=2&g=0&n=Sari'); await me.Duel.openLink(); me.tap('people-go'); me.end(100);
  assert.deepEqual([me.Duel.isFirstFromLink(me.game), me.Duel.isAgainstFriend(me.game)], [true, false]); // the bot stood in: counted, but no win to tell the friend
  me.Duel.choose(); assert.equal(me.screen(), 'choose');
});
test('a round from a link is counted once, a second try is not, and WhatsApp from the lobby is', async () => {
  const me = opened(); await me.Duel.openLink(); assert.deepEqual(me.counted, []);
  me.tap('people-go'); assert.deepEqual(me.counted, ['friend']);
  assert.deepEqual([me.Duel.isFirstFromLink(me.game), me.Duel.isAgainstFriend(me.game)], [true, true]);
  me.end(100); me.Duel.choose(); me.tap('people-go');
  assert.deepEqual([me.Duel.isFirstFromLink(me.game), me.Duel.isAgainstFriend(me.game), me.counted.join()], [false, true, 'friend']);
  me.end(900); me.Duel.choose(); me.tap('pick-bot');
  assert.equal(me.Duel.isAgainstFriend(me.game), false);
  me.Duel.choose(); me.tap('pick-friend'); me.tap('ask-whatsapp'); assert.deepEqual(me.counted, ['friend', 'ask']);
});
test('without count.js the friend\'s round still begins', async () => {
  const me = opened(); delete me.page.count; await me.Duel.openLink(); me.tap('people-go');
  assert.equal(me.rounds.length, 1);
});
test('the message says that the round is the same only when it is, and tells a win back', () => {
  const round = (score, rival) => ({ score, rival, pile: Array.from({ length: 12 }, () => ({ kind: 'nasi' })), height: 100, caught: 0, lost: 0, golden: 0, endReason: 'party', centred: 0, bestStreak: 0 });
  const second = (game, how) => messageFor(game, 'LINK', how).split('\n').slice(1);
  assert.match(second(round(900))[0], /Ada yang bisa lebih\?$/);
  assert.match(second(round(900), { isSameRound: true })[0], /Lauknya sama, bisa ngalahin\?$/);
  const sari = { name: 'Sari', score: 500 }, reply = { isSameRound: true, isReply: true };
  assert.deepEqual(second(round(900, sari), reply), ['900 lawan 500. Menang! Bales ya 😎', 'LINK']);
  for (const [score, rival] of [[400, sari], [500, sari], [900, { name: 'Sari', pending: true }], [900, null]]) assert.match(second(round(score, rival), reply)[0], /Lauknya sama, bisa ngalahin\?$/);
  assert.match(second(round(900, { name: 'Bot', score: 500 }), { isSameRound: true })[0], /Lauknya sama/); // the bot, or a stranger, is nobody's friend
});
test('main.js counts and tells it', () => {
  const main = read('src/main.js');
  assert.match(main, /if \(typeof Duel !== 'undefined' && Duel\.isFirstFromLink\(game\)\) count\('friendDone'\);/);
  assert.match(main, /giveLink\(\); count\('copy'\);/);
  assert.equal(main.match(/messageFor\(/g).length, 1);
});
