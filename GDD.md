# Piring Kondangan: game design (24 Dec 2026)

One sentence: pile your plate as high as you can at a wedding buffet, smile when the camera looks, and dare to grab
the **last portion** just before its light comes on.

Base: the playable sketch. What is not named here stays as in the sketch. Words on screen are Indonesian, as written.
Numbers were tried with scripted players only (2,000 rounds a style), never yet by a person.

## The loop
Dishes slide past. Tap: the dish near the middle drops on the plate. Hold: a calm smile, nothing drops.
Camera passes: hold, or be filmed; 3 times filmed ends the round. A lopsided pile tips over. 75 s at most.

## Rule changes (build in this order: 1 to 5)

## 1. The last portion (why the camera matters)
In the sketch holding is a pause: a player who watches is never caught. Now each camera visit brings a temptation:
take it early (safe, off-centre) or wait for the middle (more points, may be filmed).
- First camera visit (second 8) is plain: it teaches the hold.
- From the second on: when the camera is due, draw `jitter` ONCE (0.9-1.1); `warn` = warning time x jitter. The camera
  WAITS until a dish passes `x = speed * (warn - goldenLead)` (no further than `speed * 0.05` past it). That dish turns
  golden and the warning starts. The wait is at most about 1.5 s.
- `goldenLead: [0.6, 0.15]` over the ramp: early in a round it reaches the middle 0.6 s before the beam, so whoever does
  what "Ambil dulu!" says can take it and hold again; late in a round 0.15 s before it, a real risk. `goldenFactor: 3` (points x3, still x1.5 if
  centred). `game.golden` counts the ones that landed.
- `goldenSteady: 0.4`: taken off centre it pushes the pile only 40% as much as another dish. People told to hurry tap
  early; without this they spilled sooner than those who ignored it (scripts: 32 s against 53 s).
- Look: gold serving tray, sparkle, `TERAKHIR!` above it. The dish itself does not change.

## 2. The camera cue
- Cameraman slides in, "Kamera datang!", `navigator.vibrate(30)` where the phone has it.
- A ring round the red lamp fills during the warning, red for the last 0.3 s. Full ring = beam. The player must be
  able to read how much time is left.
- Beam shorter: `beamSeconds: [0.9, 1.1]` (sketch 1.3-1.7: too long with nothing to do).

## 3. Six dishes, nothing floats
| dish | halfWidth | height | weight | points | how it stacks |
|---|---|---|---|---|---|
| kerupuk | 40 | 10 | 0.7 | 10 | flat and light, safe anywhere |
| nasi | 38 | 21 | 1.6 | 12 | flat on top, the calm base |
| sate | 46 | 9 | 1.1 | 15 | widest and thinnest |
| bakso | 33 | 20 | 1.5 | 18 | a small bowl, middling |
| rendang | 36 | 18 | 2.1 | 22 | heavy: tips fast when off-centre |
| zuppa | 29 | 30 | 2.6 | 30 | tall and heaviest, most points |

`height` is the stacking height, a little smaller than the drawing, so the dish above sinks in and nothing floats.
The sate drawing moves down 5 px; the nasi gets a flat top at least 44 px wide.

## 4. A spill you saw coming
| lean against the limit | what is seen |
|---|---|
| from 62% | "Awas miring!" (at y 190, so it never covers "Kamera datang!" at y 150), dishes jiggle, the face sweats |
| over 100% | plate rim flashes red, the pile shakes 4 px; it spills only after `spillGraceSeconds: 0.35` over the limit |
| over 125% (`spillAtOnce: 1.25`) | spills at once |

First "Awas miring!" of a round adds a line: `moment > 0` "Taruh agak ke kiri", else "Taruh agak ke kanan".

## 5. Getting harder
`leanLimit: [0.75, 0.50]` over the first 30 s (its own ramp), `rampSeconds: 60`, `partySeconds: 75`,
`partyWarningSeconds: 65`.

| second | speed px/s | dish every s | camera gap s | warning s | beam s | lean limit |
|---|---|---|---|---|---|---|
| 0 | 95 | 1.45 | 7.5 | 2.0 | 0.9 | 0.75 |
| 15 | 115 | 1.35 | 6.5 | 1.78 | 0.95 | 0.63 |
| 30 | 135 | 1.25 | 5.6 | 1.55 | 1.0 | 0.50 |
| 45 | 155 | 1.15 | 4.6 | 1.33 | 1.05 | 0.50 |
| 60-75 | 175 | 1.05 | 3.6 | 1.1 | 1.1 | 0.50 |

## What the scripts scored
| style | median score | median length | ends by spilling |
|---|---|---|---|
| careful (leaves the last portion) | 1,678 | 75 s | 15% |
| bold (takes it early) | 2,481 | 75 s | 15% |
| greedy (waits for the middle) | 2,480 | 75 s | 15%, filmed out 2% (at least once in half of its rounds) |
| bold, slow reactions | 2,209 | 75 s | 23% |
| taps at anything | 497 | 29 s | 24%, filmed out 76% |
| first time, cannot balance | 681 | 43 s | 84% (9% over before second 20) |

The sketch had good players spilling in 76% of rounds; the goal was at most half. People will likely do worse than
scripts: if first rounds often end before second 20, raise the 0.75 first.

