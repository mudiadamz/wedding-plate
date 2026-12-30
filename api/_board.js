'use strict';
// The shared leaderboard as plain data: what a round may claim, how a name is cleaned, who stands where. No network here.
const { createHash } = require('node:crypto');
const { TUNING } = require('../src/rules.js');

// Every guest there has been, also those who can no longer be chosen: older pages still send them. As in src/drawings.js (a browser file); tests/leaderboard-server.test.js keeps the two lists the same.
const LOOKS = ['cowok', 'cewek', 'hijab', 'cowok-ikal', 'cewek-bob', 'hijab-navy', 'cowok-gondrong', 'cewek-sanggul', 'hijab-sage',
  'cowok-peci', 'cewek-kuncir', 'hijab-turban', 'cowok-ash'];
const LIMITS = {
  shown: 20,               // players a list shows
  kept: 1000,              // players a list remembers; a rank beyond it is not told
  nameLength: 18,
  writesPerAddress: 150,   // a day; high, because many phones share one address on a mobile network
  writesPerMonth: 1500,    // in any 31 days. The free Blob plan allows 2,000 and then shuts for 30 days, reading too; the handles take 300
};
const ANONYMOUS = 'Tamu';
const DAY = 24 * 3600 * 1000;

const hash = value => createHash('sha256').update(value).digest('hex').slice(0, 32);
const jakartaDay = now => new Date(now + 7 * 3600 * 1000).toISOString().slice(0, 10);
const emptyBoard = () => ({ all: [], day: '', today: [], addresses: { salt: '', writes: {} }, writes: {} });

// ----- names -----
// Part of a word is enough for the first list; the second would hit innocent words (Yoshito, kue pukis), so there the whole word counts.
const RUDE_PARTS = ['anjing', 'bangsat', 'kontol', 'memek', 'ngentot', 'entot', 'jancok', 'jancuk', 'jembut', 'bajingan', 'goblok', 'tolol', 'pelacur',
  'lonte', 'pepek', 'pukimak', 'bokep', 'ngewe', 'porno', 'fuck', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'vagina', 'hitler'];
const RUDE_WORDS = ['anjir', 'anjg', 'ajg', 'asu', 'tai', 'babi', 'perek', 'itil', 'titit', 'puki', 'kimak', 'colmek', 'coli', 'sange', 'ewe', 'pantek', 'tempik',
  'silit', 'kntl', 'mmk', 'bgst', 'shit', 'cunt', 'penis', 'porn', 'dick', 'cock', 'slut', 'rape', 'nazi', 'sex', 'seks'];
const LOOKALIKES = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g' };
const squeeze = word => word.replace(/(.)\1+/g, '$1'); // annnjing = anjing
const [PARTS, WORDS_ALONE] = [RUDE_PARTS, RUDE_WORDS].map(list => list.map(squeeze));

