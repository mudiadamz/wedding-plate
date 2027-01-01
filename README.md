# Piring Kondangan

**Tumpuk lauk setinggi mungkin di kondangan, dan tetap senyum kalem tiap kamera lewat.**

<h3 align="center"><a href="https://piring.admuiux.com">Main sekarang, gratis</a></h3>
<p align="center">Langsung jalan di HP. Tanpa download, tanpa akun. Satu ronde sekitar semenit.</p>

<p align="center">
  <a href="https://piring.admuiux.com"><img src="docs/demo.gif" width="300" alt="Potongan satu ronde: lauk ditumpuk di piring, porsi terakhir di nampan emas diambil sebelum kamera menyorot, tamunya senyum, lalu tumpukannya makin tinggi"></a>
</p>

<p align="center">Dipimpin Adam Mudianto, developer lead. <a href="#cara-rilisnya-dipimpin">Cara rilisnya diputuskan</a></p>

## Cara mainnya

- **Ketuk: ambil.** Lauk lewat di atas piring. Yang ada di tengah jatuh ke tumpukanmu.
- **Tahan: senyum.** Kameramen datang? Tahan jempolmu sampai dia pergi. Tiga kali ketahuan, selesai.
- **Jangan miring.** Taruh lauk di sisi yang berlawanan sebelum semuanya tumpah.

## Yang bikin nagih

- **Porsi terakhir.** Pas kamera hampir menyorot, lewat satu lauk di nampan emas. Poinnya tiga kali lipat. Diambil, atau senyum aja?
- **24 lauk Nusantara.** Tiap kondangan menunya beda: sebelas lauk, dari nasi, sate, rendang, dan bakso sampai siomay, pempek, kambing guling, gado-gado, klepon, dan es dawet. Kerupuk ringan dan aman, martabak berat, pete tipis tapi poinnya gede, es campur dan es dawet paling tinggi.
- **Tingginya nggak ada ujungnya.** Dari janur kuning ke Monas, Gunung Semeru, Everest, bulan, sampai ujung semesta, lalu Semesta ke-2, ke-3, dan seterusnya.
- **8 tamu buat dipilih.** Batik, kebaya, peci, ikat kepala, sanggul, hijab.
- **Kondangan beneran, dalam 3D.** Prasmanan dengan chafing dish dan kaleng kerupuk, pelaminan penuh bunga, organ tunggal, tamu-tamu pakai jas dan gaun. Kameramennya datang jalan kaki, lalu naik drone kalau tumpukanmu sudah tinggi.
- **Musik koplo.** Kendang, bass, organ, dan suling, makin cepat sampai pesta bubar. Bisa dimatikan.
- **Pas! beruntun.** Tiap lauk yang jatuh pas di tengah, nadanya naik. *Mantap! Rapi banget! Tangan arsitek!*
- **39 gelar untuk dikoleksi.** Dari *Tamu Pihak Siapa?* sampai *Legenda Kondangan*. Gelar yang sudah didapat tersimpan, dan selalu ada satu yang bisa diincar berikutnya.
- **Ada lawannya.** Main sendirian pun ada tamu lain yang ikut numpuk di sebelahmu, dimainkan komputer.
- **Pakai namamu.** Udah diisiin, ganti sesukamu.
- **Ngobrol di lobi.** Sapa pemain lain yang lagi online, atau pasang tantangan yang bisa diterima sekali ketuk.
- **Ada yang cari lawan?** Kamu ditanya di tengah ronde lawan bot, tinggal terima, langsung tanding lawan orang.
- **Scan QR-nya.** Ada di gambar hasil, buat yang males ngetik alamat.
- **Main di laptop juga.** Spasi buat ketuk, tahan Spasi buat senyum.
- **Lawan orang beneran.** Cari lawan yang lagi online, ajak teman pakai @namanya, atau kirim link lewat WhatsApp. Lauknya sama persis.
- **Papan skor bareng.** Siapa paling tinggi hari ini, dan sepanjang masa? Kamu urutan berapa?
- **Tinggal kirim ke grup.** Hasilmu jadi foto makanan: tumpukanmu sendiri dari dekat, muka tamumu, gelar, dan skor buat ditantang. Biar temanmu yang panas.

<h3 align="center"><a href="https://piring.admuiux.com">Coba, bisa dapat gelar apa?</a></h3>

## Cara rilisnya dipimpin

Saya Adam Mudianto, yang memimpin pembuatan game ini. Tiga hal yang paling menentukan rilisnya:

