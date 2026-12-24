'use strict';
// What a finished round is called and how it is told. No drawing and no browser here.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./words.js')); // in the page words.js is loaded before

const TITLES = [ // the first that fits
  { fits: game => game.score >= 2400, title: 'Legenda Kondangan', line: 'Pengantinnya sampai hafal mukamu.' },
  { fits: game => game.endReason === 'caught', title: 'Artis Video Nikahan', line: 'Masuk video tiga kali, semuanya lagi nyendok.' },
  { fits: game => game.golden >= 3, title: 'Pemburu Porsi Terakhir', line: 'Yang antre di belakang tinggal dapet kuahnya.' },
  { fits: game => game.score >= 1700, title: 'Kesayangan Katering', line: 'Masakannya laku gara-gara kamu.' },
  { fits: game => game.score >= 1000, title: 'Pejuang Prasmanan', line: 'Sekali antre, hasilnya maksimal.' },
  { fits: game => game.time < 20, title: 'Piringnya Kaget', line: 'Belum juga duduk, udah tumpah.' },
  { fits: game => game.score >= 400, title: 'Anak Kos Naik Level', line: 'Hari ini nggak makan mie dulu.' },
  { fits: () => true, title: 'Tamu Pihak Siapa?', line: 'Dateng doang, piringnya masih malu-malu.' },
];

const formatScore = score => String(score).replace(/\B(?=(\d{3})+$)/g, '.'); // 1.337

function describeRound(game) {
  const { title, line } = TITLES.find(entry => entry.fits(game)), words = WORDS.result;
  return {
    heading: words.heading[game.endReason], title, line, score: formatScore(game.score),
    counts: [
      fillWords(game.endReason === 'toppled' ? words.dishesBeforeSpill : words.dishes, { n: game.pile.length }),
      fillWords(words.golden, { n: game.golden }),
      fillWords(words.caught, { n: game.caught }),
    ],
  };
}

// What happened first, then the score, the link alone on the last line.
function messageFor(game, link) {
  const { plate, emptyFilmed, emptySpilled, rest } = WORDS.message;
  const happened = game.pile.length >= 2 ? plate : game.endReason === 'caught' ? emptyFilmed : emptySpilled;
  return fillWords(`${happened}\n${rest}`, { n: game.pile.length, title: describeRound(game).title, score: formatScore(game.score), link });
}

if (typeof module !== 'undefined') module.exports = { TITLES, formatScore, describeRound, messageFor };