## Result screen
The first title that fits:
| # | when | title | line under it |
|---|---|---|---|
| 1 | score >= 2,400 | Legenda Kondangan | Pengantinnya sampai hafal mukamu. |
| 2 | filmed 3 times | Artis Video Nikahan | Masuk video tiga kali, semuanya lagi nyendok. |
| 3 | one dish | by the dish, table below | |
| 4 | no nasi | Diet, Katanya | Nggak ambil nasi. Yang lain diambil semua. |
| 5 | last portions >= 3 | Pemburu Porsi Terakhir | Yang antre di belakang tinggal dapet kuahnya. |
| 6 | score >= 1,700 | Kesayangan Katering | Masakannya laku gara-gara kamu. |
| 7 | score >= 1,000 | Pejuang Prasmanan | Sekali antre, hasilnya maksimal. |
| 8 | over before second 20 | Piringnya Kaget | Belum juga duduk, udah tumpah. |
| 9 | score >= 400 | Anak Kos Naik Level | Hari ini nggak makan mie dulu. |
| 10 | the rest | Tamu Pihak Siapa? | Dateng doang, piringnya masih malu-malu. |

Titles 3 and 4 come from what is on the plate, so two friends get different titles and a player can hunt one on purpose.
Count the dishes that stayed on the plate; in a round that ended in a spill, the pile just before it.
- "one dish": at least 5 of one kind AND at least 40% of the pile. If two kinds qualify, the one with more dishes; on a
  tie the one later in the dish table (more points).
- "no nasi": at least 10 dishes on the pile and no nasi.

| one dish | title | line under it |
|---|---|---|
| kerupuk | Juragan Kerupuk | Kriuknya kedengeran sampai pelaminan. |
| nasi | Karbo Garis Keras | Nasi ditimpa nasi, yang penting kenyang. |
| sate | Bandar Sate | Abang satenya sampai pegel ngipas. |
| bakso | Tim Bakso | Salaman bisa nanti, bakso keburu abis. |
| rendang | Sultan Rendang | Ibu katering udah ngelirik dari tadi. |
| zuppa | Pemburu Zuppa | Antre zuppa berkali-kali, muka tetap polos. |

These seven are strings and a count by kind; they go in with the final words (28 Dec). If time runs short,
drop sate, bakso and nasi first. Chance by random picking (computed, not played): one-dish titles roughly 3-20%
depending on pile size, no nasi at most about 7%, so they stay worth showing.

No title is given just for lasting until the party ends. In the picture a title is at most 2 lines of 14 letters.

On screen: heading, title, score, line, counts, the pile, **Kirim ke grup** (main), **Main lagi**, "Salin link".
Heading: "Yah, tumpah semua!" / "Ketahuan terus!" / "Pestanya bubar!".
Counts: after a spill "Tadinya {n} lauk", else "{n} lauk di piring"; "Porsi terakhir: {n}";
"Ketahuan kamera: {n}x". Scores written the Indonesian way (1.337).

## The picture and the message (first version: no challenge link)
Picture 1080x1350: "Piring Kondangan", the title very big, the player's own pile as a frame of the wedding video,
"{n} lauk di satu piring", "Skor {score}. Bisa ngalahin?", the game's address.

Message (the happening first, then the score; the link alone on the last line):
```
{n} lauk di satu piring, dapet gelar {title} 😎
{score} poin. Ada yang bisa lebih?
{link}
```
Fewer than 2 dishes on the plate: the first line is instead "Belum sempet ngisi piring, udah ketahuan kamera 😭" if the
round ended by being filmed, else "Piring gue tumpah sebelum ada isinya 😭"; the second and third lines stay. In the
picture, "{n} lauk di satu piring" is then left out.

Sending words: "Teksnya udah disalin. Tempel di bawah gambar, ya." / "Link disalin." /
"Tekan lama gambarnya buat simpan, terus kirim ke grup." / "Salin link ini:" / "Tutup" /
"Gambarnya gagal dibuat. Kirim link-nya aja, ya."
Android shares picture and text together; iPhone: copy the text first, share the picture alone.

## All words while playing
| when | words |
|---|---|
| start | Piring Kondangan / Ketuk: ambil / Tahan: senyum / Tumpuk lauk, senyum pas ada kamera! / Main |
| playing | Ketuk: ambil (first 7 s) / Senyum... / Ambil dulu! (golden dish still to take, until 0.6 s before the beam) / TAHAN! / Meleset! / Pas! / Yah, jatuh! / Awas miring! |
| paused | Ketuk buat lanjut (page left during a round) / Siap-siap... (the second before it goes on) |
| camera | Kamera datang! / Ketahuan! / Aman! |
| first golden dish of a round | Ambil yang emas! Poin x3 |
| golden dish landed | Porsi terakhir aman! |
| end of round | Pestanya mau bubar! / BRUKK! |

The first round teaches itself: these hints appear when they are needed, no text page.

## Picture, preview and buttons
- The first line of every message is what happened on the plate, never the game's name or the score.
- The link's preview picture carries the line "Bisa ngalahin temanmu?" under the game's name.
- "Skor terbaikmu!" sits right under the score.

## Done when
- A whole round at 360x740: Main, play, score, Main lagi.
- No dish seems to float; the ring and `TERAKHIR!` are read at 360x740 and 320x568.
- The plate is seen tipping before it spills, and a watchful player who goes for the last portion can be filmed.
- A test on the game's own rules gives the medians in the table above (5% either way).

## To look at in playtests
Is the last portion tempting? Does obeying "Ambil dulu!" feel fair on a phone, and the late 0.15 s still a dare? Is the ring clear? Does a spill feel like your own fault?
Does a first round teach itself from the hints alone?

## Later (after the release)
The same daily round for everyone needs three random sources from one seed (dishes, camera, drawing tilt).
