'use strict';
// Every word the player reads. {curly} is filled in by fillWords().
const WORDS = {
  start: { name: 'Piring Kondangan', tap: 'Ketuk: ambil', hold: 'Tahan: senyum', pitch: 'Tumpuk lauk, senyum pas ada kamera!', play: 'Main' },
  playing: { tap: 'Ketuk: ambil', smile: 'Senyum...', hold: 'TAHAN!', grab: 'Ambil dulu!', dare: 'Berani?', empty: 'Meleset!', centred: 'Pas!', lost: 'Yah, jatuh!', dishes: '{n} lauk',
    paused: 'Ketuk buat lanjut', resuming: 'Siap-siap...' },
  lean: { warning: 'Awas miring!', placeLeft: 'Lewat panah baru ketuk', placeRight: 'Ketuk sebelum panah' },
  camera: { coming: 'Kamera datang!', caught: 'Ketahuan!', safe: 'Aman!' },
  golden: { label: 'TERAKHIR!', first: 'Ambil yang emas! Poin x3', landed: 'Porsi terakhir aman!' },
  heights: ['Setinggi kue', 'Setinggi pengantin', 'Setinggi tenda', 'Lewat janur kuning', 'Nyampe tiang listrik'],
  ending: { soon: 'Pestanya mau bubar!', spilled: 'BRUKK!' },
  streak: { more: 'Pas! x{n}', cheers: { 3: 'Mantap!', 5: 'Rapi banget!', 8: 'Tangan arsitek!', 12: 'Nggak masuk akal!' } },
  collection: { fresh: 'Gelar baru!', count: '{n}/{total} gelar', next: 'Incar berikutnya: {title} ({hint})', all: 'Semua gelar sudah kamu kumpulkan!' },
  near: 'Kurang {n} poin dari skor terbaikmu',
  record: 'Skor terbaik {score} · {n}/{total} gelar',
  sound: { on: 'Suara: nyala', off: 'Suara: mati' },
  looks: { choose: 'Pilih tamumu', cowok: 'Cowok', cewek: 'Cewek', hijab: 'Hijab' },
  result: {
    heading: { toppled: 'Yah, tumpah semua!', caught: 'Ketahuan terus!', party: 'Pestanya bubar!' },
    best: 'Skor terbaikmu!',
    dishes: '{n} lauk di piring', dishesBeforeSpill: 'Tadinya {n} lauk', golden: 'Porsi terakhir: {n}', caught: 'Ketahuan kamera: {n}x',
    send: 'Kirim ke grup', again: 'Main lagi', copyLink: 'Salin link',
  },
  sending: { linkCopied: 'Link disalin.', copyByHand: 'Salin link ini:', copiedForPicture: 'Teksnya udah disalin. Tempel di bawah gambar, ya.' },
  cover: { line: 'Gambarnya nggak bisa ikut dari sini. Screenshot dulu, ya!', send: 'Kirim teksnya', close: 'Tutup' },
  picture: { dishes: '{n} lauk', onOnePlate: ' di satu piring', score: 'Skor {score}', dare: 'Bisa ngalahin?' },
  message: {
    plate: '{n} lauk di satu piring',
    standsOut: { oneKind: ', {dish} semua', mostKind: ', {dish}nya aja {most}', noRice: ', tapi nggak ada nasinya',
      lost: ', {lost} lagi buat kucing', golden: ', porsi terakhirnya aja {golden}' },
    thenStandsOut: { toppled: '. Terus tumpah 😭', caught: '. Kerekam kamera juga 😭', party: ' 😎' },
    then: { toppled: ', terus tumpah semua 😭', caught: ', kerekam kamera nikahan 3x 😭', party: ', padahal dateng sendirian 😎' },
    thenHuge: ', katanya cuma mau icip-icip 😌',
    fewAtTheEnd: 'Pestanya udah bubar, piringnya cuma isi {n} lauk 😭',
    empty: { toppled: 'Baru 1 lauk, piringnya udah tumpah 😭', caught: 'Belum sempet ngisi piring, udah kerekam kamera 😭',
      party: 'Semenit senyum terus ke kamera, piringnya lupa diisi 😭' },
    rest: '{score} poin, dapet gelar "{title}". Ada yang bisa lebih?\n{link}',
  },
};
const fillWords = (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));
if (typeof module !== 'undefined') module.exports = { WORDS, fillWords };
