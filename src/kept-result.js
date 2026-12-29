'use strict';
// The result, kept for the player who comes back from WhatsApp. An app's own browser may open it in the game's window, and Back
// then loads the page anew. sessionStorage: only this window, and gone when it closes. Whatever cannot be read is as if not there.
const KEPT_KEY = 'piring-kondangan.result', KEPT_MINUTES = 30;
// What the result screen, its message and its picture ask of a finished round (besides endReason and the kinds of the dishes).
const KEPT_NUMBERS = ['score', 'time', 'height', 'lean', 'travelled', 'lost', 'centred', 'golden', 'caught'];
const KEPT_DISH_NUMBERS = ['x', 'bottom', 'tilt'];
const pick = (from, names) => Object.fromEntries(names.map(name => [name, from[name]]));

function keepResult(round, isBest) {
  const pile = round.pile.map(dish => pick(dish, ['kind', ...KEPT_DISH_NUMBERS]));
  try {
    const rival = round.rival ? pick(round.rival, ['name', 'score', 'look']) : null; // the other guest, if there was one
    sessionStorage.setItem(KEPT_KEY, JSON.stringify({ keptAt: Date.now(), isBest, pile, rival, code: round.code, buffet: round.buffet, ...pick(round, ['endReason', ...KEPT_NUMBERS]) }));
  } catch { /* no storage: coming back shows the start screen */ }
}
function forgetResult() {
  try { sessionStorage.removeItem(KEPT_KEY); } catch { /* then nothing was kept */ }
}

function isUsable(kept) {
  const age = Date.now() - kept.keptAt, hasNumbers = (from, names) => names.every(name => Number.isFinite(from[name]));
  return age >= 0 && age <= KEPT_MINUTES * 60 * 1000 && typeof kept.isBest === 'boolean'
    && Object.keys(WORDS.result.heading).includes(kept.endReason) && hasNumbers(kept, KEPT_NUMBERS)
    && kept.pile.every(dish => Object.keys(TUNING.dishes).includes(dish.kind) && hasNumbers(dish, KEPT_DISH_NUMBERS));
}
// { round, isBest } of the kept result, or null.
function readKeptResult() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT_KEY));
    if (!isUsable(kept)) return null;
    const round = Object.assign(Rules.createGame(1), pick(kept, ['endReason', 'pile', ...KEPT_NUMBERS]), { over: true, buffet: kept.buffet === Rules.BUFFET ? kept.buffet : 1 });
    const rival = kept.rival;
    if (/^[0-9a-z]{10}$/.test(kept.code || '')) round.code = kept.code; // the same round can still be given to a friend
    if (rival && typeof rival.name === 'string' && rival.name.length <= 30 && Number.isFinite(rival.score)) round.rival = { name: rival.name, score: rival.score, ...(typeof rival.look === 'string' ? { look: rival.look } : {}) };
    return { round, isBest: kept.isBest };
  } catch { return null; } // nothing there, not ours, or no storage
}
