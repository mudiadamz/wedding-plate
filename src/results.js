'use strict';
// What a finished round is called and how it is told. No drawing and no browser here.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./words.js')); // in the page words.js is loaded before

const ONE_DISH_TITLES = { // in the order of the dish table: on a tie the later one wins
  kerupuk: { title: 'Juragan Kerupuk', line: 'Kriuknya kedengeran sampai pelaminan.' },
  nasi: { title: 'Karbo Garis Keras', line: 'Nasi ditimpa nasi, yang penting kenyang.' },
  sate: { title: 'Bos Sate', line: 'Abang satenya sampai pegel ngipas.' },
  bakso: { title: 'Tim Bakso', line: 'Salaman bisa nanti, bakso keburu abis.' },
  rendang: { title: 'Sultan Rendang', line: 'Ibu katering udah ngelirik dari tadi.' },
  zuppa: { title: 'Mafia Zuppa', line: 'Antre zuppa berkali-kali, muka tetap polos.' },
};
const countOf = (game, kind) => game.pile.filter(dish => dish.kind === kind).length;
function mostTaken(game) { // the kind that fills the plate, or null
  let most = null;
  for (const kind of Object.keys(ONE_DISH_TITLES)) if (!most || countOf(game, kind) >= countOf(game, most)) most = kind;
  return countOf(game, most) >= 5 && countOf(game, most) >= .3 * game.pile.length ? most : null;
}
const filmedOut = game => game.endReason === 'caught', spilled = game => game.endReason === 'toppled', stayed = game => game.endReason === 'party';

// tells: what the message and the picture say about the plate, so that friends who never saw the round get the joke
const TITLES = [ // the first that fits
  { fits: game => stayed(game) && game.pile.length < 3, title: 'Numpang Senyum', line: 'Sibuk senyum ke gebetan, lupa ngisi piring.' },
  { fits: game => game.score >= 2700, title: 'Legenda Kondangan', line: 'Pengantinnya sampai hafal mukamu.' },
  { fits: game => game.pile.length >= 10 && Object.keys(ONE_DISH_TITLES).every(kind => (kind === 'nasi') === !countOf(game, kind)),
    title: 'Diet, Katanya', line: 'Nggak ambil nasi. Yang lain diambil semua.', tells: 'noRice' },
  ...Object.entries(ONE_DISH_TITLES).map(([kind, words]) => ({ fits: game => mostTaken(game) === kind, ...words })),
  { fits: game => game.lost >= 4 && game.lost >= .18 * (game.lost + game.pile.length), title: 'Donatur Kucing', line: 'Yang jatuh banyak, kucingnya kenyang.', tells: 'lost' },
  { fits: game => filmedOut(game) && game.pile.length >= 18, title: 'Viral di Grup Keluarga', line: 'Piringmu lebih sering disorot daripada pengantin.' },
  { fits: filmedOut, title: 'Artis Video Nikahan', line: 'Masuk video tiga kali. Gebetan nonton semua.' },
  { fits: game => game.centred >= 15, title: 'Arsitek Prasmanan', line: 'Numpuk lauknya rapi, kayak pakai penggaris.' },
  { fits: game => game.golden >= 6, title: 'Pemburu Porsi Terakhir', line: 'Yang antre di belakang tinggal dapet kuahnya.', tells: 'golden' },
  { fits: game => spilled(game) && game.time >= 60, title: 'Dikit Lagi Padahal', line: 'Pestanya udah mau bubar, piringnya duluan.' },
  { fits: game => game.score >= 1700, title: 'Kesayangan Katering', line: 'Masakannya laku gara-gara kamu.' },
  { fits: game => stayed(game) && game.caught === 0 && game.pile.length >= 20, title: 'Muka Tanpa Dosa', line: 'Piringnya segunung, papasan mantan tetap kalem.' },
  { fits: game => game.score >= 1000, title: 'Pejuang Prasmanan', line: 'Antre sekali, piringnya udah kayak gunung.' },
  { fits: game => spilled(game) && game.time < 20, title: 'Piringnya Kaget', line: 'Belum sempet nyapa gebetan, udah tumpah.' },
  { fits: game => game.score >= 400, title: 'Anak Kos Naik Level', line: 'Hari ini nggak makan mie dulu.' },
  { fits: () => true, title: 'Tamu Pihak Siapa?', line: 'Makan dulu, kenalan belakangan.' },
];

// The ladder of heights: a line every LADDER.step pixels of pile from LADDER.first on, named by WORDS.heights, then without end.
const LADDER = { first: 50, step: 60 };
function heightLine(i) {
  const named = WORDS.heights;
  return { i, height: LADDER.first + i * LADDER.step, word: i < named.length ? named[i] : fillWords(WORDS.heightsBeyond, { n: i - named.length + 2 }) };
}
const linesPassed = height => (height < LADDER.first ? 0 : Math.floor((height - LADDER.first) / LADDER.step) + 1);
const reachedLine = round => (linesPassed(round.height) ? heightLine(linesPassed(round.height) - 1) : null); // the highest passed

const lowerFirst = words => words[0].toLowerCase() + words.slice(1); // in the middle of a sentence: Piring setinggi Monas
const formatScore = score => String(score).replace(/\B(?=(\d{3})+$)/g, '.'); // 1.337

const titleFor = game => TITLES.find(entry => entry.fits(game));
function describeRound(game) {
  const { title, line } = titleFor(game), words = WORDS.result;
  return {
    heading: words.heading[game.endReason], title, line, score: formatScore(game.score),
    counts: [
      fillWords(game.endReason === 'toppled' ? words.dishesBeforeSpill : words.dishes, { n: game.pile.length }),
      fillWords(words.golden, { n: game.golden }),
      fillWords(words.caught, { n: game.caught }),
      ...(reachedLine(game) ? [fillWords(words.reached, { height: lowerFirst(reachedLine(game).word) })] : []),
    ],
  };
}

const HUGE_PLATE = 43; // dishes: about the middle of the rounds played to the end
const hasNoRice = game => game.pile.length >= 10 && !countOf(game, 'nasi');

// What a friend would laugh at on this plate, or '' when nothing stands out. Also under the title in the picture.
function standsOut(game) {
  const kind = mostTaken(game), words = WORDS.message.standsOut, { tells } = titleFor(game);
  if (tells) return fillWords(words[tells], { lost: game.lost, golden: game.golden });
  if (kind) return fillWords(countOf(game, kind) === game.pile.length ? words.oneKind : words.mostKind, { dish: kind, most: countOf(game, kind) });
  return hasNoRice(game) ? words.noRice : '';
}

// The plate first, then how it ended, then the score; the link alone on the last line.
function messageFor(game, link) {
  const words = WORDS.message, n = game.pile.length, special = standsOut(game);
  let happened = words.plate + (special ? special + words.thenStandsOut[game.endReason] : words.then[game.endReason]);
  if (!special && game.endReason === 'party' && n < 10) happened = words.fewAtTheEnd;
  if (!special && game.endReason === 'party' && n >= HUGE_PLATE) happened = words.plate + words.thenHuge;
  if (n < 2) happened = words.empty[game.endReason];
  return fillWords(`${happened}\n${words.rest}`, { n, title: describeRound(game).title, score: formatScore(game.score), link });
}

if (typeof module !== 'undefined') module.exports = { TITLES, LADDER, heightLine, linesPassed, reachedLine, formatScore, describeRound, standsOut, messageFor };
