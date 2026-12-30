'use strict';
// The chat of the lobby: a few dozen short messages in one entry of the Runtime Cache, gone after an hour. It has a daily share of its
// own, counted apart from the matches' (api/_duel.js), and never touches the store of the leaderboard.
const { createHash, createHmac, randomBytes } = require('node:crypto');
const { Rules } = require('../src/rules.js');
const Board = require('./_board.js');
const { codeOf } = require('./_duel.js');

const LIMITS = {
  writesPerDay: 500, readsPerDay: 4000, // the free plan has about 6,600 and 33,300 a day; the matches may use 5,000 and 28,000 of them
  textLength: 80, kept: 40, messageMs: 3600 * 1000, dareMs: 180 * 1000,
  busyMs: 5000, calmMs: 12000, peekMs: 60000, // how old the copy in memory may be: somebody wrote just now, nobody did, or only the lobby asks
  gapMs: 3000, perMinute: 5, addressPerMinute: 10, addressPerHour: 60, // messages; many phones share an address on a mobile network
  asksPerMinute: 600, takeMs: 15000, sureMs: 1000,
};

// ----- what may be written -----
const TLD = 'com|net|org|id|me|io|co|gg|ly|link|site|online|shop|store|club|vip|top|win|bet|fun|live|tv|info|biz|cc|pro|xyz|app|web|my|sg|us|uk|dev|asia';
const LINK = new RegExp(`https?:|www\\.|://|[\\p{L}\\p{N}](\\.| \\. | ?\\(?dot\\)? ?| titik )(${TLD})(?![\\p{L}\\p{N}])|@[\\p{L}\\p{N}_]`, 'u');
const NUMBERS = { nol: 0, kosong: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, lapan: 8, sembilan: 9 };
const LOOKALIKES = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
const squeeze = word => word.replace(/(.)\1+/g, '$1');
// Beside the names' own list (api/_board.js). Parts: anywhere in a word; words: only the whole word.
const PARTS = ['gacor', 'judol', 'judionline', 'togel', 'maxwin', 'sbobet', 'pragmatic', 'scatter', 'kasino', 'casino', 'jackpot', 'freebet', 'freespin', 'slotonline',
  'bugil', 'telanjang', 'bispak', 'openbo', 'perkosa', 'bangke', 'toket', 'kampang', 'ngocok'].map(squeeze);
const WORDS_ALONE = ['judi', 'slot', 'slots', 'depo', 'deposit', 'wd', 'rtp', 'toto', 'bet', 'poker', 'parlay', 'vcs', 'tetek', 'bacot', 'kafir'].map(squeeze);
const GAMBLING_NAME = /^(?:(?:raja|dewa)?(?:hoki|slots?|bet|win|toto|jp|cuan|gacor|zeus|poker|togel)+)\d{2,3}$/;

const cleanText = value => [...[...String(value ?? '').normalize('NFKC').replace(/\s+/gu, ' ')].filter(char => /[\p{L}\p{N}\p{P}\p{S} \u200d\ufe0f]/u.test(char)).join('').replace(/ +/g, ' ').trim()]
  .slice(0, LIMITS.textLength).join('').trim();
// null: it may go. link: an address, a phone number or an account; rude: a bad word or gambling.
function refusalOf(text) {
  const plain = text.normalize('NFKD').toLowerCase().replace(/[\p{M}\u200d\ufe0f]/gu, '');
  const spelled = plain.replace(/\p{L}+/gu, word => (Object.hasOwn(NUMBERS, word) ? NUMBERS[word] : word));
  if (LINK.test(plain) || /\d(?:[^\p{L}\d]*\d){8}/u.test(spelled) || spelled.replace(/\D/g, '').length >= 11) return 'link'; // 0812-3456-789, also in words
  const words = plain.split(' ').filter(Boolean);
  const spaced = plain.replace(/(?<![a-z0-9])[a-z0-9](?:[^a-z0-9]+[a-z0-9](?![a-z0-9]))+/g, run => run.replace(/[^a-z0-9]/g, '')).split(' '); // g a c o r
  const pairs = words.slice(1).map((word, i) => words[i] + word); // slot online, open bo
  for (const word of [...words, ...spaced]) {
    if (Board.isRude(word) || GAMBLING_NAME.test(word)) return 'rude';
    for (const letters of [word.replace(/\d/g, digit => LOOKALIKES[digit] || digit), word.replace(/\d/g, '')])
      if (PARTS.some(part => squeeze(letters.replace(/[^a-z]/g, '')).includes(part)) || letters.split(/[^a-z]+/).some(piece => WORDS_ALONE.includes(squeeze(piece)))) return 'rude';
  }
  return pairs.some(pair => ['openbo', 'judionline', 'slotonline'].includes(squeeze(pair.replace(/[^a-z]/g, '')))) ? 'rude' : null;
}
function nameOf(value) {
  const name = Board.cleanName(value);
  return refusalOf(name) || /^(admin|admuiux|moderator|official|bot$)/i.test(name) ? Board.ANONYMOUS : name;
}

