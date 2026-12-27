'use strict';
// The titles a player has had, kept on the phone, and the one to go for next: a reason for one more round.
// No drawing and no browser here: the tests run this file in Node.
if (typeof module !== 'undefined') Object.assign(globalThis, require('./results.js')); // in the page results.js is loaded before

const Collection = (() => {
  const KEY = 'piring-kondangan.titles';
  const ALL = TITLES.map(entry => entry.title);
  // What to do for each title, in a few words.
  const HINTS = {
    'Numpang Senyum': 'sampai pesta bubar, tapi lauknya kurang dari 3',
    'Legenda Kondangan': 'skor 2.700',
    'Diet, Katanya': '10 lauk, semua jenis ada kecuali nasi',
    'Juragan Kerupuk': 'paling banyak kerupuk, minimal 5',
    'Karbo Garis Keras': 'paling banyak nasi, minimal 5',
    'Bos Sate': 'paling banyak sate, minimal 5',
    'Tim Bakso': 'paling banyak bakso, minimal 5',
    'Sultan Rendang': 'paling banyak rendang, minimal 5',
    'Pemburu Paha Ayam': 'paling banyak ayam goreng, minimal 5',
    'Pecinta Balado': 'paling banyak telur balado, minimal 5',
    'Tim Mie Goreng': 'paling banyak mie goreng, minimal 5',
    'Duta Pete': 'paling banyak pete, minimal 5',
    'Bos Martabak': 'paling banyak martabak, minimal 5',
    'Tim Es Campur': 'paling banyak es campur, minimal 5',
    'Donatur Kucing': 'jatuhkan 4 lauk atau lebih buat kucing',
    'Viral di Grup Keluarga': 'ketahuan kamera 3x, padahal sudah 18 lauk',
    'Artis Video Nikahan': 'ketahuan kamera 3x',
    'Arsitek Prasmanan': '15 kali Pas!',
    'Pemburu Porsi Terakhir': 'ambil 6 porsi terakhir',
    'Dikit Lagi Padahal': 'tumpah setelah detik ke-60',
    'Kesayangan Katering': 'skor 1.700',
    'Muka Tanpa Dosa': '20 lauk sampai bubar, tanpa ketahuan',
    'Pejuang Prasmanan': 'skor 1.000',
    'Piringnya Kaget': 'tumpah sebelum detik ke-20',
    'Anak Kos Naik Level': 'skor 400',
    'Tamu Pihak Siapa?': 'skor di bawah 400',
  };
  // The next one to go for: about from easy to hard, so that there is always one within reach.
  const ORDER = ['Tamu Pihak Siapa?', 'Anak Kos Naik Level', 'Piringnya Kaget', 'Pejuang Prasmanan', 'Artis Video Nikahan', 'Donatur Kucing',
    'Karbo Garis Keras', 'Juragan Kerupuk', 'Bos Sate', 'Tim Bakso', 'Sultan Rendang', 'Tim Mie Goreng', 'Pemburu Paha Ayam',
    'Pecinta Balado', 'Bos Martabak', 'Tim Es Campur', 'Duta Pete', 'Kesayangan Katering', 'Muka Tanpa Dosa',
    'Arsitek Prasmanan', 'Dikit Lagi Padahal', 'Pemburu Porsi Terakhir', 'Diet, Katanya', 'Viral di Grup Keluarga', 'Numpang Senyum', 'Legenda Kondangan'];

  // storage: localStorage, or anything with getItem and setItem. A broken or foreign note counts as none.
  function read(storage) {
    try {
      const list = JSON.parse(storage.getItem(KEY) || '[]');
      return Array.isArray(list) ? ALL.filter(title => list.includes(title)) : [];
    } catch { return []; }
  }
  function add(storage, title) {
    const have = read(storage), isNew = ALL.includes(title) && !have.includes(title);
    if (isNew) {
      have.push(title);
      try { storage.setItem(KEY, JSON.stringify(have)); } catch { /* counted for this page only */ }
    }
    return { isNew, have, count: have.length, total: ALL.length };
  }
  function next(have) {
    const title = ORDER.find(name => !have.includes(name));
    return title ? { title, hint: HINTS[title] } : null;
  }
  return { KEY, ALL, HINTS, ORDER, read, add, next };
})();

// A note in memory, for a browser that keeps none.
function memoryStorage() { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)) }; }

if (typeof module !== 'undefined') module.exports = { Collection, memoryStorage };
