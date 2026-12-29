'use strict';
// Every word the player reads. {curly} is filled in by fillWords().
const WORDS = {
  start: { name: 'Piring Kondangan', yourName: 'Namamu', tap: 'Ketuk: ambil', hold: 'Tahan: senyum', play: 'Main',
    keys: 'Di laptop: Spasi = ketuk, tahan Spasi = senyum' },
  playing: { exit: 'Keluar', mine: '{name} · {n} lauk', next: 'Berikutnya: {height}', tap: 'Ketuk: ambil', smile: 'Senyum...', hold: 'TAHAN!', grab: 'Ambil dulu!', dare: 'Berani?', empty: 'Meleset!', centred: 'Pas!', lost: 'Yah, jatuh!', dishes: '{n} lauk',
    paused: 'Ketuk buat lanjut', resuming: 'Siap-siap...' },
  lean: { warning: 'Awas miring!', placeLeft: 'Lewat piring baru ketuk', placeRight: 'Ketuk sebelum piring' },
  camera: { coming: 'Kamera datang!', caught: 'Ketahuan!', safe: 'Aman!' },
  golden: { label: 'TERAKHIR!', first: 'Ambil yang emas! Poin x3', landed: 'Porsi terakhir aman!' },
  // The heights the pile passes, for ever.
  // Indonesia first: its landmarks, its towers and its volcanoes, then the world's, the sky and space.
  heights: ['Setinggi kue', 'Setinggi pengantin', 'Setinggi tenda', 'Lewat janur kuning', 'Nyampe tiang listrik',
    'Setinggi pohon kelapa', 'Setinggi Jam Gadang', 'Setinggi Patung GWK', 'Setinggi Monas', 'Setinggi Jembatan Suramadu',
    'Setinggi Gedung BRI', 'Setinggi Wisma 46', 'Setinggi Menara Eiffel', 'Setinggi Autograph Tower', 'Setinggi Petronas',
    'Setinggi Burj Khalifa', 'Puncak Bromo', 'Puncak Merapi', 'Puncak Semeru', 'Puncak Rinjani', 'Puncak Kerinci',
    'Puncak Jaya Wijaya', 'Puncak Everest', 'Tembus awan', 'Sejajar pesawat', 'Sampai stasiun luar angkasa',
    'Sampai satelit Palapa', 'Sampai bulan', 'Sampai Mars', 'Lewat Jupiter', 'Lewat Saturnus', 'Keluar tata surya',
    'Sampai Andromeda', 'Ujung semesta'],
  heightsBeyond: 'Semesta ke-{n}',
  ending: { soon: 'Pestanya mau bubar!', spilled: 'BRUKK!' },
  streak: { more: 'Pas! x{n}', cheers: { 3: 'Mantap!', 5: 'Rapi banget!', 8: 'Tangan arsitek!', 12: 'Nggak masuk akal!' } },
  collection: { fresh: 'Gelar baru!', count: '{n}/{total} gelar', next: 'Incar berikutnya: {title} ({hint})', all: 'Semua gelar sudah kamu kumpulkan!' },
  near: 'Kurang {n} poin dari skor terbaikmu',
  record: 'Skor terbaik {score} · {n}/{total} gelar',
  sound: { on: 'Suara: nyala', off: 'Suara: mati' },
  // The other guest. What it says is short, as a person types in a game.
  rival: { bot: 'Bot', badge: '{name} {score}',
    hello: ['gas!', 'laper parah', 'halo!', 'jangan kalah ya', 'siap!', 'mabar yuk'], ahead: ['duluan ya', 'kejar dong', 'hehe'],
    behind: ['eh cepet amat', 'tunggu!!', 'wkwk jago'], spilled: ['yahhh', 'tanganku licin', 'NOOO'], caught: ['ketahuan', 'aduh kamera'],
    won: 'Menang lawan {name} ({score})', lost: 'Kalah dari {name} ({score})', tie: 'Seri sama {name} ({score})',
    pending: 'Nunggu {name} selesai...', left: 'Menang! {name} keluar duluan.', signal: 'Sinyal putus, skor {name} nggak kebaca.' },
  // Playing against a real person: the ways to one, who is waited for, and what can go wrong.
  people: { online: '{n} online', choose: 'Lawan siapa?', pickBot: 'Bot', find: 'Cari lawan', askFriend: 'Ajak teman', whatsapp: 'WhatsApp', back: 'Kembali', bot: 'Lawan bot aja', you: 'Kamu @', friend: 'nama temanmu',
    cancel: 'Batal', ask: 'Ajak', use: 'Pakai nama ini', yes: 'Terima', no: 'Tolak', challengeLabel: 'Tantang teman lewat WhatsApp',
    finding: 'Nyari lawan', link: 'Nunggu temanmu buka link', handle: 'Nunggu @{name}', nobody: 'Belum ada yang datang.', declined: '@{name} lagi nggak bisa.',
    full: 'Lagi penuh. Coba lagi nanti.', down: 'Lagi nggak nyambung.', busy: '@{name} belum bisa diajak sekarang.', unknown: 'Nggak ada @{name}.', self: 'Itu kamu sendiri.',
    taken: 'Nama itu udah dipakai. Pilih yang lain.', badName: 'Pakai 3-15 huruf kecil, angka, atau _.', handlesFull: 'Belum bisa bikin nama sekarang. Ajak lewat WhatsApp aja.', saved: 'Sip, temanmu bisa ngajak kamu.',
    invites: '@{name} ngajak main', asks: '{name} ngajak tanding!', dare: '{name} dapet {score}. Lauknya sama, bisa ngalahin?', someone: 'Temanmu',
    message: 'Tumpuk lauk bareng yuk, lawan aku!\n{link}', challenge: 'Aku dapet {score} poin. Lauknya sama, bisa ngalahin?\n{link}' },
  // The chat it sends after the round, from its own point of view: won (it beat the player), lost, tie; toppled and caught
  // are added when it won and the player spilled or was filmed out. {you}: the player's name; {score}: theirs; {theirs}: its.
  chat: {
    won: ['Cuma {score}? 😏 Aku {theirs}. Berani lagi?', 'Hehe menang 😜 Sekali lagi, {you}?', 'Aku tunggu revans-nya ya 😎',
      '{theirs} vs {score}. Kurang dikit tuh, gas lagi!'],
    lost: ['Gila {score} 😳 Sekali lagi, aku pasti bales!', 'Curang ya?? 😤 Rematch, {you}!', 'Oke kamu jago. Tapi sekali lagi dong 🙏'],
    tie: ['Seri?! 😳 Tanding ulang yuk', 'Sama persis {score}, kok bisa. Lagi!'],
    toppled: ['Yah tumpah 😂 padahal udah tinggi. Lagi?', 'Piringnya ambruk wkwk. Coba lagi, aku tungguin'],
    caught: ['Ketahuan kamera mulu wkwk 📸 Lagi yuk', 'Kamu masuk video nikahan 😂 sekali lagi?'] },
  // The dishes by name, in a sentence: "{dish}nya aja 6".
  dishNames: { kerupuk: 'kerupuk', nasi: 'nasi', sate: 'sate', bakso: 'bakso', rendang: 'rendang', ayam: 'ayam goreng', telur: 'telur balado',
    mie: 'mie goreng', pete: 'pete', martabak: 'martabak', escampur: 'es campur',
    mendoan: 'tempe mendoan', lumpia: 'lumpia', siomay: 'siomay', kambing: 'kambing guling', ikan: 'ikan bakar', klepon: 'klepon', onde: 'onde-onde',
    gado: 'gado-gado', ketupat: 'ketupat', udang: 'udang', lapis: 'kue lapis', pempek: 'pempek', dawet: 'es dawet' },
  randomName: 'Nama acak', editName: 'Ganti nama', // the dice and the pencil, to a screen reader
  slider: { back: 'Tamu sebelumnya', next: 'Tamu berikutnya' },
  // The leaderboard everyone shares.
  board: { title: 'Papan skor', today: 'Hari ini', all: 'Sepanjang masa', close: 'Tutup', empty: 'Masih kosong. Jadi yang pertama!',
    down: 'Papannya lagi nggak kebuka.', note: 'Nama dan skormu tampil di sini.',
    // On the way to it, today's race. Start screen: the leader, and what this player is short of the next place. Result: the place, and whom to pass.
    first: 'Jadi yang pertama hari ini!', leader: '{name} · {score}', dare: 'Juara hari ini. Bisa ngalahin?', mine: 'Kamu #{n} · {points} poin lagi ke #{next}',
    place: 'Kamu #{n} hari ini', chase: '{points} poin lagi nyalip {name}', top: 'Kamu juara hari ini!', behind: '{name} ngejar, beda {points}', alone: 'Belum ada yang ngejar' },
  looks: { choose: 'Pilih tamumu', cowok: 'Batik hitam', cewek: 'Kebaya merah', 'cowok-ikal': 'Kacamata', hijab: 'Hijab', 'cowok-peci': 'Peci', 'cewek-sanggul': 'Sanggul', 'cowok-gondrong': 'Ikat kepala', 'cewek-kuncir': 'Rambut panjang' },
  result: {
    heading: { toppled: 'Yah, tumpah semua!', caught: 'Ketahuan terus!', party: 'Pestanya bubar!' },
    best: 'Skor terbaikmu!',
    dishes: '{n} lauk di piring', reached: 'Piring {height}', dishesBeforeSpill: 'Tadinya {n} lauk', golden: 'Porsi terakhir: {n}', caught: 'Ketahuan kamera: {n}x',
    send: 'Kirim ke grup', again: 'Main lagi', copyLink: 'Salin link',
  },
  sending: { linkCopied: 'Link disalin.', copyByHand: 'Salin link ini:', copiedForPicture: 'Teksnya udah disalin. Tempel di bawah gambar, ya.' },
  cover: { line: 'Gambarnya nggak bisa ikut dari sini. Screenshot dulu, ya!', send: 'Kirim teksnya', close: 'Tutup' },
  picture: { by: '{game} · {name}', scan: 'SCAN & MAIN', dishes: '{n} lauk', onOnePlate: ' di satu piring', score: 'Skor {score}', dare: 'Bisa ngalahin?' },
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