const isSecret = value => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value), isId = value => typeof value === 'string' && /^[0-9a-f]{12}$/.test(value);
const buffetOf = value => (Number.isInteger(value) && value >= 1 && value <= Rules.BUFFET ? value : 1);
const senderOf = player => createHash('sha256').update(`chat ${player}`).digest('hex').slice(0, 12); // the same each time, so that a sender can be hidden

function createChat({ cache, secret, isOpen = true, now = Date.now }) {
  let list = [], readAt = -Infinity, reading = null; // list: this instance's copy, oldest first
  const own = new Map(); // id -> how often it was written, of what came in here: another instance may have written over it
  let day = '', used = null, unsaved = { reads: 0, writes: 0 };
  const said = new Map(); // player or address -> times of the last messages
  let minute = 0, asked = new Map();

  // ----- the share of the day -----
  const get = key => { unsaved.reads++; return cache.get(key); };
  const set = (key, value, ttl) => { unsaved.writes++; return cache.set(key, value, { ttl }); };
  async function count() { // about right: told to the other instances after a few writes
    const today = Board.jakartaDay(now());
    if (day !== today) { day = today; used = null; }
    if (used && unsaved.writes < 5 && unsaved.reads < 50) return;
    const isFirst = !used, kept = await get(`used:${day}`) || { reads: 0, writes: 0 };
    used = kept;
    if (isFirst && unsaved.writes < 5) return;
    unsaved.writes++;
    used = { reads: kept.reads + unsaved.reads, writes: kept.writes + unsaved.writes }; unsaved = { reads: 0, writes: 0 };
    await cache.set(`used:${day}`, used, { ttl: 2 * 24 * 3600 });
  }
  const mayRead = () => used.reads + unsaved.reads < LIMITS.readsPerDay;
  const mayWrite = () => mayRead() && used.writes + unsaved.writes < LIMITS.writesPerDay;

  // ----- the messages -----
  const isLive = entry => now() - entry.at < (entry.isDare ? LIMITS.dareMs : LIMITS.messageMs);
  function merge(...lists) { // a challenge that is over stays over
    const all = new Map();
    for (const entry of lists.flat()) if (!(all.get(entry.id) || {}).isOver) all.set(entry.id, entry);
    return [...all.values()].filter(isLive).sort((one, other) => one.at - other.at || (one.id < other.id ? -1 : 1)).slice(-LIMITS.kept);
  }
  const save = () => { for (const { id } of list) if (own.has(id)) own.set(id, own.get(id) + 1); return set('chat', list, LIMITS.messageMs / 1000); };
  async function load(oldest) {
    if (reading) return reading;
    if (now() - readAt < oldest || !mayRead()) return undefined;
    readAt = now();
    reading = (async () => {
      const there = await get('chat') || [];
      list = merge(there, list);
      const ids = new Set(there.map(({ id }) => id));
      if (mayWrite() && list.some(({ id }) => !ids.has(id) && own.get(id) === 1)) await save(); // two wrote at once: once more, and only once
    })();
    try { return await reading; } finally { reading = null; }
  }
  async function add(entry) {
    await load(0);
    if (own.size > 200) own.clear();
    own.set(entry.id, 0); list = merge(list, [entry]);
    await save();
  }
  function view(player) { // newest first; never the player's number, nor an address
    const me = senderOf(player);
    return { messages: list.filter(entry => isLive(entry) && !entry.isOver).reverse()
      .map(({ id, from, name, text, isDare }) => ({ id, from, name, ...(isDare ? { isDare } : { text }), ...(from === me ? { isMine: true } : {}) })) };
  }

  const recent = (key, ms) => (said.get(key) || []).filter(at => now() - at < ms).length;
  function isTooMuch(player, address) {
    const me = senderOf(player), mine = list.filter(entry => entry.from === me && now() - entry.at < 60000);
    return recent(player, LIMITS.gapMs) > 0 || Math.max(recent(player, 60000), mine.length) >= LIMITS.perMinute
      || recent(address, 60000) >= LIMITS.addressPerMinute || recent(address, 3600 * 1000) >= LIMITS.addressPerHour;
  }
  function note(player, address) {
    if (said.size > 5000) said.clear();
    for (const key of new Set([player, address])) said.set(key, [...(said.get(key) || []).filter(at => now() - at < 3600 * 1000), now()]);
  }
  const newId = () => randomBytes(6).toString('hex');

  async function say({ player, name, text }, address) {
    const clean = cleanText(text), me = senderOf(player);
    if (!clean) return { refused: 'empty' };
    const refused = refusalOf(clean);
    if (refused) return { refused };
    if (isTooMuch(player, address) || list.some(entry => entry.from === me && entry.text === clean && now() - entry.at < 300000)) return { refused: 'slow' };
    if (!mayWrite()) return { refused: 'rest' };
    note(player, address);
    await add({ id: newId(), from: me, name: nameOf(name), text: clean, at: now() });
    return view(player);
  }

  // ----- a challenge: whoever says yes first plays. The room is known only to the two. -----
  const liveDare = id => list.find(entry => entry.id === id && entry.isDare && !entry.isOver && isLive(entry));
  const pair = (dare, take, seat) => ({ room: codeOf(createHmac('sha256', secret()).update(`${dare.id} ${take.by}`).digest('hex')), seat, buffet: Math.min(buffetOf(dare.buffet), buffetOf(take.buffet)) });
  async function dare({ player, name, buffet }, address) {
    const me = senderOf(player);
    if (isTooMuch(player, address)) return { refused: 'slow' };
    if (!mayWrite()) return { refused: 'rest' };
    note(player, address);
    list = list.map(entry => (entry.from === me && entry.isDare ? { ...entry, isOver: true } : entry)); // one at a time
    const id = newId();
    await add({ id, from: me, name: nameOf(name), isDare: true, buffet: buffetOf(buffet), at: now() });
    return { ...view(player), dare: id };
  }
  async function end(id, player) {
    const entry = liveDare(id);
    if (!entry || entry.from !== senderOf(player)) return;
    list = list.map(each => (each.id === id ? { ...each, isOver: true } : each));
    if (mayWrite()) await save();
  }
  async function undare({ player, id }) { await load(0); await end(id, player); return view(player); }
  async function take({ player, id, buffet }) { // asked twice, a second apart: by then it is certain who was first
    if (!liveDare(id)) await load(0);
    const entry = liveDare(id), me = senderOf(player);
    const taken = mayRead() ? await get(`take:${id}`) : null, isTaken = !!taken && now() - taken.at < LIMITS.takeMs;
    if (isTaken && taken.by === me) return now() - taken.at >= LIMITS.sureMs ? { match: pair({ id, buffet: taken.dareBuffet }, taken, 'b') } : { waiting: true };
    if (!entry || entry.from === me || isTaken) return { gone: true };
    if (!mayWrite()) return { refused: 'rest' };
    await set(`take:${id}`, { by: me, buffet: buffetOf(buffet), dareBuffet: entry.buffet, at: now() }, 30);
    return { waiting: true };
  }
  async function read({ player, dare: id, isPeek }) { // dare: the player's own challenge, while it stands
    await load(isPeek ? LIMITS.peekMs : list.length && now() - list[list.length - 1].at < 120000 ? LIMITS.busyMs : LIMITS.calmMs);
    const entry = isId(id) && liveDare(id);
    if (entry && entry.from === senderOf(player) && mayRead()) {
      const taken = await get(`take:${id}`);
      if (taken && now() - taken.at >= LIMITS.sureMs && now() - taken.at < LIMITS.takeMs) { await end(id, player); return { ...view(player), match: pair(entry, taken, 'a') }; }
    }
    return view(player);
  }

  const ACTIONS = { read, say, dare, undare, take };
  function isTooFast(address) {
    const current = Math.floor(now() / 60000);
    if (current !== minute) { minute = current; asked = new Map(); }
    asked.set(address, (asked.get(address) || 0) + 1);
    return asked.get(address) > LIMITS.asksPerMinute;
  }
  return async function handler(request, response) {
    const answer = (status, body) => response.status(status).json(body);
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return answer(405, { error: 'method' }); }
      let from = null;
      try { from = new URL(request.headers.origin).host; } catch { /* none, or not an address */ }
      if (from !== request.headers.host) return answer(403, { error: 'origin' });
      if (!/^application\/json\b/.test(request.headers['content-type'] || '') || !(Number(request.headers['content-length']) <= 2048)) return answer(400, { error: 'request' });
      const body = request.body || {}, action = Object.hasOwn(ACTIONS, body.action) && ACTIONS[body.action];
      if (!action || !isSecret(body.player) || ((action === take || action === undare) && !isId(body.id))) return answer(400, { error: 'request' });
      if (!isOpen) return answer(200, { closed: 'off' });
      const address = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (isTooFast(address)) return answer(429, { error: 'busy' });
      await count();
      if (!mayRead()) return answer(200, { closed: 'rest' });
      return answer(200, await action(body, address));
    } catch (error) {
      console.error('chat:', error && error.name); // nothing about the player or the message
      return answer(503, { error: 'down' });
    }
  };
}
module.exports = { createChat, LIMITS, cleanText, refusalOf, nameOf };
