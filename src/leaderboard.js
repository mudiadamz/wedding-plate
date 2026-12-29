'use strict';
// The leaderboard everyone shares: sends a finished round, and shows who is on top today and of all time (api/leaderboard.js).
// The game plays without this file and without its server; nothing here is waited for.
const Leaderboard = (() => {
  const ADDRESS = '/api/leaderboard', PLAYER_KEY = 'piring-kondangan.player', SENT_KEY = 'piring-kondangan.board';
  const WAIT_SECONDS = 8, FRESH_SECONDS = 60; // the server's own copy may be a minute old: until then ours is the newer one
  const kept = { player: null, sent: null }; // when the browser allows no storage
  let latest = null;   // { at, board } of the last answer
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
  function readSent() { // { day, score, name, look, waiting }: what the server has of this player; waiting: a round that did not arrive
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
      latest = { at: Date.now(), board };
      return board;
    } finally { clearTimeout(timer); }
  }

  // A finished round. Only a better score of the day, or a new name or guest, is sent: the free store has a limit on writes.
  async function finished(round, { name, look }) {
    showRank(null);
    if (!isAvailable()) return;
    const sent = readSent(), day = today(), sameDay = sent.day === day;
    let best = round.score > 0 && round.pile.length ? report(round) : null;
    if (sameDay && sent.waiting && (!best || sent.waiting.score > best.score)) best = sent.waiting;
    const isNews = best && (!sameDay || best === sent.waiting || best.score > sent.score || name !== sent.name || look !== sent.look);
    if (!isNews) { if (latest && sameDay) showRank(latest.board.today.mine); return; }
    try {
      const board = await ask({ player: player(true), name, look, round: best });
      const score = Math.max(best.score, sameDay ? sent.score || 0 : 0);
      keepSent({ day, score, name, look });
      if (!board.refused && !isNextRound(round)) showRank(board.today.mine);
    } catch { keepSent({ day, score: 0, ...(sameDay ? sent : {}), waiting: best }); } // it goes along with the next round
  }
  const isNextRound = round => typeof game !== 'undefined' && game !== round;

  function showRank(mine) { // under the cup on the result screen
    part('rank-number').textContent = mine ? fillWords(WORDS.board.rank, { n: mine.rank }) : '';
  }

  // ----- the screen -----
  function row({ rank, name, look, score }, isMine) {
    const item = document.createElement('li'), face = document.createElement('canvas');
    const put = (kind, text) => { const span = document.createElement('span'); span.className = kind; span.textContent = text; return span; }; // never as HTML
    item.className = isMine ? 'mine' : '';
    face.dataset.look = ART.LOOKS.includes(look) ? look : ART.LOOKS[0]; face.setAttribute('aria-hidden', 'true');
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
    for (const face of part('board').querySelectorAll('li canvas')) {
      paintOn(face, 104, 104, () => { ctx.translate(0, -52); ART.face(ctx, 'calm', face.dataset.look); });
    }
    if (board) tell(top.length ? '' : WORDS.board.empty);
  }
  async function open() {
    const turn = ++opened;
    part('board').hidden = false; part('start').inert = part('result').inert = true;
    part('board-close').focus();
    paint(latest && latest.board);
    if (latest && Date.now() - latest.at < FRESH_SECONDS * 1000) return;
    if (!latest) tell('...');
    try {
      const id = player(false), board = await ask(id ? { player: id } : null);
      if (turn === opened && isOpen()) paint(board);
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
  }
  return { start, finished, isOpen, report };
})();
if (typeof module !== 'undefined') module.exports = { Leaderboard };
