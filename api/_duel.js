'use strict';
// Two people at one buffet. What is going on right now lives in a cache that forgets (Vercel Runtime Cache): who waits, the two
// seats of a room, an invitation on its way. Only the handles are kept for good, in one small Blob file.
// Every key has one writer wherever it can, because the cache cannot lock: a lost write is made good by the next ask.
const { createHash, createHmac, timingSafeEqual } = require('node:crypto');
const { TUNING, Rules } = require('../src/rules.js');
const Board = require('./_board.js');

const LIMITS = {
  writesPerDay: 5000, readsPerDay: 28000, // the free plan has 200,000 and 1,000,000 a month, shared with our other sites
  perMinute: 60,           // asks of one player; a phone needs about 30
  addressPerMinute: 400,   // a whole party on one wifi, or many phones behind one address of a mobile network
  handlesPerMonth: 300,    // in any 31 days: each is a write to the Blob store that the leaderboard uses too
  invitesPerMinute: 5, inviteSeconds: 60, declinedSeconds: 600,
  onlineMs: 150000, onlineShareMs: 60000, onlineMost: 2000, onlineBudget: .5, seekersMs: 10000, callMs: 8000, // who is online: over what time, how often it is written down, and up to which share of the day
  roomSeconds: 3 * 24 * 3600, freshMs: 10000, dishes: 100,
  stillHereMs: 15000,      // who only waits in a room is written down again this often, not at each ask
};
const RESERVED = ['admin', 'adam', 'admuiux', 'piring', 'piringkondangan', 'kondangan', 'bot', 'tamu', 'official', 'system'];
const NAMES = Object.keys(TUNING.dishes), KINDS = NAMES.length, DAY = 24 * 3600 * 1000;
const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 32);
const roomOf = tickets => [...tickets].sort().join(' ');
const codeOf = value => BigInt('0x' + hash(value)).toString(36).slice(0, 10).padStart(10, '0');

const isCode = value => typeof value === 'string' && /^[0-9a-z]{10}$/.test(value);
const isSecret = value => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
const isHandle = value => typeof value === 'string' && /^[a-z0-9_]{3,15}$/.test(value) && /[a-z]/.test(value);
const isWhole = (value, from, to) => Number.isInteger(value) && value >= from && value <= to;

// A phone with an old copy of the game knows fewer dishes and does not say which menu it knows: that is 1.
const buffetOf = value => isWhole(value, 1, Rules.BUFFET) ? value : 1;
const FIRST_BUFFET = NAMES.map(kind => NAMES.indexOf(TUNING.menu.find(row => row.includes(kind))[0])); // each kind as the old one like it
const logFor = (log, buffet) => buffet > 1 ? log : log.map(([at, kind, x, score]) => [at, FIRST_BUFFET[kind], x, score]);

const PHASES = ['wait', 'play', 'over', 'left', 'no'];
// What a phone says of its own round: the dishes that landed as [tenths of a second, kind, place, score after it].
function cleanState(state) {
  if (!state || typeof state !== 'object' || !PHASES.includes(state.phase)) return null;
  const log = state.log === undefined ? [] : state.log;
  if (!Array.isArray(log) || log.length > LIMITS.dishes || !isWhole(state.score ?? 0, 0, 20000)) return null;
  if (!log.every(dish => Array.isArray(dish) && dish.length === 4 && isWhole(dish[0], 0, 760) && isWhole(dish[1], 0, KINDS - 1) && isWhole(dish[2], -60, 60) && isWhole(dish[3], 0, 20000))) return null;
  const ending = state.phase === 'over' ? state.ending : null;
  if (state.phase === 'over' && !['party', 'caught', 'toppled'].includes(ending)) return null;
  return { buffet: buffetOf(state.buffet), phase: state.phase, score: state.score ?? 0, log, ending, time: isWhole(state.time ?? 0, 0, 760) ? state.time ?? 0 : 0 };
}

