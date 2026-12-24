'use strict';
// Every word the player reads. {curly} is filled in by fillWords().
const WORDS = {
  playing: { tap: 'Ketuk: ambil', smile: 'Senyum...', hold: 'TAHAN!', empty: 'Kosong!', centred: 'Pas!', lost: 'Yah, jatuh!', dishes: '{n} lauk' },
  lean: { warning: 'Awas miring!', placeLeft: 'Taruh agak ke kiri', placeRight: 'Taruh agak ke kanan' },
  camera: { coming: 'Kamera datang!', caught: 'Ketahuan!', safe: 'Aman!' },
  golden: { label: 'TERAKHIR!', first: 'Porsi terakhir! Poin x3', landed: 'Porsi terakhir aman!' },
  ending: { soon: 'Pestanya mau bubar!', spilled: 'BRUKK!' },
};
const fillWords = (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));
if (typeof module !== 'undefined') module.exports = { WORDS, fillWords };
