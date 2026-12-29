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
    'Juragan Kerupuk': 'kerupuk seperempat piring, minimal 4',
    'Karbo Garis Keras': 'nasi seperempat piring, minimal 4',
    'Bos Sate': 'sate seperempat piring, minimal 4',
    'Tim Bakso': 'bakso seperempat piring, minimal 4',
    'Sultan Rendang': 'rendang seperempat piring, minimal 4',
    'Pemburu Paha Ayam': 'ayam goreng seperempat piring, minimal 4',
    'Pecinta Balado': 'telur balado seperempat piring, minimal 4',
    'Tim Mie Goreng': 'mie goreng seperempat piring, minimal 4',
    'Duta Pete': 'pete seperempat piring, minimal 4',
    'Bos Martabak': 'martabak seperempat piring, minimal 4',
    'Tim Es Campur': 'es campur seperempat piring, minimal 4',
    'Penguasa Mendoan': 'tempe mendoan seperempat piring, minimal 4',
    'Bandar Lumpia': 'lumpia seperempat piring, minimal 4',
    'Tim Siomay': 'siomay seperempat piring, minimal 4',
    'Raja Kambing Guling': 'kambing guling seperempat piring, minimal 4',
    'Kapten Ikan Bakar': 'ikan bakar seperempat piring, minimal 4',
    'Sobat Klepon': 'klepon seperempat piring, minimal 4',
    'Kolektor Onde-Onde': 'onde-onde seperempat piring, minimal 4',
    'Ahli Gado-Gado': 'gado-gado seperempat piring, minimal 4',
    'Lebaran Kepagian': 'ketupat seperempat piring, minimal 4',
    'Bos Udang': 'udang seperempat piring, minimal 4',
    'Arkeolog Kue Lapis': 'kue lapis seperempat piring, minimal 4',
    'Wong Kito': 'pempek seperempat piring, minimal 4',
    'Tim Es Dawet': 'es dawet seperempat piring, minimal 4',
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
  const ORDER = [
    'Anak Kos Naik Level', 'Pejuang Prasmanan', 'Duta Pete', 'Sultan Rendang', 'Juragan Kerupuk', 'Karbo Garis Keras',
    'Tim Siomay', 'Kesayangan Katering', 'Tim Bakso', 'Bos Udang', 'Bos Sate', 'Muka Tanpa Dosa', 'Raja Kambing Guling',
    'Pemburu Paha Ayam', 'Wong Kito', 'Tim Es Campur', 'Sobat Klepon', 'Arsitek Prasmanan', 'Penguasa Mendoan',
    'Pecinta Balado', 'Lebaran Kepagian', 'Bos Martabak', 'Kapten Ikan Bakar', 'Tim Mie Goreng', 'Tim Es Dawet',
    'Dikit Lagi Padahal', 'Bandar Lumpia', 'Pemburu Porsi Terakhir', 'Arkeolog Kue Lapis', 'Donatur Kucing', 'Ahli Gado-Gado',
    'Artis Video Nikahan', 'Kolektor Onde-Onde', 'Diet, Katanya', 'Viral di Grup Keluarga', 'Numpang Senyum',
    'Legenda Kondangan', 'Piringnya Kaget', 'Tamu Pihak Siapa?'];
  // The titles that are for a score, and the best score from which they lie behind the player.
  const BEHIND = { 'Tamu Pihak Siapa?': 400, 'Anak Kos Naik Level': 1000, 'Pejuang Prasmanan': 1700, 'Kesayangan Katering': 2700 };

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
  function next(have, best = 0) {
    const open = ORDER.filter(name => !have.includes(name));
    const title = open.find(name => !(best >= BEHIND[name])) || open[0];
    return title ? { title, hint: HINTS[title], dish: TITLES.find(entry => entry.title === title).dish } : null; // dish: what it is about, if one
  }
  return { KEY, ALL, HINTS, ORDER, read, add, next };
})();

// A note in memory, for a browser that keeps none.
function memoryStorage() { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)) }; }

if (typeof module !== 'undefined') module.exports = { Collection, memoryStorage };