function createDuel({ cache, handles, secret, now = Date.now }) {
  let minute = 0, asked = new Map(), used = null, unsaved = { reads: 0, writes: 0 };
  const inviters = new Map(); // player -> times of the last invitations
  const day = () => Board.jakartaDay(now());
  const get = key => { unsaved.reads++; return cache.get(key); };
  const set = (key, value, ttl) => { unsaved.writes++; return cache.set(key, value, { ttl }); };

  // How much of the day's share of the free plan is gone. Told to the other instances now and then, so it is about right.
  // isSaving false: only read, so that a look at it costs no write.
  async function budget(isSaving = true) {
    if (!used || used.day !== day() || now() - used.at > 30000 || unsaved.writes > 40) {
      const kept = await cache.get(`used:${day()}`) || { reads: 0, writes: 0 };
      if (!isSaving && unsaved.writes <= 40) {
        unsaved.reads++; used = { day: day(), at: now(), reads: kept.reads, writes: kept.writes };
        return Math.max((used.writes + unsaved.writes) / LIMITS.writesPerDay, (used.reads + unsaved.reads) / LIMITS.readsPerDay);
      }
      used = { day: day(), at: now(), reads: kept.reads + unsaved.reads + 1, writes: kept.writes + unsaved.writes + 1 };
      unsaved = { reads: 0, writes: 0 };
      await cache.set(`used:${day()}`, { reads: used.reads, writes: used.writes }, { ttl: 2 * 24 * 3600 });
    }
    return Math.max((used.writes + unsaved.writes) / LIMITS.writesPerDay, (used.reads + unsaved.reads) / LIMITS.readsPerDay);
  }
  function isTooFast(who, limit) {
    const current = Math.floor(now() / 60000);
    if (current !== minute) { minute = current; asked = new Map(); }
    asked.set(who, (asked.get(who) || 0) + 1);
    return asked.get(who) > limit;
  }

  // ----- handles: one for a player, for good. The pass proves it without reading the file each time. -----
  const passOf = (handle, player) => createHmac('sha256', secret()).update(`${handle} ${hash(player)}`).digest('hex').slice(0, 32);
  const owns = ({ handle, player, pass }) => isHandle(handle) && isSecret(pass) && timingSafeEqual(Buffer.from(passOf(handle, player)), Buffer.from(pass));

  async function claim({ player, handle }) {
    if (!isHandle(handle) || RESERVED.includes(handle) || Board.cleanName(handle) !== handle) return [200, { refused: 'name' }];
    const id = hash(player);
    for (let i = 0; i < 4; i++) {
      const found = await handles.read({ fresh: true }), file = found ? found.board : { owners: {}, writes: {} };
      const mine = Object.keys(file.owners).find(name => file.owners[name] === id);
      if (mine) return [200, { handle: mine, pass: passOf(mine, player) }]; // once chosen it stays
      if (Object.hasOwn(file.owners, handle)) return [200, { refused: 'taken' }];
      for (const old of Object.keys(file.writes)) if (Date.parse(day()) - Date.parse(old) >= 31 * DAY) delete file.writes[old];
      if (Object.values(file.writes).reduce((sum, n) => sum + n, 0) >= LIMITS.handlesPerMonth) return [200, { refused: 'full' }];
      file.owners[handle] = id; file.writes[day()] = (file.writes[day()] || 0) + 1;
      if (await handles.write(file, found && found.version)) return [200, { handle, pass: passOf(handle, player) }];
    }
    return [503, { error: 'down' }];
  }

  async function invite(body) {
    const { player, handle, to, room, look, buffet } = body;
    if (!owns(body) || !isHandle(to) || !isCode(room)) return [403, { error: 'handle' }];
    if (to === handle) return [200, { refused: 'self' }];
    const recent = (inviters.get(player) || []).filter(at => now() - at < 60000);
    if (recent.length >= LIMITS.invitesPerMinute) return [200, { refused: 'busy' }];
    if (inviters.size > 5000) inviters.clear();
    inviters.set(player, [...recent, now()]);
    const file = await handles.read({ fresh: false });
    if (!file || !Object.hasOwn(file.board.owners, to)) {
      const latest = await handles.read({ fresh: true }); // a handle taken a moment ago is not in the copy yet
      if (!latest || !Object.hasOwn(latest.board.owners, to)) return [200, { refused: 'unknown' }];
    }
    if (await get(`no:${to}:${handle}`)) return [200, { refused: 'busy' }]; // said no a moment ago
    const waiting = await get(`inbox:${to}`);
    if (waiting && waiting.from !== handle && now() - waiting.at < LIMITS.inviteSeconds * 1000) return [200, { refused: 'busy' }];
    await set(`inbox:${to}`, { from: handle, room, look, buffet: buffetOf(buffet), at: now() }, LIMITS.inviteSeconds);
    return [200, { sent: true }];
  }
  async function inbox(body) { // what waits for this handle; answered: the room of the invitation that was taken or declined
    if (!owns(body)) return [403, { error: 'handle' }];
    const waiting = await get(`inbox:${body.handle}`);
    const isFresh = waiting && waiting.room && now() - waiting.at < LIMITS.inviteSeconds * 1000;
    if (body.answered && isFresh && waiting.room === body.answered) {
      await set(`inbox:${body.handle}`, { at: 0 }, 1);
      if (body.declined) {
        await set(`no:${body.handle}:${waiting.from}`, true, LIMITS.declinedSeconds);
        if (!await get(`room:${waiting.room}:b`)) await set(`room:${waiting.room}:b`, { id: hash(body.player), at: now(), name: body.handle, look: 'cowok', phase: 'no', score: 0, log: [], ending: null, time: 0 }, 120);
      }
      return [200, { invite: null }];
    }
    return [200, { invite: isFresh ? { from: waiting.from, look: waiting.look, room: waiting.room, buffet: buffetOf(waiting.buffet) } : null }];
  }

  // Who is looking for an opponent, for everybody else with the game open: this instance's copy of the lobby. Each ask of a seeker here
  // renews it for nothing; else it is read again when it is older than seekersMs, or half of that while somebody is in it.
  let waiting = { at: -Infinity, list: [] };
  const shortId = player => hash(player).slice(0, 12);
  async function seekersFor(player) {
    const age = now() - waiting.at;
    if (isKnown && age >= LIMITS.seekersMs / (waiting.list.length ? 2 : 1)) {
      waiting = { at: now(), list: waiting.list }; // the others who ask meanwhile do not read as well
      try { waiting = { at: now(), list: await get('lobby') || [] }; } catch { waiting = { at: now(), list: [] }; }
    }
    return waiting.list.filter(entry => entry.id && entry.id !== shortId(player) && now() - entry.at < LIMITS.freshMs + LIMITS.seekersMs / 2)
      .slice(0, 5).map(({ id, name, look }) => ({ id, name, look }));
  }

  // ----- somebody who waits as well: pairs by the order in the lobby, certain once each has written down the other -----
  const pair = (ticket, partner, buffet, theirs) => [200, { room: codeOf(roomOf([ticket, partner])), seat: ticket < partner ? 'a' : 'b',
    buffet: Math.min(buffetOf(buffet), buffetOf(theirs.buffet)) }]; // the menu both know
  async function find({ player, ticket, buffet, name, look }) {
    const matched = (partner, theirs) => {
      waiting.list = waiting.list.filter(entry => entry.ticket !== ticket && entry.ticket !== partner); // taken: nobody else is asked
      return pair(ticket, partner, buffet, theirs);
    };
    const mine = await get(`seat:${ticket}`);
    if (mine) {
      const theirs = await get(`seat:${mine.partner}`);
      if (theirs && theirs.partner === ticket) return matched(mine.partner, theirs);
    }
    const there = await get('lobby') || [], before = there.find(entry => entry.ticket === ticket);
    const lobby = there.filter(entry => now() - entry.at < LIMITS.freshMs && entry.ticket !== ticket);
    lobby.push({ ticket, id: shortId(player), name: Board.cleanName(name), look, at: now(), since: before ? before.since : now() });
    lobby.sort((one, other) => one.since - other.since || (one.ticket < other.ticket ? -1 : 1));
    waiting = { at: now(), list: lobby };
    await set('lobby', lobby.slice(0, 200), 15);
    if (mine && now() - mine.at < LIMITS.freshMs) return [200, { waiting: true }];
    const at = lobby.findIndex(entry => entry.ticket === ticket), other = lobby[at % 2 ? at - 1 : at + 1];
    if (!other) { // alone in the lobby: has somebody who has the game open said yes? The seeker alone decides, so only one can
      const call = await get(`call:${ticket}`);
      if (!call || now() - call.at >= LIMITS.callMs) return [200, { waiting: true }];
      await set(`seat:${ticket}`, { partner: call.ticket, buffet: buffetOf(buffet), at: now() }, 30);
      return matched(call.ticket, call);
    }
    await set(`seat:${ticket}`, { partner: other.ticket, buffet: buffetOf(buffet), at: now() }, 30);
    const theirs = await get(`seat:${other.ticket}`);
    return theirs && theirs.partner === ticket ? matched(other.ticket, theirs) : [200, { waiting: true }];
  }

  // Yes to a seeker, asked again every second or so until the seeker has answered: { room }, { waiting }, or { gone } (left, or taken).
  async function accept({ ticket, seeker, buffet }) {
    const mine = await get(`seat:${ticket}`);
    if (!mine) {
      const entry = (await get('lobby') || []).find(({ id, at }) => id === seeker && now() - at < LIMITS.freshMs);
      if (!entry) return [200, { gone: true }];
      const taken = await get(`call:${entry.ticket}`);
      if (taken && now() - taken.at < LIMITS.callMs) return [200, { gone: true }]; // somebody was quicker
      await set(`seat:${ticket}`, { partner: entry.ticket, buffet: buffetOf(buffet), at: now() }, 30);
      await set(`call:${entry.ticket}`, { ticket, buffet: buffetOf(buffet), at: now() }, 30);
      return [200, { waiting: true }];
    }
    const theirs = await get(`seat:${mine.partner}`);
    if (theirs && theirs.partner === ticket) return pair(ticket, mine.partner, buffet, theirs);
    return [200, now() - mine.at < LIMITS.callMs ? { waiting: true } : { gone: true }];
  }

  // ----- who is online: every phone with the game open says so once a minute -----
  // Counted in this instance's memory. Once in onlineShareMs it is put together with what the other instances saw, in one entry, so
  // the cost does not grow with the players. Two that write at once may lose a phone for a minute, never add one.
  const present = new Map(); // short hash of the player -> last heard of
  let sharedAt = -Infinity, sharing = null, isKnown = false;
  async function sharePresent() {
    try {
      if (await budget(false) >= LIMITS.onlineBudget) { isKnown = false; return; } // the rest of the day is for matches
      for (const [id, at] of Object.entries(await get('online') || {})) if (at > (present.get(id) || 0)) present.set(id, at);
      forgetGone();
      await set('online', Object.fromEntries(present), LIMITS.onlineMs / 1000);
      isKnown = true;
    } catch (error) { isKnown = false; console.error('online:', error && error.name); }
  }
  function forgetGone() { for (const [id, at] of present) if (now() - at >= LIMITS.onlineMs) present.delete(id); }
  async function online({ player }) { // the others, never the one who asks. null: not known, and no number is shown
    const id = shortId(player);
    if (present.has(id) || present.size < LIMITS.onlineMost) present.set(id, now());
    if (now() - sharedAt >= LIMITS.onlineShareMs) { sharedAt = now(); sharing = sharePresent(); }
    await sharing;
    forgetGone();
    return [200, { online: isKnown ? present.size - (present.has(id) ? 1 : 0) : null, seekers: await seekersFor(player) }];
  }

  // ----- a room: seat a is the one who invited, seat b the first who came. Each writes only its own. -----
  async function sync({ player, room, seat, name, look, state, buffet }) {
    const clean = cleanState(state);
    if (!isCode(room) || !['a', 'b'].includes(seat) || !clean || !Board.LOOKS.includes(look) || typeof name !== 'string') return [400, { error: 'room' }];
    const id = hash(player), own = `room:${room}:${seat}`;
    const [taken, other] = await Promise.all([get(own), get(`room:${room}:${seat === 'a' ? 'b' : 'a'}`)]);
    const isFull = !!taken && taken.id !== id;
    // A round that is over stays as it was: its score is what a friend plays against.
    const stillWaits = !!taken && taken.phase === 'wait' && clean.phase === 'wait' && now() - taken.at < LIMITS.stillHereMs;
    if (!isFull && !stillWaits && !(taken && taken.phase === 'over')) await set(own, { id, at: now(), name: Board.cleanName(name), look, ...clean }, LIMITS.roomSeconds);
    const show = other && { name: other.name, look: other.look, phase: other.phase, score: other.score, log: logFor(other.log, buffetOf(buffet)), ending: other.ending, time: other.time, buffet: buffetOf(other.buffet), age: Math.max(0, now() - other.at) };
    return [200, { other: show || null, full: isFull }];
  }

  const ACTIONS = { claim, invite, inbox, find, accept, sync, online };
  return async function handler(request, response) {
    const answer = (status, body) => response.status(status).json(body);
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return answer(405, { error: 'method' }); }
      let from = null;
      try { from = new URL(request.headers.origin).host; } catch { /* none, or not an address */ }
      if (from !== request.headers.host) return answer(403, { error: 'origin' });
      if (!/^application\/json\b/.test(request.headers['content-type'] || '') || !(Number(request.headers['content-length']) <= 4096)) return answer(400, { error: 'request' });
      if (isTooFast(`from ${String(request.headers['x-forwarded-for'] || '').split(',')[0].trim()}`, LIMITS.addressPerMinute)) return answer(429, { error: 'busy' });
      const body = request.body || {}, action = Object.hasOwn(ACTIONS, body.action) && ACTIONS[body.action];
      if (!action || !isSecret(body.player) || ((action === find || action === accept) && !isSecret(body.ticket)) || (action === accept && !/^[0-9a-f]{12}$/.test(body.seeker)) || (body.look !== undefined && !Board.LOOKS.includes(body.look))) return answer(400, { error: 'request' });
      if (action === online) return answer(...await online(body)); // mostly from memory; it looks after its own share
      if (isTooFast(body.player, LIMITS.perMinute)) return answer(429, { error: 'busy' });
      const spent = await budget();
      if (spent >= 1 || (spent >= .85 && action !== sync)) return answer(429, { error: 'full' }); // what is left is for the rounds under way
      return answer(...await action(body));
    } catch (error) {
      console.error('duel:', error && error.name, error && error.message); // nothing about the player
      return answer(503, { error: 'down' });
    }
  };
}
module.exports = { createDuel, LIMITS, isHandle, codeOf };
