'use strict';
// Every word the player reads. {curly} is filled in by fillWords().
const WORDS = {
  start: { name: 'Piring Kondangan', tap: 'Ketuk: ambil', hold: 'Tahan: senyum', pitch: 'Tumpuk lauk, senyum pas ada kamera!', play: 'Main' },
  playing: { tap: 'Ketuk: ambil', smile: 'Senyum...', hold: 'TAHAN!', grab: 'Ambil dulu!', empty: 'Kosong!', centred: 'Pas!', lost: 'Yah, jatuh!', dishes: '{n} lauk',
    paused: 'Ketuk buat lanjut', resuming: 'Siap-siap...' },
  lean: { warning: 'Awas miring!', placeLeft: 'Taruh agak ke kiri', placeRight: 'Taruh agak ke kanan' },
  camera: { coming: 'Kamera datang!', caught: 'Ketahuan!', safe: 'Aman!' },
  golden: { label: 'TERAKHIR!', first: 'Porsi terakhir! Poin x3', landed: 'Porsi terakhir aman!' },
  ending: { soon: 'Pestanya mau bubar!', spilled: 'BRUKK!' },
  result: {
    heading: { toppled: 'Yah, tumpah semua!', caught: 'Ketahuan terus!', party: 'Pestanya bubar, kenyang!' },
    best: 'Skor terbaikmu!',
    dishes: 'Lauk di piring {n}', dishesBeforeSpill: 'Lauk sebelum tumpah {n}', golden: 'Porsi terakhir {n}', caught: 'Ketahuan kamera {n} kali',
    send: 'Kirim ke grup', again: 'Main lagi', copyLink: 'Salin link',
  },
  sending: { linkCopied: 'Link disalin.', copyByHand: 'Salin link ini:' },
  message: {
    plate: '{n} lauk di satu piring, dapet gelar {title} 😎',
    emptyFilmed: 'Belum sempet ngisi piring, udah ketahuan kamera 😭', emptySpilled: 'Piring gue tumpah sebelum ada isinya 😭',
    rest: '{score} poin. Ada yang bisa lebih?\n{link}',
  },
};
const fillWords = (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));
if (typeof module !== 'undefined') module.exports = { WORDS, fillWords };