- **Tanggal maju, isi dipotong.** Rilis saya majukan dari 12 Januari 2027 ke 31 Desember 2026, dan daftar potongnya ditulis sekalian. Suara, koleksi gelar, dan tantangan teman sempat kembali sebelum rilis. Menu kedua dan ronde harian belum.
- **Jalan mundur dicek sebelum hari rilis.** Tiap bagian berisiko diperiksa, bisa dicabut sendiri atau tidak. Obrolan lobi ternyata bentrok di 9 berkas, jadi pengamannya sakelar di `chat.json`.
- **Yang bocor ikut ditulis.** Skor tidak tersimpan ke papan dari 29 Desember malam sampai sekitar sejam sesudah rilis, padahal tes lulus karena memakai penyimpanan tiruan. Dibetulkan di hari rilis.

Cerita lengkapnya ada di [tanggal rilis yang dimajukan](https://admuiux.com/blog/cara-memajukan-tanggal-rilis) dan [apa yang dicabut kalau rilis bermasalah](https://admuiux.com/blog/apa-yang-dicabut-sebelum-rilis).

Game buatan orang Indonesia lainnya saya kumpulkan di [gaming.men](https://gaming.men).

---

## Buat developer

- Halaman statis: HTML, CSS, JavaScript biasa, dan canvas. Tanpa build step. Satu dependency, [three.js](https://threejs.org) r180 (MIT), sudah ada di `vendor/` (cara membuatnya lagi: [tools/README.md](tools/README.md)). Tanpa WebGL, atau dengan `?flat` di alamatnya, gamenya digambar datar seperti dulu.
- Suara dibuat langsung dengan Web Audio, tanpa file suara. Pilihan suara dan gelar yang sudah didapat disimpan di `localStorage`.
- Yang dihitung cuma jumlah, lewat [Abacus](https://v2.jasoncameron.dev/abacus): berapa kali game dibuka, dimainkan, selesai, tombol kirim, salin link, dan ajakan WhatsApp diketuk, berapa ronde dari link teman yang dimulai dan selesai, dan berapa yang balik main di hari lain. Skor, nama, dan pesanmu tidak ikut dikirim. Skor terbaik serta tanggal main pertama dan terakhir disimpan di `localStorage`.
- Papan skor: sesudah ronde, nama, tamu yang dipilih, skor, dan isi piring dikirim ke `api/leaderboard.js` (Vercel Function), lalu disimpan di Vercel Blob. Tanpa akun; alamat IP tidak disimpan. Skor dicocokkan dengan aturan main. Tanpa server ini gamenya tetap jalan.
- Foto sendiri sebagai tamu: dikecilkan di browser dan disimpan di `localStorage` HP itu saja, tidak pernah dikirim ke server. Pemain lain tetap melihat tamu gambarnya.
- Obrolan: nama dan pesan disimpan sementara di Runtime Cache Vercel lewat `api/chat.js`, tampil paling lama 1 jam, dan bisa dibaca semua orang. Alamat IP tidak disimpan. Bisa dimatikan lewat `chat.json`.
- Main bareng: `api/play.js` menyimpan ronde yang sedang jalan di Runtime Cache Vercel (sementara), dan nama @ di Vercel Blob. Jumlah yang online dihitung di sana juga, dari halaman yang terbuka dalam 2,5 menit terakhir. Game tidak membaca kontak dan tidak mengirim pesan sendiri.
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

Sebelum commit cukup `npm test`. Cek browser (`tests/*_check.py`) berat dan lama: jalankan hanya kalau perlu.

`npm test` juga menjalankan enam gaya bermain, masing-masing 2.000 ronde, lalu membandingkan skornya dengan [GDD.md](GDD.md). Keputusan dan kesalahan selama pengerjaan ada di [NOTES.md](NOTES.md), rencana berikutnya di [ROADMAP.md](ROADMAP.md).

## English summary

A one-thumb browser game set at an Indonesian wedding buffet. Tap to drop the passing dish on your plate, hold to smile while the wedding camera looks, and dare to grab the golden last portion just before its light comes on. Drawn in 3D with three.js (flat without WebGL), a dangdut koplo beat made with Web Audio, a rival played by the computer, and 39 titles to collect. Plain JavaScript, no build step, no accounts. Anonymous play counts leave the page, and for the shared leaderboard the nickname, the chosen guest and the score. MIT licence.

## Pembuatnya

Dibuat oleh [Adam Mudianto](https://mudiadamz.github.io/speaking/), developer lead. Membuat software sejak 2015. Ada yang mau ditanyakan? Sapa saja di [Threads @adm.uiux](https://www.threads.com/@adm.uiux).
