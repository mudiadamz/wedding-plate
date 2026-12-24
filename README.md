# Piring Kondangan

**Tumpuk lauk setinggi mungkin di kondangan, dan tetap senyum kalem tiap kamera lewat.**

<h3 align="center"><a href="https://piring-kondangan.vercel.app">Main sekarang, gratis</a></h3>
<p align="center">Langsung jalan di HP. Tanpa download, tanpa akun. Satu ronde sekitar semenit.</p>

<p align="center">
  <a href="https://piring-kondangan.vercel.app"><img src="docs/demo.gif" width="300" alt="Satu ronde: lauk ditumpuk di piring, porsi terakhir di nampan emas diambil sebelum kamera menyorot, lalu tumpukannya miring dan tumpah. Hasilnya 1.431 poin, gelar Pemburu Porsi Terakhir"></a>
</p>

## Cara mainnya

- **Ketuk: ambil.** Lauk lewat di atas piring. Yang ada di tengah jatuh ke tumpukanmu.
- **Tahan: senyum.** Kameramen datang? Tahan jempolmu sampai dia pergi. Tiga kali ketahuan, selesai.
- **Jangan miring.** Taruh lauk di sisi yang berlawanan sebelum semuanya tumpah.

## Yang bikin nagih

- **Porsi terakhir.** Pas kamera hampir menyorot, lewat satu lauk di nampan emas. Poinnya tiga kali lipat. Diambil, atau senyum aja?
- **Enam lauk, enam sifat.** Kerupuk ringan dan aman. Rendang berat. Zuppa soup paling tinggi, paling berat, dan paling banyak poinnya.
- **21 gelar.** Dari *Tamu Pihak Siapa?* sampai *Legenda Kondangan*.
- **Tinggal kirim ke grup.** Hasilmu jadi gambar dan pesan yang siap dikirim. Biar temanmu yang panas.

<h3 align="center"><a href="https://piring-kondangan.vercel.app">Coba, bisa dapat gelar apa?</a></h3>

---

## Buat developer

- Halaman statis: HTML, CSS, JavaScript biasa, dan canvas. Tanpa dependency, tanpa build step.
- Yang dihitung cuma jumlah, lewat [Abacus](https://v2.jasoncameron.dev/abacus): berapa kali game dibuka, dimainkan, selesai, dan tombol kirim diketuk. Skor, nama, dan pesanmu tidak ikut dikirim. Skor terbaik disimpan di `localStorage`.
- Aturan main ada di `src/rules.js`: tanpa DOM, dan seed yang sama selalu memberi ronde yang sama.

```js
const { Rules } = require('./src/rules.js');

const game = Rules.createGame(7);                     // 7 = seed
while (!game.over) Rules.step(game, 1 / 60);          // tidak pernah senyum
console.log(game.endReason, game.caught);             // caught 3
```

Buka `index.html` langsung dari folder, atau lewat server statis apa pun:

```sh
python -m http.server 8000     # lalu buka http://localhost:8000
npm test                       # butuh Node 22 atau lebih baru
python tests/browser_check.py  # main satu ronde penuh di Chrome, butuh Playwright
```

`npm test` juga menjalankan enam gaya bermain, masing-masing 2.000 ronde, lalu membandingkan skornya dengan [GDD.md](GDD.md). Keputusan dan kesalahan selama pengerjaan ada di [NOTES.md](NOTES.md), rencana berikutnya di [ROADMAP.md](ROADMAP.md).

## English summary

A one-thumb browser game set at an Indonesian wedding buffet. Tap to drop the passing dish on your plate, hold to smile while the wedding camera looks, and dare to grab the golden last portion just before its light comes on. Plain JavaScript and canvas, no dependencies, no build step, no accounts, and only anonymous play counts leave the page. MIT licence.

## Pembuatnya

Dibuat oleh [Adam Mudianto](https://mudiadamz.github.io/speaking/), developer lead. Membuat software sejak 2015. Ada yang mau ditanyakan? Sapa saja di [Threads @adm.uiux](https://www.threads.com/@adm.uiux).
