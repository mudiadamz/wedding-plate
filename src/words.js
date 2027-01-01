'use strict';
// Every word the player reads. {curly} is filled in by fillWords().
const WORDS = {
  start: { name: 'Piring Kondangan', yourName: 'Namamu', tap: 'Ketuk: ambil', hold: 'Tahan: senyum', play: 'Main',
    keys: 'Di laptop: Spasi = ketuk, tahan Spasi = senyum' },
  starting: 'Sebentar...', // on Main, from the tap until the round begins
  playing: { exit: 'Ke lobi', mine: '{name} · {n} lauk', next: 'Berikutnya: {height}', tap: 'Ketuk: ambil', smile: 'Senyum...', hold: 'TAHAN!', grab: 'Ambil dulu!', dare: 'Berani?', empty: 'Meleset!', centred: 'Pas!', lost: 'Yah, jatuh!', dishes: '{n} lauk',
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
  collection: { fresh: 'Gelar baru!', count: '{n}/{total}', show: 'Gelar berikutnya', next: 'Incar berikutnya: {title} ({hint})', all: 'Semua gelar sudah kamu kumpulkan!' },
  record: 'Skor terbaik {score} · {n}/{total} gelar',
  sound: 'Suara',
  // The other guest. What it says is short, as a person types in a game.
  rival: { bot: 'Bot', badge: '{name} {score}',
    hello: ['gas!', 'laper parah', 'halo!', 'jangan kalah ya', 'siap!', 'mabar yuk'], ahead: ['duluan ya', 'kejar dong', 'hehe'],
    behind: ['eh cepet amat', 'tunggu!!', 'wkwk jago'], spilled: ['yahhh', 'tanganku licin', 'NOOO'], caught: ['ketahuan', 'aduh kamera'],
    won: 'Menang · {name} {score}', lost: 'Kalah · {name} {score}', tie: 'Seri · {name} {score}',
    pending: 'Nunggu {name}...', left: 'Menang! {name} keluar', signal: 'Sinyal putus' },
  // Playing against a real person: the ways to one, who is waited for, and what can go wrong.
  people: { online: '{n} online', choose: 'Lawan siapa?', pickBot: 'Bot', find: 'Cari lawan', askFriend: 'Ajak teman', whatsapp: 'WhatsApp', back: 'Kembali', bot: 'Lawan bot aja', you: 'Kamu @', friend: 'nama temanmu',
    cancel: 'Batal', ask: 'Ajak', use: 'Pakai nama ini', yes: 'Terima', no: 'Tolak',
    finding: 'Nyari lawan', link: 'Nunggu temanmu buka link', handle: 'Nunggu @{name}', nobody: 'Belum ada yang datang.', declined: '@{name} lagi nggak bisa.',
    full: 'Lagi penuh. Coba lagi nanti.', down: 'Lagi nggak nyambung.', busy: '@{name} belum bisa diajak sekarang.', unknown: '@{name} belum ada. Ajak lewat WhatsApp aja.', self: 'Itu kamu sendiri.',
    taken: 'Nama itu udah dipakai. Pilih yang lain.', badName: 'Nama itu nggak bisa. Coba 3-15 huruf atau angka, minimal 1 huruf.', handlesFull: 'Belum bisa bikin nama sekarang. Ajak lewat WhatsApp aja.', saved: 'Sip, kalo game ini kebuka, temanmu bisa ngajak.',
    invites: 'nantang kamu!', seeks: 'cari lawan', stop: 'Stop ajakan 30 menit', bell: 'Ajakan main', gone: 'udah dapet lawan', asks: '{name} ngajak tanding!', dare: '{name} dapet {score}. Lauknya sama, bisa ngalahin?', someone: 'Temanmu',
    message: 'Tumpuk lauk yuk, lawan aku!\n{link}' },
  // The chat of the lobby.
  chat: { open: 'Obrolan', dare: 'Ajak tanding', shown: 'Tampilkan yang disembunyikan', write: 'Tulis pesan', send: 'Kirim', foot: 'Semua orang bisa baca nama dan pesanmu. Hilang dalam 1 jam.',
    dares: 'ngajak tanding!', accept: 'Terima {name}', cancel: 'Batal', hide: 'Sembunyikan {name}', empty: 'Masih sepi. Sapa duluan!', gone: 'Udah nggak ada. Coba yang lain.',
    link: 'Tanpa link, nomor, atau akun, ya.', rude: 'Kata itu nggak bisa dikirim.', slow: 'Pelan-pelan, tunggu sebentar.', rest: 'Obrolannya istirahat dulu. Coba lagi besok.' },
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
    // On the way to it, on the start screen, today's race: the leader, and what this player is short of the next place. Result: the place alone.
    first: 'Jadi yang pertama hari ini!', leader: '{name} · {score}', dare: 'Juara hari ini. Bisa ngalahin?', mine: 'Kamu #{n} · {points} poin lagi ke #{next}',
    place: '#{n}', top: 'Kamu juara hari ini!', behind: '{name} ngejar, beda {points}', alone: 'Belum ada yang ngejar' },
  looks: { choose: 'Pilih tamumu', cowok: 'Batik hitam', cewek: 'Kebaya merah', 'cowok-ikal': 'Kacamata', hijab: 'Hijab', 'cowok-peci': 'Peci', 'cewek-sanggul': 'Sanggul', 'cowok-gondrong': 'Ikat kepala', 'cewek-kuncir': 'Rambut panjang' },
  // The player's own photo in place of the guest.
  photo: { pick: 'Pakai fotomu', own: 'Fotomu', only: 'Foto disimpan di HP ini aja, tapi ikut di gambar yang kamu kirim.', visit: 'HP-mu nggak bisa nyimpen fotonya. Cuma buat sekarang.',
    failed: 'Foto itu nggak bisa dibuka. Coba yang lain.' },
  result: {
    heading: { toppled: 'Yah, tumpah semua!', caught: 'Ketahuan terus!', party: 'Pestanya bubar!' },
    best: 'Skor terbaikmu!',
    dishes: '{n} lauk di piring', dishesBeforeSpill: 'Tadinya {n} lauk', caught: 'Ketahuan kamera: {n}x',
    send: 'Tantang teman', again: 'Main lagi',
  },
  sending: { linkCopied: 'Link disalin.', copyByHand: 'Salin link ini:', copiedForPicture: 'Teksnya udah disalin. Tempel di bawah gambar, ya.' },
  cover: { line: 'Gambarnya nggak bisa ikut dari sini. Screenshot dulu, ya!', lineCopied: 'Link udah disalin. Screenshot dulu gambarnya, ya!', send: 'Kirim teksnya', close: 'Tutup' },
  picture: { dare: 'Bisa ngalahin', score: '{score} poin?', dareEmpty: 'Kamu pasti bisa', scoreEmpty: 'lebih tinggi!' },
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
    sameRound: '{score} poin, dapet gelar "{title}". Lauknya sama, bisa ngalahin?\n{link}', // the link opens the same round
    won: '{score} lawan {theirs}. Menang! Bales ya 😎\n{link}', // back to the friend whose round it was
  },
};
const fillWords = (words, values) => words.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));
if (typeof module !== 'undefined') module.exports = { WORDS, fillWords };
