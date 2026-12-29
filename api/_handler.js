'use strict';
// GET: the top of the board, the same for everyone. POST { player }: that and the player's own place.
// POST { player, name, look, round }: a finished round, then the same answer.
const { randomBytes } = require('node:crypto');
const Board = require('./_board.js');

const TRIES = 5, MOST_BYTES = 4096, PER_MINUTE = 30;

function createHandler({ store, now = Date.now, wait = ms => new Promise(done => setTimeout(done, ms)) }) {
  let minute = 0, asked = new Map(); // address -> requests in this minute; in memory only
  function isTooFast(address) {
    const current = Math.floor(now() / 60000);
    if (current !== minute) { minute = current; asked = new Map(); }
    asked.set(address, (asked.get(address) || 0) + 1);
    return asked.get(address) > PER_MINUTE;
  }
  const boardOf = found => found ? found.board : Board.emptyBoard();

  async function save(entry) {
    for (let i = 0; i < TRIES; i++) {
      if (i) await wait(40 + Math.random() * 160 * i);
      const found = await store.read({ fresh: true }), board = boardOf(found);
      const outcome = Board.submit(board, entry, now(), () => randomBytes(16).toString('hex'));
      if (outcome !== 'saved' || await store.write(board, found && found.version)) return { outcome, board };
    }
    throw new Error('the board changed under every try');
  }

  return async function handler(request, response) {
    const answer = (status, body) => response.status(status).json(body);
    response.setHeader('Cache-Control', 'no-store');
    try {
      if (request.method === 'GET') {
        const board = boardOf(await store.read({ fresh: false }));
        response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
        return answer(200, Board.view(board, null, now()));
      }
      if (request.method !== 'POST') { response.setHeader('Allow', 'GET, POST'); return answer(405, { error: 'method' }); }
      const { origin, host } = request.headers;
      let from = null;
      try { from = new URL(origin).host; } catch { /* none, or not an address */ }
      if (from !== host) return answer(403, { error: 'origin' }); // only from the game's own page
      if (!/^application\/json\b/.test(request.headers['content-type'] || '') || !(Number(request.headers['content-length']) <= MOST_BYTES)) return answer(400, { error: 'request' });
      const address = String(request.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'; // set by Vercel, never kept in clear
      if (isTooFast(address)) return answer(429, { error: 'busy' });

      const { player, name, look, round } = request.body || {};
      if (typeof player !== 'string' || !/^[0-9a-f]{32}$/.test(player)) return answer(400, { error: 'player' });
      if (round === undefined) return answer(200, Board.view(boardOf(await store.read({ fresh: false })), player, now()));
      if (!Board.LOOKS.includes(look) || typeof name !== 'string' || !Board.isPossible(round)) return answer(422, { error: 'round' });
      const { outcome, board } = await save({ player, address, name, look, score: round.score });
      if (outcome === 'busy') return answer(429, { error: 'busy' });
      return answer(200, { saved: outcome !== 'full', ...Board.view(board, player, now()) });
    } catch (error) {
      console.error('leaderboard:', error && error.name, error && error.message); // nothing about the player
      return answer(503, { error: 'down' });
    }
  };
}
module.exports = { createHandler };