function isRude(name) {
  const plain = name.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '');
  const asLetters = plain.replace(/[0-9]/g, digit => LOOKALIKES[digit] || digit);
  const withoutDigits = plain.replace(/[0-9]/g, '');
  return [asLetters, withoutDigits].some(text => {
    const words = text.split(/[^a-z]+/).filter(Boolean);
    // Each word alone, and scraps of up to three letters in a row put together: a.s.u, anj ing. Whole words never: Bang Satria, Dian Jingga.
    const scraps = words.map(word => word.length <= 3 ? word : ' ').join('').split(' ');
    // Whole words in a row that make a rude one exactly: Kont ol, bang sat. A last letter alone is an initial: Titi T.
    const isSplit = words.some((_, i) => words.some((last, j) => j > i && last.length > 1 && PARTS.includes(squeeze(words.slice(i, j + 1).join('')))));
    return isSplit || [...words, ...scraps].map(squeeze).some(word => PARTS.some(part => word.includes(part)) || WORDS_ALONE.includes(word));
  });
}
// Letters, digits, emoji and a little punctuation. What looks like a phone number, a mail address or a link is not shown.
function cleanName(value) {
  const name = [...String(value ?? '').normalize('NFKC')].filter(char => /[\p{L}\p{N}\p{Extended_Pictographic} _.'@/-]/u.test(char)).join('')
    .replace(/ +/g, ' ').trim();
  const digits = name.replace(/[^\p{N}]/gu, '').length;
  if (digits >= 7 || /[@/]|www\.|\.(com|id|net|org|me|co|xyz|io)\b/i.test(name) || isRude(name)) return ANONYMOUS;
  return [...name].slice(0, LIMITS.nameLength).join('').trim() || ANONYMOUS;
}

// ----- what a round can really be -----
const isCount = (value, most) => Number.isInteger(value) && value >= 0 && value <= most;
const ramp = ([early, late], time) => early + (late - early) * Math.min(1, time / TUNING.rampSeconds);
function mostDishes(seconds) { // that can have come past the plate by then
  let dishes = 2;
  for (let time = 0; time < seconds; time += ramp(TUNING.dishEverySeconds, time)) dishes++;
  return dishes;
}
const mostGolden = seconds => Math.max(0, Math.ceil((seconds - TUNING.cameraFirstAt) / (TUNING.cameraGapSeconds[1] * .8 + TUNING.beamSeconds[0])));

// The points follow from the dishes in their order, but for which of them were "Pas!" or golden. So the score has a lowest and a highest value.
function scoreRange({ pile, centred, golden }) {
  let height = 0;
  const points = pile.map(kind => {
    const dish = TUNING.dishes[kind], worth = dish.points + Math.floor(height / TUNING.heightPerPoint);
    height += dish.height;
    return worth;
  });
  const lowest = points.reduce((sum, worth) => sum + worth, 0);
  const highest = [...points].sort((a, b) => b - a).reduce((sum, worth, i) =>
    sum + Math.round(worth * (i < centred ? TUNING.centredFactor : 1) * (i < golden ? TUNING.goldenFactor : 1)), 0);
  return { lowest, highest };
}
function isPossible(round) {
  if (!round || typeof round !== 'object' || !Array.isArray(round.pile) || round.pile.length < 1 || round.pile.length > 100) return false;
  const { pile, seconds, ending, score } = round, dishes = pile.length;
  if (!pile.every(kind => typeof kind === 'string' && Object.hasOwn(TUNING.dishes, kind))) return false;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > TUNING.partySeconds + .1) return false;
  if (!isCount(round.lost, 100) || !isCount(round.centred, dishes) || !isCount(round.golden, Math.min(dishes, mostGolden(seconds))) || !isCount(round.caught, TUNING.strikes)) return false;
  if (!['party', 'caught', 'toppled'].includes(ending)) return false;
  if (ending === 'party' && seconds < TUNING.partySeconds - .02) return false;
  if ((ending === 'caught') !== (round.caught === TUNING.strikes)) return false;
  if (dishes + round.lost > mostDishes(seconds)) return false;
  const { lowest, highest } = scoreRange(round);
  return Number.isInteger(score) && score >= lowest && score <= highest;
}

// ----- the lists: best first, one place for each player, on a tie the earlier one stays ahead -----
function place(list, entry) {
  const at = list.findIndex(other => other.id === entry.id);
  if (at >= 0 && list[at].score >= entry.score) { // no better: only the name and the guest may be new
    if (list[at].name === entry.name && list[at].look === entry.look) return false;
    list[at] = { ...entry, score: list[at].score };
    return true;
  }
  if (at >= 0) list.splice(at, 1);
  const below = list.findIndex(other => other.score < entry.score), to = below < 0 ? list.length : below;
  if (to >= LIMITS.kept) return at >= 0;
  list.splice(to, 0, entry);
  list.length = Math.min(list.length, LIMITS.kept);
  return true;
}

// Puts a round on the board it is given. 'saved', 'same' (nothing to write), 'busy' (this address wrote too much) or 'full' (this month's writes).
function submit(board, { player, address, name, look, score }, now, makeSalt) {
  const day = jakartaDay(now);
  if (board.day !== day) { board.day = day; board.today = []; board.addresses = { salt: makeSalt(), writes: {} }; } // yesterday's addresses are forgotten
  for (const old of Object.keys(board.writes)) if (Date.parse(day) - Date.parse(old) >= 31 * DAY) delete board.writes[old];
  if (Object.values(board.writes).reduce((sum, n) => sum + n, 0) >= LIMITS.writesPerMonth) return 'full';
  const from = hash(board.addresses.salt + address);
  if ((board.addresses.writes[from] || 0) >= LIMITS.writesPerAddress) return 'busy';
  const entry = { id: hash(player), name: cleanName(name), look, score };
  const changed = [place(board.today, { ...entry }), place(board.all, { ...entry })].some(Boolean);
  if (!changed) return 'same';
  board.addresses.writes[from] = (board.addresses.writes[from] || 0) + 1;
  board.writes[day] = (board.writes[day] || 0) + 1;
  return 'saved';
}

// What a phone gets to see: the top of both lists, where this player stands, and who is next above. Never an id.
function view(board, player, now) {
  const id = player && hash(player);
  const show = list => {
    const at = id ? list.findIndex(entry => entry.id === id) : -1;
    return { top: list.slice(0, LIMITS.shown).map(({ name, look, score }) => ({ name, look, score })),
      mine: at < 0 ? null : { rank: at + 1, name: list[at].name, look: list[at].look, score: list[at].score,
        next: at ? { name: list[at - 1].name, score: list[at - 1].score } : null } };
  };
  return { today: show(board.day === jakartaDay(now) ? board.today : []), all: show(board.all) };
}

module.exports = { LOOKS, LIMITS, ANONYMOUS, emptyBoard, jakartaDay, cleanName, isRude, isPossible, scoreRange, submit, view };
