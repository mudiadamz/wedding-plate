'use strict';
// The leaderboard everyone shares: sends a finished round, and shows who is on top today and of all time (api/leaderboard.js).
// The game plays without this file and without its server; nothing here is waited for.
const Leaderboard = (() => {
  const ADDRESS = '/api/leaderboard', PLAYER_KEY = 'piring-kondangan.player', SENT_KEY = 'piring-kondangan.board';
  const WAIT_SECONDS = 8, FRESH_SECONDS = 60; // the server's own copy may be a minute old: until then ours is the newer one
  const kept = { player: null, sent: null }; // when the browser allows no storage
  let latest = null;   // { at, day, isOurs, board } of the last answer; isOurs: asked with this player's number, so with their place
  let list = 'today', opened = 0;
  const part = id => document.getElementById(id);
  const today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10); // a day in Jakarta
  // Opened from disk there is no server; a browser that a script drives (our own checks) stays off the board.
  const isAvailable = () => location.protocol === 'https:' && !navigator.webdriver && typeof fetch === 'function';

  // A random number made in this browser tells one player from another. The server keeps only its hash.
  function player(make) {
    try { kept.player = localStorage.getItem(PLAYER_KEY) || kept.player; } catch { /* in memory */ }
    if (!/^[0-9a-f]{32}$/.test(kept.player || '')) {
      if (!make) return null;
      kept.player = [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      try { localStorage.setItem(PLAYER_KEY, kept.player); } catch { /* for this visit */ }
    }
    return kept.player;
  }
  function readSent() { // { day, score, name, look }: what the server has of this player; { waiting, as }: a round that did not arrive, and whose
    try { kept.sent = JSON.parse(localStorage.getItem(SENT_KEY)) || kept.sent; } catch { /* none kept */ }
    return kept.sent || {};
  }
  function keepSent(sent) {
    kept.sent = sent;
    try { localStorage.setItem(SENT_KEY, JSON.stringify(sent)); } catch { /* for this visit */ }
  }

  // What the server needs to see that the score can be real.
  const report = round => ({ score: round.score, ending: round.endReason, seconds: Math.round(round.time * 100) / 100, lost: round.lost,
    centred: round.centred, golden: round.golden, caught: round.caught, pile: round.pile.map(dish => dish.kind) });

  // The answer, or { refused } when sending the same again cannot help. Throws when the server cannot be reached.
  async function ask(body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT_SECONDS * 1000);
    try {
      const response = await fetch(ADDRESS, { signal: stop.signal, credentials: 'omit',
        ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
      if (response.status === 422) return { refused: true };
      if (!response.ok) throw new Error(`leaderboard ${response.status}`);
      const board = await response.json();
      if (!board || !board.today || !board.all) throw new Error('leaderboard: not an answer');
      latest = { at: Date.now(), day: today(), isOurs: !!body, board };
      return board;
    } finally { clearTimeout(timer); }
  }

  // Sends a round and remembers that it arrived. What was kept is read again after the answer: another round may have ended meanwhile.
  async function send(round, { name, look }) {
    const board = await ask({ player: player(true), name, look, round });
    const sent = readSent(), day = today(), score = Math.max(round.score, sent.day === day ? sent.score || 0 : 0);
    keepSent({ day, score, name, look, ...(sent.waiting && sent.waiting.score > round.score ? { waiting: sent.waiting, as: sent.as } : {}) });
    return board;
  }
  // The round that did not arrive goes out when the game or the board is opened, on a later day too (it counts for the day it arrives).
  async function sendWaiting() {
    const { waiting, as } = readSent();
    if (!isAvailable() || !waiting || !as) return null;
    const board = await send(waiting, as);
    return board.refused ? null : board;
  }

  // A finished round. Only a better score of the day, or a new name or guest, is sent: the free store has a limit on writes.
  async function finished(round, { name, look }) {
    showPlace(null);
    if (!isAvailable()) return;
    const sent = readSent(), day = today(), sameDay = sent.day === day;
    let best = round.score > 0 && round.pile.length ? report(round) : null;
    if (sent.waiting && (!best || sent.waiting.score > best.score)) best = sent.waiting;
    const isNews = best && (!sameDay || best === sent.waiting || best.score > sent.score || name !== sent.name || look !== sent.look);
    if (!isNews) return refresh(round);
    try {
      const board = await send(best, { name, look });
      if (!board.refused && !isNextRound(round)) showPlace(board.today);
    } catch { keepSent({ day, score: 0, ...(sameDay ? sent : {}), waiting: best, as: { name, look } }); } // sendWaiting() or the next round takes it along
  }
  const isNextRound = round => typeof game !== 'undefined' && game !== round;

  // The race of today on the start screen, only from what the board says: two short lines, or none while it is not there. The leader, and
  // what this player is short of the next place. On a tie the earlier one stays ahead, so it takes a point more.
  function raceOf({ top, mine }) {
    const words = WORDS.board, say = (line, values) => fillWords(line, values), first = top[0];
    const points = (more, less) => formatScore(Math.max(1, Number(more) - Number(less) + 1));
    if (!first) return [words.first, ''];
    if (mine && mine.rank === 1) return [words.top, top[1] ? say(words.behind, { name: top[1].name, points: formatScore(Math.max(0, mine.score - top[1].score)) }) : words.alone];
    if (!mine || !mine.next) return [say(words.leader, { name: first.name, score: formatScore(Number(first.score) || 0) }), words.dare];
    return [say(words.leader, { name: first.name, score: formatScore(Number(first.score) || 0) }), say(words.mine, { n: mine.rank, next: mine.rank - 1, points: points(mine.next.score, mine.score) })];
  }
  function showRace(day) {
    const [lead, chase] = day && day.top ? raceOf(day) : ['', ''];
    part('board-open-lead').textContent = lead; part('board-open-chase').textContent = chase;
  }
  function showPlace(day) { // on the cup of the result: the place of today, or nothing
    part('rank-place').textContent = day && day.mine ? fillWords(WORDS.board.place, { n: day.mine.rank }) : '';
  }
  const isFresh = () => !!latest && latest.day === today() && Date.now() - latest.at < FRESH_SECONDS * 1000;
  // The race on the start screen, or on the result of a round. It only reads, once a minute at most: who has no score today gets the
  // answer that is the same for everyone, which the network keeps and the store is not asked for.
  async function refresh(round = null) {
    if (!isAvailable()) return;
    const show = round ? showPlace : showRace, isGone = () => round && isNextRound(round);
    if (latest && latest.day === today()) show(latest.board.today); else show(null);
    if (isFresh()) return;
    try {
      const own = readSent().day === today() && player(false), board = await ask(own ? { player: own } : null);
      if (!isGone()) show(board.today);
    } catch { /* what stood there stays: the last race, or the cup alone */ }
  }

  // ----- the screen -----
  function row({ rank, name, look, score }, isMine) {
    const item = document.createElement('li'), face = document.createElement('canvas');
    const put = (kind, text) => { const span = document.createElement('span'); span.className = kind; span.textContent = text; return span; }; // never as HTML
    item.className = isMine ? 'mine' : '';
    face.dataset.look = isMine && typeof ownFace === 'function' ? ownFace() : ART.LOOKS.includes(look) ? look : ART.LOOKS[0]; face.setAttribute('aria-hidden', 'true');
    item.append(put('place', String(rank)), face, put('who', String(name)), put('points', formatScore(Number(score) || 0)));
    return item;
  }
  function tell(message) { part('board-note').textContent = message; }
  function paint(board) {
    for (const button of part('board').querySelectorAll('[data-list]')) button.setAttribute('aria-pressed', String(button.dataset.list === list));
    const { top = [], mine = null } = board ? board[list] : {};
    const rows = top.map((entry, i) => row({ ...entry, rank: i + 1 }, !!mine && mine.rank === i + 1));
    part('board-list').replaceChildren(...rows);
    part('board-mine').replaceChildren(...(mine && mine.rank > top.length ? [row(mine, true)] : [])); // below the top: a line of its own
    for (const face of part('board').querySelectorAll('li canvas')) paintFace(face, 'calm', face.dataset.look);
    if (board) tell(top.length ? '' : WORDS.board.empty);
  }
  async function open() {
    const turn = ++opened;
    part('board').hidden = false; part('start').inert = part('result').inert = true;
    part('board-close').focus();
    paint(latest && latest.board);
    const id = player(false);
    if (isFresh() && (latest.isOurs || !id) && !readSent().waiting) return;
    if (!latest) tell('...');
    try {
      const board = await sendWaiting() || await ask(id ? { player: id } : null);
      if (turn === opened && isOpen()) paint(board);
      if (!part('start').hidden) showRace(board.today);
    } catch { if (turn === opened && isOpen() && !latest) tell(WORDS.board.down); }
  }
  const isOpen = () => !part('board').hidden;
  function close() {
    const from = part('result').hidden ? 'board-open' : 'rank';
    part('board').hidden = true; part('start').inert = part('result').inert = false;
    part(from).focus();
  }

  function start(onClose = () => {}) { // called once by main.js
    if (!isAvailable()) return; // the buttons stay hidden
    const shut = () => { close(); onClose(); };
    for (const id of ['board-open', 'rank']) { part(id).hidden = false; part(id).addEventListener('click', open); }
    part('board-close').addEventListener('click', shut);
    for (const button of part('board').querySelectorAll('[data-list]')) button.addEventListener('click', () => { list = button.dataset.list; paint(latest && latest.board); });
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && isOpen()) shut(); });
    sendWaiting().catch(() => {}); // still no signal: it stays kept
  }
  return { start, finished, refresh, isOpen, report };
})();
if (typeof module !== 'undefined') module.exports = { Leaderboard };
